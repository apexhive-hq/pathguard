# pathguard

[![CI](https://github.com/apexhive-hq/pathguard/actions/workflows/ci.yml/badge.svg)](https://github.com/apexhive-hq/pathguard/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/pathguard)](https://www.npmjs.com/package/pathguard)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Local-first CLI that scans a Git-tracked and/or local file tree for Windows
and cross-platform unsafe paths. It reports problems; it never renames or
repairs files.

The five problem categories are:

1. **Reserved names** — `CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, and
   `LPT1`–`LPT9`, including names with an extension such as `CON.txt`, and
   reserved names in any path segment.
2. **Illegal characters** — Windows-forbidden characters `<>:"/\|?*` and
   C0 control characters (U+0000–U+001F) inside a path segment. A drive
   letter colon (`C:`) is not treated as an illegal character.
3. **Trailing dots or spaces** — a segment that ends with `.` or a space
   (`.` and `..` themselves are not flagged).
4. **Over-long paths** — see [Path length](#path-length) below.
5. **Case conflicts** — two or more names in the same directory that differ
   only by case (for example `File.txt` vs `file.txt`).

`node_modules` directories are skipped by default. The tool does not talk
to the network, does not install Git hooks, and does not scan for secrets.

## Requirements

- Node.js >= 24 (CI pins 24.20.0)
- pnpm 12.5.1 for the documented install and test path

## Install and run

From the `pathguard` package folder:

```
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm run typecheck
pnpm run build:prod
node bin/pathguard.js --help
node bin/pathguard.js --version
node bin/pathguard.js --demo
node bin/pathguard.js scan ./examples/good-tree
node bin/pathguard.js scan --from-list ./examples/bad-tree/unsafe-paths.txt --json
```

After a global or local install that puts `pathguard` on your `PATH`, the
same commands work as `pathguard --help` and `pathguard scan`.

## CLI

```
pathguard 1.0.0

Scan a Git-tracked and/or local file tree for Windows and cross-platform
unsafe paths: reserved device names (CON, PRN, AUX, NUL, COM1-COM9,
LPT1-LPT9, including CON.txt and any path segment), illegal characters,
trailing dots or spaces, over-long paths, and same-directory case
conflicts. The tool only reports problems; it never renames or repairs
files.

Usage:
  pathguard <command> [options]
  pathguard --demo
  pathguard --help
  pathguard --version

Commands:
  scan [dir]         Scan [dir] (default: current directory)

Options:
  --dir <path>             Directory to scan (alternative to the scan operand)
  --from-list <file>       Scan path strings listed in a UTF-8 text file
                           (one path per line; # comments and blank lines skipped)
  --json                   Print the report as JSON
  --max-path <n>           Absolute path length limit (default: 260, MAX_PATH)
  --include-node-modules   Include node_modules (skipped by default)
  --no-git                 Do not add Git-tracked paths to the scan
  --help, -h               Show this help
  --version, -v            Show the version
  --demo                   Run the built-in good-tree / unsafe-path walkthrough

Exit codes:
  0   Scan found no problems, or --help / --version / --demo succeeded
  1   Scan found one or more problems, or --demo did not observe the expected
      results
  2   Usage error (missing command, unknown option, or conflicting arguments)

Examples:
  pathguard scan
  pathguard scan .
  pathguard scan ./examples/good-tree
  pathguard scan --from-list ./examples/bad-tree/unsafe-paths.txt --json
  pathguard --demo
```

## Path length

The default `--max-path` value is **260**, the Win32 `MAX_PATH` constant.
pathguard flags a path when the measured absolute path length is **greater
than or equal to** this limit.

Measurement rules (kept identical in code, tests, and this document):

- Long-path prefixes (`\\?\` and `\\?\UNC\`, plus the `//?/` forms)
  are stripped before measuring.
- Relative paths are resolved against the scan directory (`--dir` or the
  `scan` operand, defaulting to the current directory) using
  `path.resolve`.
- The length is the JavaScript string length of that absolute path (UTF-16
  code units).
- A path of length **259** is allowed at the default limit; a path of
  length **260** or more is flagged as `path-too-long`.
- Some Win32 APIs are described as failing at 259 visible characters
  because `MAX_PATH` includes a terminating NUL. Use `--max-path 259` if
  you want that stricter interpretation.
- A single path segment longer than **255** characters is also flagged as
  `component-too-long` (same category: `path-too-long`).

## Scan sources

`pathguard scan [dir]` walks the local directory tree (files and
directories). It always skips `.git` directory contents. It skips
`node_modules` unless you pass `--include-node-modules`.

When Git is available and `[dir]` is inside a work tree, tracked paths from
`git ls-files` are merged into the scan. That is how same-directory case
conflicts remain visible on a case-insensitive volume, where the
filesystem can only store one of the names. Use `--no-git` to inspect the
live tree only.

`--from-list <file>` scans path strings from a UTF-8 text file (one path
per line). Blank lines and lines whose first non-space character is `#`
are skipped. Trailing spaces on a path line are kept, because they are a
valid trailing-space fixture. This is the supported way to check reserved
names and other names that must not be created as real files on Windows.

## Output

Human-readable output lists each finding as `ERROR <id> [<path>]: <message>`
and ends with `Result: PASS` or `Result: FAIL (N errors)`.

`--json` prints a report object with `ok`, `exitCode`, `dir`, `pathCount`,
`maxPath`, `source`, `findings` (each with `id`, `category`, `severity`,
`path`, `message`, and optional `detail`), and `error` when the directory
or list file cannot be read. A missing directory is reported as
`directory not found` (exit code 1). It must not surface a raw `ENOENT`
stack as the only explanation. Scanning an empty directory exits 0, prints
no findings, and leaves no residual files.

## Examples

- `examples/good-tree` — safe names only. `pathguard scan ./examples/good-tree`
  is expected to exit 0.
- `examples/bad-tree/unsafe-paths.txt` — string fixtures for all five
  problem categories. `pathguard scan --from-list ./examples/bad-tree/unsafe-paths.txt`
  is expected to exit 1. This file is a path list; it does **not** create
  reserved device files on disk.

`--demo` runs both of those checks, asserts the expected findings, and
exits 0 when they match. If the bundled examples are absent (for example
in a packed layout that omitted them), `--demo` materializes the same
fixtures in a temporary directory and deletes them afterwards.

## Development

```
pnpm install --frozen-lockfile --ignore-scripts
pnpm run typecheck
pnpm test
pnpm run test:e2e
pnpm run build:prod
```

`build:prod` writes a local `dist/` tree and `dist/pathguard-1.0.0.tgz` with
`npm pack`. It does not publish.

## License

MIT. See `LICENSE`. Security reports: see `SECURITY.md`. Changes: see
`CHANGELOG.md`.
