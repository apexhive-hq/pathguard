import { readFileSync } from 'node:fs';

/**
 * Read a UTF-8 path list. Blank lines and lines whose first non-space
 * character is `#` are skipped. Other lines keep trailing spaces (those
 * can be trailing-space fixtures). A trailing CR is stripped.
 * @param {string} file
 * @returns {string[]}
 */
export function readPathList(file) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  /** @type {string[]} */
  const paths = [];
  for (const raw of lines) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (line.length === 0) continue;
    const trimmedStart = line.trimStart();
    if (trimmedStart.startsWith('#')) continue;
    paths.push(line);
  }
  return paths;
}
