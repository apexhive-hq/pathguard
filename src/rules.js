import { isAbsolute, resolve as pathResolve } from 'node:path';
import {
  CATEGORIES,
  DEFAULT_MAX_COMPONENT,
  DEFAULT_MAX_PATH,
  FINDING_IDS,
  ILLEGAL_CHAR_RE,
  RESERVED_NAME_RE,
  SKIP_DIR_NODE_MODULES,
} from './constants.js';

/**
 * @typedef {object} Finding
 * @property {string} id
 * @property {string} category
 * @property {'error'} severity
 * @property {string} path
 * @property {string} message
 * @property {string} [detail]
 */

/**
 * @typedef {object} AnalyzeOptions
 * @property {string} [root]
 * @property {number} [maxPath]
 * @property {number} [maxComponent]
 * @property {boolean} [includeNodeModules]
 */

/**
 * Strip a Win32 long-path prefix so length and segments are measured on the
 * ordinary path form.
 * @param {string} input
 * @returns {string}
 */
export function stripLongPathPrefix(input) {
  let s = input;
  if (s.startsWith('\\\\?\\UNC\\')) {
    s = `\\\\${s.slice('\\\\?\\UNC\\'.length)}`;
  } else if (s.startsWith('\\\\?\\')) {
    s = s.slice('\\\\?\\'.length);
  } else if (s.startsWith('//?/UNC/')) {
    s = `//${s.slice('//?/UNC/'.length)}`;
  } else if (s.startsWith('//?/')) {
    s = s.slice('//?/'.length);
  }
  return s;
}

/**
 * Split a path into file-name segments, skipping `.`, `..`, a drive letter,
 * and UNC server/share components. Separators in the original string are not
 * themselves treated as illegal characters of a segment.
 * @param {string} input
 * @returns {string[]}
 */
export function pathSegments(input) {
  let s = stripLongPathPrefix(input).replace(/\//g, '\\');
  if (/^[A-Za-z]:/.test(s)) {
    s = s.slice(2);
  }
  if (s.startsWith('\\\\')) {
    const parts = s.split('\\').filter((p) => p !== '');
    return parts.slice(2).filter((p) => p !== '.' && p !== '..');
  }
  if (s.startsWith('\\')) {
    s = s.replace(/^\\+/, '');
  }
  return s.split('\\').filter((p) => p !== '' && p !== '.' && p !== '..');
}

/**
 * Parent path of a POSIX-style relative path (forward slashes), or '' for a
 * root-level name.
 * @param {string} rel
 * @returns {string}
 */
export function parentOf(rel) {
  const norm = rel.replace(/\\/g, '/').replace(/\/+$/, '');
  const idx = norm.lastIndexOf('/');
  if (idx < 0) return '';
  return norm.slice(0, idx);
}

/**
 * @param {string} segment
 * @returns {boolean}
 */
export function isReservedSegment(segment) {
  const stripped = segment.replace(/[. ]+$/, '');
  return RESERVED_NAME_RE.test(stripped);
}

/**
 * @param {string} segment
 * @returns {string | null}
 */
export function reservedStem(segment) {
  const stripped = segment.replace(/[. ]+$/, '');
  const match = stripped.match(RESERVED_NAME_RE);
  return match ? match[1].toUpperCase() : null;
}

/**
 * @param {string} segment
 * @returns {string[]}
 */
export function illegalCharsIn(segment) {
  /** @type {string[]} */
  const found = [];
  for (const ch of segment) {
    if (ILLEGAL_CHAR_RE.test(ch)) {
      const shown =
        ch.charCodeAt(0) < 32
          ? `U+${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
          : ch;
      if (!found.includes(shown)) found.push(shown);
    }
  }
  return found;
}

/**
 * `.` and `..` are not trailing-dot findings; a name that is only dots plus
 * spaces after those two reserved forms is still a trailing-dot/space issue
 * once it is not exactly `.` or `..`.
 * @param {string} segment
 * @returns {{ trailingDot: boolean, trailingSpace: boolean }}
 */
export function trailingFlags(segment) {
  if (segment === '.' || segment === '..') {
    return { trailingDot: false, trailingSpace: false };
  }
  return {
    trailingDot: segment.endsWith('.'),
    trailingSpace: segment.endsWith(' '),
  };
}

/**
 * Absolute path used for MAX_PATH measurement: long-path prefix stripped,
 * resolved against `root` when the input is relative.
 * @param {string} input
 * @param {string} [root]
 * @returns {string}
 */
export function measuredAbsolutePath(input, root) {
  const stripped = stripLongPathPrefix(input);
  if (isAbsolute(stripped) || /^[A-Za-z]:[\\/]/.test(stripped) || stripped.startsWith('\\\\')) {
    return stripped;
  }
  const base = root ? pathResolve(root) : pathResolve('.');
  return pathResolve(base, stripped);
}

/**
 * @param {string} path
 * @param {string} id
 * @param {string} category
 * @param {string} message
 * @param {string} [detail]
 * @returns {Finding}
 */
function finding(path, id, category, message, detail) {
  /** @type {Finding} */
  const item = { id, category, severity: 'error', path, message };
  if (detail) item.detail = detail;
  return item;
}

/**
 * Analyze one path string (a file or directory path). Does not detect
 * case conflicts; those require the full set. `node_modules` segments are
 * skipped unless `includeNodeModules` is true.
 * @param {string} input
 * @param {AnalyzeOptions} [options]
 * @returns {Finding[]}
 */
export function analyzePath(input, options = {}) {
  const includeNodeModules = options.includeNodeModules === true;
  const maxPath = options.maxPath ?? DEFAULT_MAX_PATH;
  const maxComponent = options.maxComponent ?? DEFAULT_MAX_COMPONENT;
  const segments = pathSegments(input);
  if (!includeNodeModules && segments.some((s) => s === SKIP_DIR_NODE_MODULES)) {
    return [];
  }

  /** @type {Finding[]} */
  const findings = [];

  const measured = measuredAbsolutePath(input, options.root);
  if (measured.length >= maxPath) {
    findings.push(
      finding(
        input,
        FINDING_IDS.pathTooLong,
        CATEGORIES.pathTooLong,
        `Absolute path length ${measured.length} is >= the limit ${maxPath} (default ${DEFAULT_MAX_PATH}, Windows MAX_PATH)`,
        measured,
      ),
    );
  }

  for (const segment of segments) {
    if (segment.length > maxComponent) {
      findings.push(
        finding(
          input,
          FINDING_IDS.componentTooLong,
          CATEGORIES.pathTooLong,
          `Path segment "${truncate(segment)}" is ${segment.length} characters, longer than the ${maxComponent}-character component limit`,
        ),
      );
    }

    const stem = reservedStem(segment);
    if (stem) {
      findings.push(
        finding(
          input,
          FINDING_IDS.reservedName,
          CATEGORIES.reservedName,
          `Windows reserved device name "${stem}" in path segment "${segment}"`,
        ),
      );
    }

    const illegal = illegalCharsIn(segment);
    if (illegal.length > 0) {
      findings.push(
        finding(
          input,
          FINDING_IDS.illegalChar,
          CATEGORIES.illegalChar,
          `Illegal Windows path character(s) ${illegal.map((c) => `"${c}"`).join(', ')} in segment "${visible(segment)}"`,
        ),
      );
    }

    const flags = trailingFlags(segment);
    if (flags.trailingDot) {
      findings.push(
        finding(
          input,
          FINDING_IDS.trailingDot,
          CATEGORIES.trailingDotOrSpace,
          `Path segment "${segment}" ends with a dot`,
        ),
      );
    }
    if (flags.trailingSpace) {
      findings.push(
        finding(
          input,
          FINDING_IDS.trailingSpace,
          CATEGORIES.trailingDotOrSpace,
          `Path segment "${visible(segment)}" ends with a space`,
        ),
      );
    }
  }

  return findings;
}

/**
 * @param {string[]} paths
 * @param {AnalyzeOptions} [options]
 * @returns {Finding[]}
 */
export function analyzePaths(paths, options = {}) {
  const includeNodeModules = options.includeNodeModules === true;
  /** @type {Finding[]} */
  const findings = [];
  /** @type {string[]} */
  const kept = [];
  for (const p of paths) {
    const segments = pathSegments(p);
    if (!includeNodeModules && segments.some((s) => s === SKIP_DIR_NODE_MODULES)) {
      continue;
    }
    kept.push(p);
    findings.push(...analyzePath(p, options));
  }
  findings.push(...caseConflictFindings(kept));
  return sortFindings(findings);
}

/**
 * Same-directory case conflicts. Parents are compared case-insensitively so
 * `src/File.txt` and `SRC/file.txt` are treated as the same directory on
 * case-insensitive volumes.
 * @param {string[]} paths
 * @returns {Finding[]}
 */
export function caseConflictFindings(paths) {
  /** @type {Map<string, Map<string, Set<string>>>} */
  const byParent = new Map();

  /**
   * @param {string} parent
   * @param {string} name
   */
  function record(parent, name) {
    const parentKey = parent.replace(/\\/g, '/').toLowerCase();
    let names = byParent.get(parentKey);
    if (!names) {
      names = new Map();
      byParent.set(parentKey, names);
    }
    const fold = name.toLowerCase();
    let variants = names.get(fold);
    if (!variants) {
      variants = new Set();
      names.set(fold, variants);
    }
    variants.add(name);
  }

  for (const p of paths) {
    const segs = pathSegments(p);
    /** @type {string[]} */
    const acc = [];
    for (const seg of segs) {
      record(acc.join('/'), seg);
      acc.push(seg);
    }
  }

  /** @type {Finding[]} */
  const findings = [];
  for (const [parentKey, names] of byParent) {
    for (const [, variants] of names) {
      if (variants.size < 2) continue;
      const list = [...variants].sort();
      const parentLabel = parentKey || '.';
      for (const name of list) {
        const path = parentKey ? `${parentOfKey(parentKey, name, paths)}` : name;
        const shown = parentKey ? `${parentKey}/${name}` : name;
        findings.push(
          finding(
            reconstructPath(paths, parentKey, name) || shown,
            FINDING_IDS.caseConflict,
            CATEGORIES.caseConflict,
            `Case conflict in directory "${parentLabel}": ${list.map((n) => `"${n}"`).join(' vs ')}`,
            list.join(' | '),
          ),
        );
        void path;
      }
    }
  }
  return findings;
}

/**
 * Reconstruct a path from the original set that uses this parent (case
 * insensitive) and this exact segment name, preferring the original spelling.
 * @param {string[]} paths
 * @param {string} parentKey
 * @param {string} name
 * @returns {string | null}
 */
function reconstructPath(paths, parentKey, name) {
  const nameLower = name.toLowerCase();
  for (const p of paths) {
    const segs = pathSegments(p);
    /** @type {string[]} */
    const acc = [];
    for (let i = 0; i < segs.length; i += 1) {
      const parent = acc.join('/').toLowerCase();
      if (parent === parentKey && segs[i] === name) {
        return [...acc, segs[i]].join('/');
      }
      if (parent === parentKey && segs[i].toLowerCase() === nameLower && segs[i] === name) {
        return [...acc, segs[i]].join('/');
      }
      acc.push(segs[i]);
    }
  }
  return parentKey ? `${parentKey}/${name}` : name;
}

/**
 * @param {string} parentKey
 * @param {string} name
 * @param {string[]} paths
 * @returns {string}
 */
function parentOfKey(parentKey, name, paths) {
  return reconstructPath(paths, parentKey, name) || `${parentKey}/${name}`;
}

/**
 * @param {Finding[]} findings
 * @returns {Finding[]}
 */
export function sortFindings(findings) {
  return [...findings].sort((a, b) => {
    const p = a.path.localeCompare(b.path);
    if (p !== 0) return p;
    const i = a.id.localeCompare(b.id);
    if (i !== 0) return i;
    return a.message.localeCompare(b.message);
  });
}

/**
 * @param {string} segment
 * @returns {string}
 */
function truncate(segment) {
  if (segment.length <= 40) return segment;
  return `${segment.slice(0, 20)}...${segment.slice(-10)} (${segment.length} chars)`;
}

/**
 * @param {string} segment
 * @returns {string}
 */
function visible(segment) {
  return segment.replace(/ /g, '·').replace(/[\u0000-\u001F]/g, (ch) => {
    return `<U+${ch.charCodeAt(0).toString(16).padStart(4, '0')}>`;
  });
}
