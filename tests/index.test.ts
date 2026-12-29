import { visibleWidth } from '@earendil-works/pi-tui';
import { stripVTControlCharacters } from 'node:util';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

import { getConfigPath } from '../extensions/config.ts';
import filechanges from '../extensions/index.ts';
import type { ThemeLike } from '../extensions/utils.ts';

function customEntry(customType: string, data: { path: string; originalContent?: string | null }) {
  return { type: 'custom', customType, data };
}

function mountWidget(project: string, branch: ReturnType<typeof customEntry>[]) {
  const theme: ThemeLike = { fg: (_, text) => text };
  let toolsExpanded = false;
  let toggle: (() => Promise<void>) | undefined;
  const shortcuts = new Map<string, () => void | Promise<void>>();
  type WidgetFactory = (
    tui: object,
    theme: ThemeLike,
  ) => {
    render(width: number): string[];
    invalidate(): void;
  };
  let widgetFactory: WidgetFactory | undefined;
  const ctx = {
    cwd: project,
    hasUI: true,
    sessionManager: { getBranch: () => branch },
    ui: {
      theme,
      getToolsExpanded: () => toolsExpanded,
      notify() {},
      setWidget(_name: string, factory: WidgetFactory | undefined) {
        widgetFactory = factory;
      },
    },
  };
  type SessionEvent = 'session_start' | 'session_tree';
  type SessionHandler = (event: { type: SessionEvent }, context: typeof ctx) => Promise<void>;
  const handlers = new Map<SessionEvent, SessionHandler>();
  const pi = {
    registerCommand(
      _name: string,
      command: { handler: (args: string, context: typeof ctx) => Promise<void> },
    ) {
      toggle = () => command.handler('', ctx);
    },
    registerShortcut(key: string, shortcut: { handler: (context: typeof ctx) => void }) {
      shortcuts.set(key, () => shortcut.handler(ctx));
    },
    on(event: SessionEvent, handler: SessionHandler) {
      handlers.set(event, handler);
    },
  };
  const previousAgentDir = process.env.PI_CODING_AGENT_DIR;
  process.env.PI_CODING_AGENT_DIR = project;
  try {
    filechanges(pi as unknown as ExtensionAPI);
  } finally {
    if (previousAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
    else process.env.PI_CODING_AGENT_DIR = previousAgentDir;
  }

  async function emit(event: SessionEvent) {
    const handler = handlers.get(event);
    assert.ok(handler);
    await handler({ type: event }, ctx);
  }

  function component(colors = theme) {
    assert.ok(widgetFactory);
    return widgetFactory({}, colors);
  }

  return {
    emit,
    component,
    renderWidget: () => component().render(80),
    shortcuts,
    toggleTools() {
      toolsExpanded = !toolsExpanded;
    },
    async toggleWidget() {
      assert.ok(toggle);
      await toggle();
    },
  };
}

it('keeps the first baseline for aliased paths until the file is untracked', async (t) => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'filechanges-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = join(root, 'project');
  const alias = join(root, 'alias');
  mkdirSync(project);
  symlinkSync(project, alias, 'dir');
  writeFileSync(join(project, 'a.txt'), 'old\nnew\n');

  const branch = [
    customEntry('filechanges:baseline', {
      path: relative(project, join(alias, 'a.txt')),
      originalContent: 'old\n',
    }),
    customEntry('filechanges:baseline', { path: 'a.txt', originalContent: 'different\n' }),
  ];
  const { emit, renderWidget } = mountWidget(project, branch);

  await emit('session_start');
  assert.deepEqual(renderWidget(), ['Δ a.txt (+1/-0)']);

  branch.push(customEntry('filechanges:untrack', { path: 'a.txt' }));
  await emit('session_tree');
  assert.deepEqual(renderWidget(), []);

  branch.push(customEntry('filechanges:baseline', { path: 'a.txt', originalContent: null }));
  await emit('session_tree');
  assert.deepEqual(renderWidget(), ['+ a.txt (+2/-0)']);
});

it('fits the supplied width and invalidates cached themed rows', async (t) => {
  const project = mkdtempSync(join(realpathSync(tmpdir()), 'filechanges-'));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const entries = Array.from({ length: 20 }, (_, i) =>
    customEntry('filechanges:baseline', {
      path: `${i}/超长目录/👩‍💻e\u0301日.ts`,
      originalContent: 'old\n'.repeat(123),
    }),
  );
  const widget = mountWidget(project, entries);
  await widget.emit('session_start');
  let calls = 0;
  const theme = {
    fg: (_: string, text: string) => {
      calls++;
      return `\x1b[32m${text}\x1b[0m`;
    },
  };
  const view = widget.component(theme);
  const wide = view.render(80);
  const initialCalls = calls;
  view.render(80).pop();
  assert.deepEqual(view.render(80), wide);
  assert.equal(calls, initialCalls);
  view.invalidate();
  assert.deepEqual(view.render(80), wide);
  assert.ok(calls > initialCalls);
  assert.match(stripVTControlCharacters(view.render(40).at(-1)!), /Δ20 \+0 .*12 more/);
  const tails = ['超', '长', '目', '录', '/', '👩‍💻', 'e\u0301', '日', '.', 't', 's'];
  for (let width = 0; width <= 50; width++) {
    const lines = view.render(width);
    if (!width) assert.deepEqual(lines, []);
    for (const line of lines) assert.ok(visibleWidth(line) <= width);
    if (!width) continue;
    const row = stripVTControlCharacters(lines[0]);
    if (width >= 9) assert.ok(row.endsWith('(+0/-123)'));
    else assert.equal(row, 'Δ');
    if (row.includes('...')) {
      const tail = row.split('...')[1].split(' ')[0];
      assert.ok(!tail || tails.some((_, i) => tails.slice(i).join('') === tail), row);
    }
    const summary = stripVTControlCharacters(lines.at(-1)!);
    assert.ok(summary === '…' || summary === '…12' || summary.startsWith('Δ20 +0'));
  }
  assert.deepEqual(view.render(80), wide);
  await widget.shortcuts.get('ctrl+enter')!();
  const expanded = widget.component(theme).render(15);
  assert.equal(expanded.length, 20);
  assert.ok(expanded.every((line) => visibleWidth(line) <= 15));
  await widget.toggleWidget();
  const hidden = widget.component(theme);
  for (const width of [40, 1, 0, 80]) {
    assert.ok(hidden.render(width).every((line) => visibleWidth(line) <= width));
  }
  assert.match(hidden.render(40)[0], /\/filechanges/);
});

it('expands the file list independently from tool output', async (t) => {
  const project = mkdtempSync(join(realpathSync(tmpdir()), 'filechanges-'));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const entries = Array.from({ length: 11 }, (_, i) => {
    const path = `file-${i}.txt`;
    writeFileSync(join(project, path), 'new\n');
    return customEntry('filechanges:baseline', { path, originalContent: i < 3 ? 'old\n' : null });
  });
  const branch = entries.slice(0, 8);
  const widget = mountWidget(project, branch);
  await widget.emit('session_start');
  const fullCompactList = widget.renderWidget();
  assert.equal(fullCompactList.length, 8);
  assert.equal(fullCompactList.at(-1), '+ file-7.txt (+1/-0)');

  branch.push(...entries.slice(8));
  await widget.emit('session_tree');

  const compact = widget.renderWidget();
  assert.equal(compact.length, 9);
  assert.equal(compact.at(-1), 'Δ3 +8 ... (3 more files, ctrl+enter to expand)');

  widget.toggleTools();
  assert.deepEqual(widget.renderWidget(), compact);

  const toggleFiles = widget.shortcuts.get('ctrl+enter');
  assert.ok(toggleFiles);
  await toggleFiles();
  const expanded = widget.renderWidget();
  assert.equal(expanded.length, 11);
  assert.equal(expanded.at(-1), '+ file-9.txt (+1/-0)');

  widget.toggleTools();
  assert.deepEqual(widget.renderWidget(), expanded);
  await toggleFiles();
  assert.deepEqual(widget.renderWidget(), compact);

  await widget.toggleWidget();
  const hidden = ['filechanges hidden · /filechanges to show'];
  assert.deepEqual(widget.renderWidget(), hidden);
  await toggleFiles();
  assert.deepEqual(widget.renderWidget(), hidden);
  await widget.toggleWidget();
  assert.deepEqual(widget.renderWidget(), compact);

  mkdirSync(join(project, 'extensions'));
  for (const [maxfiles, more] of [
    [0, '11 more files'],
    [10, '1 more file'],
  ] as const) {
    writeFileSync(getConfigPath(project), JSON.stringify({ maxfiles, toggleKey: 'ctrl+shift+t' }));
    const configured = mountWidget(project, entries);
    await configured.emit('session_start');

    const lines = configured.renderWidget();
    assert.equal(lines.length, maxfiles + 1, `maxfiles=${maxfiles}`);
    assert.equal(lines.at(-1), `Δ3 +8 ... (${more}, ctrl+shift+t to expand)`);

    const toggleConfigured = configured.shortcuts.get('ctrl+shift+t');
    assert.ok(toggleConfigured);
    await toggleConfigured();
    assert.equal(configured.renderWidget().length, 11);
  }

  writeFileSync(getConfigPath(project), JSON.stringify({ maxfiles: 0, toggleKey: 'off' }));
  const disabled = mountWidget(project, entries);
  await disabled.emit('session_start');
  assert.equal(disabled.shortcuts.size, 0);
  assert.deepEqual(disabled.renderWidget(), ['Δ3 +8 ... (11 more files)']);
});
