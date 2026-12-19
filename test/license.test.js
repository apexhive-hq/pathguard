import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { packageRoot, makeTemp, cleanupTemp } from './helpers.js';
import { npmCliPath } from '../scripts/find-npm-cli.mjs';

/**
 * @param {string[]} args
 * @param {import('node:child_process').SpawnSyncOptionsWithStringEncoding} opts
 */
function spawnNpm(args, opts) {
  return spawnSync(process.execPath, [npmCliPath(), ...args], { ...opts, windowsHide: true });
}

/** @type {string[]} */
const temps = [];
after(() => {
  for (const dir of temps) cleanupTemp(dir);
});

test('root LICENSE is MIT and is listed in package.json', () => {
  const licensePath = join(packageRoot, 'LICENSE');
  assert.equal(existsSync(licensePath), true);
  const license = readFileSync(licensePath, 'utf8');
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 ApexHive Labs/);
  assert.match(license, /Permission is hereby granted, free of charge/);
  assert.doesNotMatch(license, /GNU General Public License/);
  const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.engines.node, '>=24');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.repository?.url, 'git+https://github.com/apexhive-hq/pathguard.git');
  assert.equal(pkg.homepage, 'https://github.com/apexhive-hq/pathguard');
  assert.equal(pkg.bugs?.url, 'https://github.com/apexhive-hq/pathguard/issues');
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes('LICENSE'));
  assert.ok(pkg.files.includes('SECURITY.md'));
  assert.ok(pkg.files.includes('CHANGELOG.md'));
});

test('npm pack includes LICENSE, README, bin, src, and examples (no publish)', () => {
  const dest = makeTemp();
  temps.push(dest);
  const result = spawnNpm(['pack', '--pack-destination', dest, '--json'], {
    cwd: packageRoot,
    encoding: 'utf8',
  });
  const detail = result.error ? result.error.stack || result.error.message : result.stderr || result.stdout;
  assert.equal(result.status, 0, detail);
  const combined = `${result.stdout || ''}\n${result.stderr || ''}`;
  const start = Math.min(...[combined.indexOf('['), combined.indexOf('{')].filter((i) => i >= 0));
  assert.ok(Number.isInteger(start) && start >= 0, `npm pack produced no JSON: ${combined}`);
  const parsed = JSON.parse(combined.slice(start));
  const info = Array.isArray(parsed) ? parsed[0] : parsed;
  const files = (info.files ?? []).map((/** @type {string | { path: string }} */ f) => (typeof f === 'string' ? f : f.path));
  const names = new Set(files.map((/** @type {string} */ f) => f.replaceAll('\\', '/')));
  assert.ok([...names].some((n) => n === 'LICENSE' || n.endsWith('/LICENSE')));
  assert.ok([...names].some((n) => n === 'README.md' || n.endsWith('/README.md')));
  assert.ok([...names].some((n) => n === 'SECURITY.md' || n.endsWith('/SECURITY.md')));
  assert.ok([...names].some((n) => n === 'CHANGELOG.md' || n.endsWith('/CHANGELOG.md')));
  assert.ok([...names].some((n) => n.includes('bin/pathguard.js')));
  assert.ok([...names].some((n) => n.includes('src/cli.js')));
  assert.ok([...names].some((n) => n.includes('examples/good-tree/README.md')));
  assert.ok([...names].some((n) => n.includes('examples/bad-tree/unsafe-paths.txt')));
  assert.equal([...names].some((n) => n.includes('.github/')), false);
  assert.equal([...names].some((n) => /[^\x00-\x7F]/.test(n) || n.endsWith('.env')), false);
  const filename = info.filename || info.id || '';
  assert.match(String(filename), /pathguard-1\.0\.0/);
});
