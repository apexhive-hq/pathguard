import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { npmCliPath } from './find-npm-cli.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const runtimeItems = ['bin', 'src', 'examples', 'LICENSE', 'README.md', 'SECURITY.md', 'CHANGELOG.md', 'package.json'];

/**
 * @param {string} dir
 * @param {string} [prefix]
 * @returns {string[]}
 */
function listFiles(dir, prefix = '') {
  /** @type {string[]} */
  const names = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) names.push(...listFiles(join(dir, entry.name), rel));
    else names.push(rel);
  }
  return names.sort();
}

if (existsSync(dist)) {
  rmSync(dist, { recursive: true, force: true });
}
mkdirSync(dist, { recursive: true });

for (const item of runtimeItems) {
  const from = join(root, item);
  if (!existsSync(from)) throw new Error(`build:prod missing source item: ${item}`);
  cpSync(from, join(dist, item), { recursive: true });
}

const pack = spawnSync(process.execPath, [npmCliPath(), 'pack', '--pack-destination', dist], {
  cwd: root,
  encoding: 'utf8',
  windowsHide: true,
});
if (pack.status !== 0) {
  const detail = pack.error ? pack.error.message : pack.stderr || pack.stdout;
  throw new Error(`build:prod npm pack failed: ${detail}`);
}

const tarball = join(dist, 'pathguard-1.0.0.tgz');
if (!existsSync(tarball) || statSync(tarball).size < 1000) {
  throw new Error('build:prod did not write dist/pathguard-1.0.0.tgz');
}

const files = listFiles(dist);
const required = [
  'bin/pathguard.js',
  'LICENSE',
  'README.md',
  'SECURITY.md',
  'CHANGELOG.md',
  'package.json',
  'src/cli.js',
  'examples/good-tree/README.md',
  'examples/bad-tree/unsafe-paths.txt',
  'pathguard-1.0.0.tgz',
];
const missing = required.filter((name) => !files.includes(name) && !existsSync(join(dist, name)));
if (missing.length > 0) {
  throw new Error(`build:prod missing artifacts: ${missing.join(', ')}`);
}

const info = {
  name: 'pathguard',
  version: '1.0.0',
  artifactDir: 'dist',
  tarball: 'pathguard-1.0.0.tgz',
  tarballBytes: statSync(tarball).size,
  files,
};
writeFileSync(join(dist, 'BUILDINFO.json'), `${JSON.stringify(info, null, 2)}\n`, 'utf8');
process.stdout.write(
  `build:prod wrote ${files.length} artifact(s) under dist/, including pathguard-1.0.0.tgz (${info.tarballBytes} bytes)\n`,
);
