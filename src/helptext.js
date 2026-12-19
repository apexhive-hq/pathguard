import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_MAX_PATH } from './constants.js';

export function packageRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..');
}

export function packageInfo() {
  const pkgPath = join(packageRoot(), 'package.json');
  return JSON.parse(readFileSync(pkgPath, 'utf8'));
}

export function helpText() {
  const { version } = packageInfo();
  return `pathguard ${version}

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
  --max-path <n>           Absolute path length limit (default: ${DEFAULT_MAX_PATH}, MAX_PATH)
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
`;
}

export function versionText() {
  return packageInfo().version;
}
