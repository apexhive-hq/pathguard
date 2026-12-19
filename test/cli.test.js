import assert from 'node:assert/strict';
import { test } from 'node:test';
import { helpText, versionText } from '../src/helptext.js';
import { REQUIRED_DEMO_CATEGORIES, REQUIRED_DEMO_IDS } from '../src/fixtures.js';
import { assertNoForbidden, runCli } from './helpers.js';

test('--help is real, usable, and free of disallowed language', async () => {
  const result = await runCli(['--help']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, helpText());
  assert.match(result.stdout, /pathguard scan/);
  assert.match(result.stdout, /--demo/);
  assert.match(result.stdout, /--json/);
  assert.match(result.stdout, /--version/);
  assert.match(result.stdout, /--from-list/);
  assert.match(result.stdout, /--max-path/);
  assert.match(result.stdout, /Exit codes:/);
  assertNoForbidden(result.stdout, '--help');
  assert.equal(result.stderr, '');
});

test('--version prints the package version', async () => {
  const result = await runCli(['--version']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, `${versionText()}\n`);
  assert.equal(result.stdout.trim(), '1.0.0');
});

test('missing command and unknown options exit 2', async () => {
  const none = await runCli([]);
  assert.equal(none.status, 2);
  assert.match(none.stderr, /missing command/);

  const unknown = await runCli(['--nope']);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown option/);

  const cmd = await runCli(['check']);
  assert.equal(cmd.status, 2);
  assert.match(cmd.stderr, /unknown command/);
});

test('--demo proves good-tree passes and the unsafe path list is caught', async () => {
  const result = await runCli(['--demo']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Demo result: PASS/);
  assert.match(result.stdout, /good-tree/);
  assert.match(result.stdout, /unsafe-paths\.txt/);
  for (const id of REQUIRED_DEMO_IDS) {
    assert.match(result.stdout, new RegExp(id), `demo output missing ${id}`);
  }
  assert.doesNotMatch(result.stdout, /ENOENT/);
  assertNoForbidden(result.stdout, '--demo');
});

test('--demo --json reports the same outcome', async () => {
  const result = await runCli(['--demo', '--json']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.exitCode, 0);
  assert.equal(payload.good.ok, true);
  assert.equal(payload.bad.ok, false);
  const ids = payload.bad.findings.map((/** @type {{ id: string }} */ f) => f.id);
  const cats = payload.bad.findings.map((/** @type {{ category: string }} */ f) => f.category);
  for (const id of REQUIRED_DEMO_IDS) {
    assert.ok(ids.includes(id), `missing ${id}`);
  }
  for (const cat of REQUIRED_DEMO_CATEGORIES) {
    assert.ok(cats.includes(cat), `missing category ${cat}`);
  }
});
