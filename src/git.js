import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * Parse a `git ls-files -z` listing (NUL-separated UTF-8 path strings).
 * This is a pure function: tests can feed a Node-built Buffer/string and
 * never spawn a system Git binary.
 * @param {string | Buffer} raw
 * @returns {string[]}
 */
export function parseGitLsFilesOutput(raw) {
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw), 'utf8');
  return buf
    .toString('utf8')
    .split('\0')
    .map((p) => p.replace(/\\/g, '/'))
    .filter((p) => p.length > 0);
}

/**
 * Merge filesystem-walked paths with Git-tracked paths. Git-only names
 * (for example the other casing of a case conflict) are kept. Separators
 * are normalized to `/`. Duplicate keys are dropped, first occurrence wins.
 * @param {string[]} filesystemPaths
 * @param {string[]} gitPaths
 * @returns {string[]}
 */
export function mergeFilesystemAndGitPaths(filesystemPaths, gitPaths) {
  const seen = new Set();
  /** @type {string[]} */
  const out = [];
  for (const p of [...filesystemPaths, ...gitPaths]) {
    const key = p.replace(/\\/g, '/');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/**
 * Return Git-tracked paths for `root` when it is inside a repository and
 * `git` is available. Returns an empty list on any failure; a missing Git
 * binary is not a scan error. Tests should inject paths via `runScan({ gitPaths })`
 * instead of calling this function.
 * @param {string} root
 * @returns {string[]}
 */
export function gitTrackedPaths(root) {
  try {
    const probe = spawnSync('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    });
    if (probe.status !== 0) return [];
    const inside = String(probe.stdout || '').trim();
    if (inside !== 'true') return [];

    const listed = spawnSync('git', ['-C', root, 'ls-files', '-z'], {
      encoding: 'buffer',
      windowsHide: true,
      timeout: 30000,
    });
    if (listed.status !== 0 || !listed.stdout) return [];
    return parseGitLsFilesOutput(listed.stdout);
  } catch {
    return [];
  }
}

/**
 * @param {string} root
 * @returns {boolean}
 */
export function looksLikeGitWorkTree(root) {
  return existsSync(join(root, '.git'));
}
