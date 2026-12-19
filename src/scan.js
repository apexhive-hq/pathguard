import { existsSync, statSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { DEFAULT_MAX_PATH, EXIT_FAIL, EXIT_OK } from './constants.js';
import { gitTrackedPaths, mergeFilesystemAndGitPaths } from './git.js';
import { readPathList } from './listfile.js';
import { analyzePaths } from './rules.js';
import { walkTree } from './walk.js';

/**
 * @typedef {object} ScanOptions
 * @property {string} [dir]
 * @property {string} [fromList]
 * @property {number} [maxPath]
 * @property {boolean} [includeNodeModules]
 * @property {boolean} [noGit]
 * @property {string[]} [gitPaths] Injected Git-tracked paths. When provided,
 *   system Git is not called. Used by tests to exercise merge logic.
 */

/**
 * @param {ScanOptions} options
 * @returns {import('./report.js').ScanReport}
 */
export function runScan(options) {
  const maxPath = options.maxPath ?? DEFAULT_MAX_PATH;
  const includeNodeModules = options.includeNodeModules === true;
  const noGit = options.noGit === true;
  const dirArg = options.dir || '.';
  const root = resolve(dirArg);

  if (!existsSync(root)) {
    return {
      ok: false,
      exitCode: EXIT_FAIL,
      dir: root,
      pathCount: 0,
      maxPath,
      source: 'none',
      findings: [],
      error: `directory not found: ${root}`,
    };
  }

  let isDir = false;
  try {
    isDir = statSync(root).isDirectory();
  } catch (err) {
    return {
      ok: false,
      exitCode: EXIT_FAIL,
      dir: root,
      pathCount: 0,
      maxPath,
      source: 'none',
      findings: [],
      error: `cannot stat directory: ${errorMessage(err)}`,
    };
  }
  if (!isDir) {
    return {
      ok: false,
      exitCode: EXIT_FAIL,
      dir: root,
      pathCount: 0,
      maxPath,
      source: 'none',
      findings: [],
      error: `not a directory: ${root}`,
    };
  }

  /** @type {string[]} */
  let paths = [];
  /** @type {string[]} */
  const sources = [];

  if (options.fromList) {
    const listFile = isAbsolute(options.fromList)
      ? options.fromList
      : resolve(process.cwd(), options.fromList);
    if (!existsSync(listFile)) {
      return {
        ok: false,
        exitCode: EXIT_FAIL,
        dir: root,
        pathCount: 0,
        maxPath,
        source: 'from-list',
        findings: [],
        error: `path list not found: ${listFile}`,
      };
    }
    try {
      paths = readPathList(listFile);
    } catch (err) {
      return {
        ok: false,
        exitCode: EXIT_FAIL,
        dir: root,
        pathCount: 0,
        maxPath,
        source: 'from-list',
        findings: [],
        error: `cannot read path list: ${errorMessage(err)}`,
      };
    }
    sources.push('from-list');
    void dirname;
  } else {
    paths = walkTree(root, { includeNodeModules });
    sources.push('filesystem');
    if (!noGit) {
      const tracked = Array.isArray(options.gitPaths) ? options.gitPaths : gitTrackedPaths(root);
      if (tracked.length > 0) {
        paths = mergeFilesystemAndGitPaths(paths, tracked);
        sources.push('git');
      }
    }
  }

  const findings = analyzePaths(paths, { root, maxPath, includeNodeModules });
  const ok = findings.length === 0;
  return {
    ok,
    exitCode: ok ? EXIT_OK : EXIT_FAIL,
    dir: root,
    pathCount: paths.length,
    maxPath,
    source: sources.join('+') || 'none',
    findings,
  };
}

/**
 * @param {string[]} paths
 * @returns {string[]}
 */
function uniquePaths(paths) {
  const seen = new Set();
  /** @type {string[]} */
  const out = [];
  for (const p of paths) {
    const key = p.replace(/\\/g, '/');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function errorMessage(err) {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return String(err);
}
