import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { SKIP_DIR_GIT, SKIP_DIR_NODE_MODULES } from './constants.js';

/**
 * Recursively list relative paths (files and directories) under `root`,
 * using forward slashes. Skips `.git` always. Skips `node_modules` unless
 * `includeNodeModules` is true. The root itself is not included.
 * @param {string} root
 * @param {{ includeNodeModules?: boolean }} [options]
 * @returns {string[]}
 */
export function walkTree(root, options = {}) {
  const includeNodeModules = options.includeNodeModules === true;
  /** @type {string[]} */
  const out = [];

  /**
   * @param {string} abs
   */
  function visit(abs) {
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const name = entry.name;
      const child = join(abs, name);
      const rel = toPosix(relative(root, child));
      if (!rel || rel === '.') continue;
      const isDir = entry.isDirectory() || (entry.isSymbolicLink() && isDirSync(child));
      if (isDir && name === SKIP_DIR_GIT) continue;
      if (isDir && name === SKIP_DIR_NODE_MODULES && !includeNodeModules) continue;
      out.push(rel);
      if (isDir) visit(child);
    }
  }

  visit(root);
  return out.sort((a, b) => a.localeCompare(b));
}

/**
 * @param {string} path
 * @returns {string}
 */
function toPosix(path) {
  return path.split(sep).join('/');
}

/**
 * @param {string} path
 * @returns {boolean}
 */
function isDirSync(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
