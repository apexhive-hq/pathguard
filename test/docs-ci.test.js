import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { packageRoot } from './helpers.js';

test('required product files and package metadata exist', () => {
  for (const name of ['LICENSE', 'README.md', 'SECURITY.md', 'CHANGELOG.md', '.github/workflows/ci.yml']) {
    assert.equal(existsSync(join(packageRoot, name)), true, `missing ${name}`);
  }
  const license = readFileSync(join(packageRoot, 'LICENSE'), 'utf8');
  assert.match(license, /MIT License/);
  assert.match(license, /Copyright \(c\) 2026 ApexHive Labs/);
  assert.match(license, /Permission is hereby granted, free of charge/);
  assert.doesNotMatch(license, /GNU General Public License/);
  const pkg = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'pathguard');
  assert.equal(pkg.version, '1.0.0');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.engines.node, '>=24');
  assert.equal(pkg.dependencies, undefined);
  assert.ok(Array.isArray(pkg.files));
  for (const item of ['bin', 'src', 'examples', 'LICENSE', 'README.md', 'SECURITY.md', 'CHANGELOG.md']) {
    assert.ok(pkg.files.includes(item), `files missing ${item}`);
  }
  assert.equal(pkg.files.includes('test'), false);
  assert.equal(pkg.files.includes('tests'), false);
  assert.equal(pkg.bin.pathguard, 'bin/pathguard.js');
  assert.equal(pkg.scripts.typecheck, 'tsc --noEmit -p tsconfig.json');
  assert.equal(pkg.scripts['build:prod'], 'node scripts/build-prod.mjs');
  assert.equal(pkg.scripts['test:e2e'], 'node scripts/e2e.mjs');
});

test('CI workflow pins Node 24.20.0 and pnpm 12.5.1 and does not publish', () => {
  const ci = readFileSync(join(packageRoot, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ci, /node-version:\s*24\.20\.0/);
  assert.match(ci, /version:\s*12\.5\.1/);
  assert.match(ci, /pnpm install --frozen-lockfile --ignore-scripts/);
  assert.match(ci, /pnpm run typecheck/);
  assert.match(ci, /pnpm run build:prod/);
  assert.match(ci, /pnpm test/);
  assert.doesNotMatch(ci, /npm publish/);
  assert.doesNotMatch(ci, /pnpm publish/);
  assert.doesNotMatch(ci, /wrangler deploy/);
});

test('tsconfig keeps noImplicitAny and strictNullChecks enabled', () => {
  const tsconfig = JSON.parse(readFileSync(join(packageRoot, 'tsconfig.json'), 'utf8'));
  assert.equal(tsconfig.compilerOptions.strict, true);
  assert.equal(tsconfig.compilerOptions.noImplicitAny, true);
  assert.equal(tsconfig.compilerOptions.strictNullChecks, true);
  assert.equal(tsconfig.compilerOptions.allowJs, true);
  assert.equal(tsconfig.compilerOptions.checkJs, true);
  assert.equal(tsconfig.compilerOptions.noEmit, true);
});
