import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Built-in unsafe relative path strings used by --demo and tests. These are
 * path strings only. They must never be materialized as real CON/AUX/NUL
 * device files on a Windows host.
 * @returns {string[]}
 */
export function unsafePathStrings() {
  const longPath = `overlong/${'A'.repeat(260)}.txt`;
  return [
    'nested/CON.txt',
    'AUX',
    'NUL',
    'PRN.log',
    'COM1/data.json',
    'COM9.txt',
    'LPT1',
    'LPT9.out',
    'weird/<illegal>.txt',
    'quoted/"name".txt',
    'pipe/a|b.txt',
    'question/what?.md',
    'star/file*.js',
    'trailing/name.',
    'trailing/name ',
    'docs/File.txt',
    'docs/file.txt',
    longPath,
  ];
}

/**
 * Categories that a complete bad fixture set must trigger.
 */
export const REQUIRED_DEMO_CATEGORIES = Object.freeze([
  'reserved-name',
  'illegal-char',
  'trailing-dot-or-space',
  'path-too-long',
  'case-conflict',
]);

export const REQUIRED_DEMO_IDS = Object.freeze([
  'reserved-name',
  'illegal-char',
  'trailing-dot',
  'trailing-space',
  'path-too-long',
  'case-conflict',
]);

/**
 * Write the bundled good-tree files into `target` (a directory that already
 * exists). Used when --demo has to materialize fixtures into a temp folder.
 * @param {string} target
 */
export function writeGoodTree(target) {
  mkdirSync(join(target, 'src'), { recursive: true });
  mkdirSync(join(target, 'docs'), { recursive: true });
  writeFileSync(join(target, 'README.md'), '# Good tree\nSafe file names only.\n', 'utf8');
  writeFileSync(join(target, 'src', 'index.js'), 'export const ok = true;\n', 'utf8');
  writeFileSync(join(target, 'docs', 'notes.txt'), 'hello\n', 'utf8');
}

/**
 * Write a UTF-8 path list for the bundled bad-tree. Does not create reserved
 * device files.
 * @param {string} file
 */
export function writeUnsafePathList(file) {
  const lines = [
    '# pathguard unsafe path fixtures (strings only; do not create reserved device files)',
    ...unsafePathStrings(),
  ];
  writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');
}
