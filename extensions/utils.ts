import { sliceByColumn, visibleWidth } from '@earendil-works/pi-tui';
import { createTwoFilesPatch } from 'diff';
import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

// --- Types ---

export type Baseline = {
  path: string; // normalized path relative to ctx.cwd where possible
  absPath: string;
  originalContent: string | null; // null => file did not exist (created)
  createdAt: number;
};

export type TrackedFile = {
  path: string;
  absPath: string;
  displayPath: string;
  originalContent: string | null;
  currentContent: string;
  added: number;
  removed: number;
  kind: 'new' | 'edited';
  updatedAt: number;
};

export type PendingSnapshot = {
  path: string;
  absPath: string;
  before: string | null;
};

// --- Pure / standalone utility functions ---

function isWithinCwd(relPath: string): boolean {
  return relPath !== '..' && !relPath.startsWith(`..${sep}`) && !isAbsolute(relPath);
}

// A write can target a file whose parent directories do not exist yet.
function resolveExistingAncestors(dirPath: string): string | undefined {
  const missing: string[] = [];
  let current = dirPath;
  while (true) {
    try {
      return join(realpathSync.native(current), ...missing.reverse());
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return undefined;
      const parent = dirname(current);
      if (parent === current) return undefined;
      missing.push(basename(current));
      current = parent;
    }
  }
}

/**
 * Resolve a raw tool path into absolute and cwd-relative paths. A leading "@"
 * is part of the name: since pi 1.11.0 the file tools use the path as given.
 */
export function normalizeToolPath(cwd: string, raw: string): { absPath: string; relPath: string } {
  const absPath = resolve(cwd, raw);
  let relPath = relative(cwd, absPath);
  if (!isWithinCwd(relPath)) {
    const realCwd = resolveExistingAncestors(resolve(cwd));
    const realParent = resolveExistingAncestors(dirname(absPath));
    if (realCwd && realParent) {
      const realRelativePath = relative(realCwd, join(realParent, basename(absPath)));
      if (isWithinCwd(realRelativePath)) relPath = realRelativePath;
    }
  }
  // Always use cwd-relative path for storage/UI.
  return { absPath, relPath: relPath || '.' };
}

/**
 * Count added (+) and removed (-) lines in a unified diff, ignoring
 * the "+++", "---", and "@@" header lines.
 */
export function countDiffLines(unifiedDiff: string): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const line of unifiedDiff.split('\n')) {
    if (line.startsWith('+++ ') || line.startsWith('--- ') || line.startsWith('@@')) continue;
    if (line.startsWith('+')) added++;
    else if (line.startsWith('-')) removed++;
  }
  return { added, removed };
}

/**
 * Format added/removed counts as a plain string: "(+x/-y)".
 */
export function formatAddedRemovedPlain(added: number, removed: number): string {
  return `(+${added}/-${removed})`;
}

/**
 * Generate a unified diff patch between baseline and current content.
 * Pass null for original to indicate a new file.
 *
 * The patch is used only for computing aggregate added/removed counts;
 * the extension no longer exposes diff inspection UI.
 */
export function patchFromBaseline(
  displayPath: string,
  original: string | null,
  current: string,
): string {
  return createTwoFilesPatch(displayPath, displayPath, original ?? '', current, '', '', {
    context: 3,
  });
}

/**
 * Split command argument string into trimmed, non-empty tokens.
 */
export function splitArgs(args: string | undefined): string[] {
  if (!args) return [];
  return args
    .split(/\s+/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

// --- Theme-dependent formatting (accept a lightweight theme interface) ---

export interface ThemeLike {
  fg(color: string, text: string): string;
}

function compareAsciiLowercaseFirst(a: string, b: string): number {
  const rank = (char: string): number => {
    if (char >= 'a' && char <= 'z') return char.charCodeAt(0) - 97;
    if (char >= 'A' && char <= 'Z') return char.charCodeAt(0) - 65 + 26;
    return char.charCodeAt(0) + 52;
  };

  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i++) {
    const ar = rank(a[i]);
    const br = rank(b[i]);
    if (ar !== br) return ar - br;
  }

  return a.length - b.length;
}

/**
 * Build a short file-count summary for the widget.
 * Returns undefined when there are no tracked files.
 */
export function formatStatus(
  tracked: Map<string, TrackedFile>,
  theme?: ThemeLike,
): string | undefined {
  if (tracked.size === 0) return undefined;

  let edited = 0;
  let created = 0;
  for (const t of tracked.values()) {
    if (t.kind === 'new') created++;
    else edited++;
  }

  const editedCount = `Δ${edited}`;
  const newCount = `+${created}`;
  return theme
    ? `${theme.fg('warning', editedCount)} ${theme.fg('success', newCount)}`
    : `${editedCount} ${newCount}`;
}

/**
 * Build a list of lines for the widget area (rendered above the editor).
 * At most `maxLines` files are shown; the rest are summarized.
 * When `maxWidth` is provided, display paths are truncated from the left
 * (e.g. "Δ ...ny-work/01-daily-日记/2026-05-12.md (+48/-3)") to fit.
 * Returns undefined when there are no tracked files.
 */
export function buildWidgetLines(
  tracked: Map<string, TrackedFile>,
  theme?: ThemeLike,
  maxLines?: number,
  maxWidth = Infinity,
): string[] | undefined {
  if (tracked.size === 0) return undefined;
  if (maxWidth <= 0) return [];
  const max = maxLines ?? 8;
  const items = [...tracked.values()].sort((a, b) =>
    compareAsciiLowercaseFirst(a.displayPath, b.displayPath),
  );
  const lines: string[] = [];

  for (const t of items.slice(0, max)) {
    const tag = t.kind === 'new' ? '+' : 'Δ';
    const countStr = formatAddedRemovedPlain(t.added, t.removed); // e.g. "(+48/-3)"

    const countWidth = visibleWidth(countStr);
    if (countWidth > maxWidth) {
      lines.push(theme ? theme.fg('muted', tag) : tag);
      continue;
    }
    const counts = theme
      ? theme.fg('text', '(') +
        theme.fg(t.added ? 'success' : 'text', `+${t.added}`) +
        theme.fg('text', '/') +
        theme.fg(t.removed ? 'error' : 'text', `-${t.removed}`) +
        theme.fg('text', ')')
      : countStr;
    const pathBudget = maxWidth - countWidth - 3; // tag and two spaces
    if (pathBudget < 1) {
      const prefix = pathBudget < -1 ? '' : `${tag} `;
      lines.push((theme && prefix ? theme.fg('muted', prefix) : prefix) + counts);
      continue;
    }
    let path = t.displayPath;
    const width = visibleWidth(path);
    if (width > pathBudget) {
      const marker = pathBudget >= 3 ? '...' : '…';
      const tail = pathBudget - marker.length;
      path = marker + sliceByColumn(path, width - tail, tail, true);
    }
    const prefix = theme
      ? theme.fg('muted', `${tag} `) + theme.fg('muted', `${path} `)
      : `${tag} ${path} `;
    lines.push(prefix + counts);
  }

  if (items.length > max) {
    const rest = items.length - max;
    const more = `…and ${rest} more`;
    const label = more.length <= maxWidth ? more : '…';
    lines.push(theme ? theme.fg('dim', label) : label);
  }
  return lines;
}
