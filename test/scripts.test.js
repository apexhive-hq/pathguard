import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { packageRoot } from './helpers.js';

test('build:prod writes dist/pathguard-1.0.0.tgz and BUILDINFO.json, then we leave cleanup to the caller', () => {
  const result = spawnSync(process.execPath, [join(packageRoot, 'scripts', 'build-prod.mjs')], {
    cwd: packageRoot,
    encoding: 'utf8',
    windowsHide: true,
  });
  const detail = result.error ? result.error.stack || result.error.message : result.stderr || result.stdout;
  assert.equal(result.status, 0, detail);
  const tarball = join(packageRoot, 'dist', 'pathguard-1.0.0.tgz');
  const infoPath = join(packageRoot, 'dist', 'BUILDINFO.json');
  assert.equal(existsSync(tarball), true, detail);
  assert.equal(existsSync(infoPath), true, detail);
  const info = JSON.parse(readFileSync(infoPath, 'utf8'));
  assert.equal(info.name, 'pathguard');
  assert.equal(info.version, '1.0.0');
  assert.match(result.stdout, /pathguard-1\.0\.0\.tgz/);
  // Do not leave a prebuilt dist in the tree after the test run.
  rmSync(join(packageRoot, 'dist'), { recursive: true, force: true });
  assert.equal(existsSync(join(packageRoot, 'dist')), false);
});
