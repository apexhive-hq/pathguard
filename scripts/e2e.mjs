import { existsSync, mkdtempSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, 'bin', 'pathguard.js');

let failed = 0;
let passed = 0;

/**
 * @param {string} name
 * @param {boolean} ok
 * @param {string} [detail]
 */
function report(name, ok, detail) {
  if (ok) {
    passed += 1;
    process.stdout.write(`PASS  ${name}\n`);
  } else {
    failed += 1;
    process.stdout.write(`FAIL  ${name}${detail ? `\n      ${detail}` : ''}\n`);
  }
}

/**
 * @param {string[]} args
 * @param {{ cwd?: string }} [opts]
 * @returns {Promise<{ code: number | null, stdout: string, stderr: string }>}
 */
function run(args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [bin, ...args], {
      cwd: opts.cwd ?? root,
      windowsHide: true,
    });
    /** @type {Buffer[]} */
    const stdout = [];
    /** @type {Buffer[]} */
    const stderr = [];
    child.stdout.on('data', (/** @type {Buffer} */ c) => stdout.push(c));
    child.stderr.on('data', (/** @type {Buffer} */ c) => stderr.push(c));
    child.on('close', (code) => {
      resolve({
        code,
        stdout: Buffer.concat(stdout).toString('utf8'),
        stderr: Buffer.concat(stderr).toString('utf8'),
      });
    });
  });
}

/** @type {string[]} */
const temps = [];
try {
  const help = await run(['--help']);
  report('--help exits 0', help.code === 0, help.stderr);
  report('--help mentions scan and --demo', help.stdout.includes('scan') && help.stdout.includes('--demo'));

  const version = await run(['--version']);
  report('--version exits 0 and prints 1.0.0', version.code === 0 && version.stdout.trim() === '1.0.0');

  const emptyParent = mkdtempSync(join(tmpdir(), 'pge-'));
  temps.push(emptyParent);
  const empty = join(emptyParent, 'empty');
  mkdirSync(empty);
  const emptyRun = await run(['scan', empty, '--no-git']);
  report(
    'empty directory scan exits 0 without ENOENT',
    emptyRun.code === 0 && !emptyRun.stderr.includes('ENOENT') && !emptyRun.stdout.includes('ENOENT') && /No findings/.test(emptyRun.stdout),
    emptyRun.stderr + emptyRun.stdout.slice(0, 400),
  );
  const leftovers = readdirSync(empty);
  report('empty directory scan leaves no residual files', leftovers.length === 0, leftovers.join(', '));

  const demo = await run(['--demo']);
  report(
    '--demo exits 0 and detects required findings',
    demo.code === 0 &&
      demo.stdout.includes('Demo result: PASS') &&
      demo.stdout.includes('reserved-name') &&
      demo.stdout.includes('illegal-char') &&
      demo.stdout.includes('trailing-dot') &&
      demo.stdout.includes('path-too-long') &&
      demo.stdout.includes('case-conflict'),
    demo.stderr + demo.stdout.slice(-800),
  );

  const good = await run(['scan', join(root, 'examples', 'good-tree'), '--no-git']);
  report('scan examples/good-tree exits 0', good.code === 0, good.stderr + good.stdout.slice(0, 400));

  const bad = await run(['scan', '--from-list', join(root, 'examples', 'bad-tree', 'unsafe-paths.txt'), '--json', '--no-git']);
  let categories = new Set();
  let parsedOk = false;
  try {
    const start = bad.stdout.indexOf('{');
    const reportJson = JSON.parse(bad.stdout.slice(start));
    categories = new Set((reportJson.findings ?? []).map((/** @type {{ category: string }} */ f) => f.category));
    parsedOk = true;
  } catch {
    parsedOk = false;
  }
  report(
    'scan --from-list examples/bad-tree exits 1 with all five categories',
    bad.code === 1 &&
      parsedOk &&
      categories.has('reserved-name') &&
      categories.has('illegal-char') &&
      categories.has('trailing-dot-or-space') &&
      categories.has('path-too-long') &&
      categories.has('case-conflict'),
    bad.stderr + bad.stdout.slice(0, 400),
  );

  const work = mkdtempSync(join(tmpdir(), 'pgw-'));
  temps.push(work);
  writeFileSync(join(work, 'ok.md'), '# Notes\n', 'utf8');
  const clean = await run(['scan', work, '--no-git'], { cwd: work });
  const leftover = readdirSync(work).filter((n) => n !== 'ok.md');
  report(
    'scan does not write tmp/lock files into the working directory',
    clean.code === 0 && leftover.length === 0,
    leftover.join(', ') + clean.stderr,
  );

  const rootTmp = existsSync(join(root, '.tmp')) || readdirSync(root).some((n) => n.endsWith('.tmp'));
  report('project root has no leftover .tmp', !rootTmp);
} finally {
  for (const dir of temps) {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // best-effort cleanup
    }
  }
}

process.stdout.write(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.stdout.write('test:e2e failed\n');
  process.exitCode = 1;
} else {
  process.stdout.write('test:e2e passed\n');
}
