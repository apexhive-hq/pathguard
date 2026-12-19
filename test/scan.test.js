import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdirSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { runScan } from '../src/scan.js';
import { parseGitLsFilesOutput } from '../src/git.js';
import { cleanupTemp, examplesDir, makeTemp, runCli } from './helpers.js';

/** @type {string[]} */
const temps = [];
after(() => {
  for (const dir of temps) cleanupTemp(dir);
});

test('empty directory scan exits 0 without ENOENT and leaves no residual files', async () => {
  const parent = makeTemp();
  temps.push(parent);
  const empty = join(parent, 'empty');
  mkdirSync(empty);
  const result = await runCli(['scan', empty, '--no-git']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /No findings/);
  assert.match(result.stdout, /Result: PASS/);
  assert.doesNotMatch(result.stdout, /ENOENT/);
  assert.doesNotMatch(result.stderr, /ENOENT/);
  assert.deepEqual(readdirSync(empty), []);
});

test('missing directory is reported as an error without a raw stack as the only explanation', async () => {
  const parent = makeTemp();
  temps.push(parent);
  const missing = join(parent, 'does-not-exist');
  const result = await runCli(['scan', missing, '--no-git', '--json']);
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.equal(report.ok, false);
  assert.match(report.error || '', /directory not found/);
  assert.doesNotMatch(result.stderr, /at /);
  assert.equal(existsSync(missing), false);
});

test('scan skips node_modules by default and includes them with --include-node-modules', async () => {
  const dir = makeTemp();
  temps.push(dir);
  mkdirSync(join(dir, 'node_modules', 'fake'), { recursive: true });
  writeFileSync(join(dir, 'ok.txt'), 'ok\n', 'utf8');
  // A reserved *string* is not created as a device file; we only put a safe
  // name under node_modules and inject a list for the skip rule via runScan
  // plus a real tree. Also write a path list that points into node_modules.
  writeFileSync(join(dir, 'node_modules', 'fake', 'index.js'), 'module.exports = 1;\n', 'utf8');

  const skipped = runScan({ dir, noGit: true });
  assert.equal(skipped.ok, true, JSON.stringify(skipped.findings));
  assert.equal(skipped.findings.some((f) => f.path.includes('node_modules')), false);

  const list = join(dir, 'paths.txt');
  writeFileSync(list, 'ok.txt\nnode_modules/CON.txt\n', 'utf8');
  const fromList = runScan({ dir, fromList: list, noGit: true });
  assert.equal(fromList.findings.some((f) => f.id === 'reserved-name'), false);

  const included = runScan({ dir, fromList: list, noGit: true, includeNodeModules: true });
  assert.ok(included.findings.some((f) => f.id === 'reserved-name' && f.path.includes('node_modules')));
});

test('scan examples/good-tree passes; --from-list bad-tree fails with all five categories', async () => {
  const good = await runCli(['scan', join(examplesDir, 'good-tree'), '--no-git']);
  assert.equal(good.status, 0, good.stdout + good.stderr);
  assert.match(good.stdout, /Result: PASS/);

  const bad = await runCli([
    'scan',
    '--from-list',
    join(examplesDir, 'bad-tree', 'unsafe-paths.txt'),
    '--json',
    '--no-git',
  ]);
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  const report = JSON.parse(bad.stdout);
  const ids = new Set(report.findings.map((/** @type {{ id: string }} */ f) => f.id));
  const cats = new Set(report.findings.map((/** @type {{ category: string }} */ f) => f.category));
  for (const id of ['reserved-name', 'illegal-char', 'trailing-dot', 'trailing-space', 'path-too-long', 'case-conflict']) {
    assert.ok(ids.has(id), `missing id ${id}`);
  }
  for (const cat of ['reserved-name', 'illegal-char', 'trailing-dot-or-space', 'path-too-long', 'case-conflict']) {
    assert.ok(cats.has(cat), `missing category ${cat}`);
  }
});

test('size: a real directory tree whose absolute path is >= 260 is flagged', async () => {
  const dir = makeTemp('pathguard-long-');
  temps.push(dir);
  let current = dir;
  // Keep each segment short so we stay under the 255-character component limit.
  while (current.length < 240) {
    current = join(current, 'abcdefghij');
    mkdirSync(current, { recursive: true });
  }
  const remain = Math.max(8, 260 - current.length - 1);
  const name = `${'n'.repeat(remain)}.txt`;
  const file = join(current, name);
  try {
    writeFileSync(file, 'x', 'utf8');
  } catch (err) {
    // On platforms that reject long paths, the string-level size tests still
    // cover the rule. Record that we could not materialize the file.
    assert.ok(err instanceof Error);
    return;
  }
  const result = await runCli(['scan', dir, '--no-git', '--json']);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  const report = JSON.parse(result.stdout);
  assert.ok(
    report.findings.some((/** @type {{ id: string }} */ f) => f.id === 'path-too-long'),
    result.stdout,
  );
});

test('case-conflict is visible after merging a Node-built Git-tracked path list (no system git)', () => {
  const dir = makeTemp('pathguard-git-');
  temps.push(dir);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  writeFileSync(join(dir, 'docs', 'File.txt'), 'ok\n', 'utf8');
  writeFileSync(join(dir, 'README.md'), 'ok\n', 'utf8');

  // Fixture is a `git ls-files -z` listing: both casings are tracked, even
  // though a case-insensitive volume can only store one file on disk.
  const raw = Buffer.from(['README.md', 'docs/File.txt', 'docs/file.txt', ''].join('\0'), 'utf8');
  const gitPaths = parseGitLsFilesOutput(raw);
  assert.deepEqual(gitPaths, ['README.md', 'docs/File.txt', 'docs/file.txt']);

  const report = runScan({ dir, noGit: false, gitPaths });
  assert.match(report.source, /git/);
  assert.match(report.source, /filesystem/);
  const conflicts = report.findings.filter((f) => f.id === 'case-conflict');
  assert.ok(conflicts.length >= 2, JSON.stringify(report.findings, null, 2));
  assert.ok(conflicts.some((f) => f.path === 'docs/File.txt' || f.path.endsWith('docs/File.txt')));
  assert.ok(conflicts.some((f) => f.path === 'docs/file.txt' || f.path.endsWith('docs/file.txt')));
});
