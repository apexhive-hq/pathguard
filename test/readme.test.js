import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { helpText } from '../src/helptext.js';
import { FORBIDDEN, packageRoot } from './helpers.js';

test('public README is professional and does not leak internal wording or host paths', () => {
  const readme = readFileSync(join(packageRoot, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(readme, /# pathguard/);
  assert.match(readme, /node bin\/pathguard\.js --help/);
  assert.match(readme, /--demo/);
  assert.match(readme, /--json/);
  assert.match(readme, /examples\/good-tree/);
  assert.match(readme, /examples\/bad-tree/);
  assert.match(readme, /MIT/);
  assert.match(readme, /pnpm install --frozen-lockfile --ignore-scripts/);
  assert.match(readme, /typecheck/);
  assert.match(readme, /build:prod/);
  assert.match(readme, /SECURITY\.md/);
  assert.match(readme, /CHANGELOG\.md/);
  assert.match(readme, /MAX_PATH/);
  assert.match(readme, /260/);
  for (const phrase of FORBIDDEN) {
    assert.equal(readme.includes(phrase), false, `README contains forbidden phrase: ${phrase}`);
  }
});

test('SECURITY.md and CHANGELOG.md are professional and do not leak internal wording or host paths', () => {
  for (const name of ['SECURITY.md', 'CHANGELOG.md']) {
    const path = join(packageRoot, name);
    assert.equal(existsSync(path), true, `missing ${name}`);
    const text = readFileSync(path, 'utf8');
    assert.match(text, /1\.0\.0/);
    assert.match(text, /apexhive\.hq@proton\.me/);
    for (const phrase of FORBIDDEN) {
      assert.equal(text.includes(phrase), false, `${name} contains forbidden phrase: ${phrase}`);
    }
  }
});

test('README CLI fence is 1:1 with --help output', () => {
  const readme = readFileSync(join(packageRoot, 'README.md'), 'utf8').replace(/\r\n/g, '\n');
  const start = readme.indexOf('## CLI');
  assert.ok(start >= 0);
  const fenceStart = readme.indexOf('```\n', start);
  const fenceEnd = readme.indexOf('\n```', fenceStart + 4);
  assert.ok(fenceStart >= 0 && fenceEnd > fenceStart);
  const fence = readme.slice(fenceStart + 4, fenceEnd);
  assert.equal(fence, helpText().replace(/\n$/, ''));
});
