# Changelog

## 1.0.0 — 2026-12-20

Initial MIT release of the pathguard CLI.

- `scan` inspects a local directory tree (and, when Git is available,
  Git-tracked paths) for Windows reserved device names (`CON`, `PRN`,
  `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, including `CON.txt` and any
  path segment), illegal characters, trailing dots or spaces, over-long
  paths, and same-directory case conflicts.
- The default path length limit is 260 (`MAX_PATH`). A measured absolute
  path of length 260 or more is flagged as `path-too-long`. A segment
  longer than 255 characters is flagged as `component-too-long`. Use
  `--max-path` to change the absolute-path limit.
- `node_modules` is skipped by default. `.git` directory contents are not
  walked. The tool reports only; it does not rename or repair files, does
  not scan for secrets, and does not contact the network.
- `--json`, `--from-list`, `--demo`, `--help`, and `--version` are
  supported. Exit codes are 0 (clean scan, or successful help / version /
  demo), 1 (findings, missing target, or demo failure), and 2 (usage
  error).
- `examples/good-tree` and `examples/bad-tree/unsafe-paths.txt` are
  provided for acceptance. The bad-tree fixture is a path-string list;
  reserved device files are not created on disk. `--demo` recreates the
  same fixtures in a temporary directory when the bundled examples are
  absent, then deletes them.
- Tooling: Node.js >= 24 (CI pins 24.20.0), pnpm 12.5.1, `typecheck`,
  `build:prod`, and `test`. The CI workflow does not publish.

Contact: ApexHive Labs <apexhive.hq@proton.me>.
