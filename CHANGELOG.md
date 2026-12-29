## [1.4.3](https://github.com/jwu/pi-filechanges/compare/v1.4.2...v1.4.3) (2026-12-29)


### Bug Fixes

* keep file change counts within terminal width ([3c98296](https://github.com/jwu/pi-filechanges/commit/3c982969f201d8d17d2f380623b98d1edad74f26))

## [1.4.2](https://github.com/jwu/pi-filechanges/compare/v1.4.1...v1.4.2) (2026-12-22)


### Bug Fixes

* track paths with a leading @ as written ([fc06f52](https://github.com/jwu/pi-filechanges/commit/fc06f52aff85892c8517609e8fe99b4b2fc4f810))

## [1.4.1](https://github.com/jwu/pi-filechanges/compare/v1.4.0...v1.4.1) (2026-12-01)


### Bug Fixes

* use Ctrl+Enter as the default file changes shortcut ([259731e](https://github.com/jwu/pi-filechanges/commit/259731e8e89dc5cb531a42acc4ec992600836ced))

# [1.4.0](https://github.com/jwu/pi-filechanges/compare/v1.3.2...v1.4.0) (2026-11-27)


### Features

* configure and independently expand the file changes list ([f58d06c](https://github.com/jwu/pi-filechanges/commit/f58d06cec6641f21bfd19de9ff9f737e72cc0a6c))

## [1.3.2](https://github.com/jwu/pi-filechanges/compare/v1.3.1...v1.3.2) (2026-11-24)


### Bug Fixes

* **paths:** 识别经符号链接访问的 cwd 内文件 ([2be76d2](https://github.com/jwu/pi-filechanges/commit/2be76d22cff473cfcf5d292fdc1f0fd602412354))

## [1.3.1](https://github.com/jwu/pi-filechanges/compare/v1.3.0...v1.3.1) (2026-11-21)


### Bug Fixes

* **deps:** 对齐 pi 1.6.0 依赖范围 ([8cbf718](https://github.com/jwu/pi-filechanges/commit/8cbf718096ba8767eb80069b79bd7cd0a25e5821))

# [1.3.0](https://github.com/jwu/pi-filechanges/compare/v1.2.2...v1.3.0) (2026-09-28)


### Features

* toggle the filechanges widget with a configurable shortcut ([ab32157](https://github.com/jwu/pi-filechanges/commit/ab32157b5d3d2a81314019236fc1bb8f7c9d9a0f))

## [1.2.2](https://github.com/jwu/pi-filechanges/compare/v1.2.1...v1.2.2) (2026-05-12)


### Bug Fixes

* truncate long file paths in widget to prevent TUI crash on narrow terminals ([4bd122d](https://github.com/jwu/pi-filechanges/commit/4bd122d451e424ef0e6f015e3e40a4cc139ef1e7))

# [1.2.0](https://github.com/jwu/pi-filechanges/compare/v1.1.1...v1.2.0) (2026-05-12)


### Features

* share tools-expanded state with filechanges widget ([6a737b6](https://github.com/jwu/pi-filechanges/commit/6a737b6dffa6e1b0b4339ad6406c8e7d7c69f323))

## [1.1.1](https://github.com/jwu/pi-filechanges/compare/v1.1.0...v1.1.1) (2026-05-08)


### Bug Fixes

* remove unnecessary waitForIdle blocking /filechanges and /filechanges clear commands ([77dd334](https://github.com/jwu/pi-filechanges/commit/77dd33462ee2b8a9763e6f1770669d82bad31234))

# [1.1.0](https://github.com/jwu/pi-filechanges/compare/v1.0.2...v1.1.0) (2026-05-07)


### Features

* simplify filechanges widget ([b8cd25a](https://github.com/jwu/pi-filechanges/commit/b8cd25a68621fd44dcde339081932702f776eb10))

## [1.0.2](https://github.com/jwu/pi-filechanges/compare/v1.0.1...v1.0.2) (2026-05-07)


### Bug Fixes

* always use cwd-relative path in normalizeToolPath ([4c4e2da](https://github.com/jwu/pi-filechanges/commit/4c4e2da4cfdce31364811da9e2777f0aad76bf4b))

## [1.0.1](https://github.com/jwu/pi-filechanges/compare/v1.0.0...v1.0.1) (2026-05-07)


### Bug Fixes

* add missing dev dependencies and fix TS errors ([2074159](https://github.com/jwu/pi-filechanges/commit/207415928dadbf4bdd35afd5cc50f454af2ddd3c))

# 1.0.0 (2026-05-06)


### Bug Fixes

* 修正仓库 URL (johnnywu → jwu) ([1d0d542](https://github.com/jwu/pi-filechanges/commit/1d0d542deff125b31fe89554d479203c9bf00ff6))


### Features

* initial commit — pi-filechanges extension ([48989b2](https://github.com/jwu/pi-filechanges/commit/48989b24544b4618176583b1ec06ae771ffd2ab2))

# Changelog

## [1.0.0] - 2026-05-06

### Added
- Track files changed by pi via `edit` and `write` tools
- Persistent session log with baseline snapshots
- Status line and widget showing changed files
- `/filechanges` command to inspect diffs interactively
- `/filechanges-accept` command to accept changes and clear log
- `/filechanges-decline` command to revert changes and restore originals
- Non-interactive mode support with `force` flag for accept/decline
