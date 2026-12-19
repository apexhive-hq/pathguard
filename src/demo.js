import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT_FAIL, EXIT_OK } from './constants.js';
import { REQUIRED_DEMO_CATEGORIES, REQUIRED_DEMO_IDS, writeGoodTree, writeUnsafePathList } from './fixtures.js';
import { formatHuman, formatJson } from './report.js';
import { runScan } from './scan.js';

/**
 * @param {string} startDir
 * @returns {{ good: string, list: string } | null}
 */
function findBundledExamples(startDir) {
  const good = join(startDir, 'examples', 'good-tree');
  const list = join(startDir, 'examples', 'bad-tree', 'unsafe-paths.txt');
  if (existsSync(join(good, 'README.md')) && existsSync(list)) {
    return { good, list };
  }
  return null;
}

/**
 * @param {import('./report.js').ScanReport} report
 * @param {readonly string[]} required
 * @returns {string[]}
 */
function missingIds(report, required) {
  const have = new Set(report.findings.map((f) => f.id));
  return required.filter((id) => !have.has(id));
}

/**
 * @param {import('./report.js').ScanReport} report
 * @param {readonly string[]} required
 * @returns {string[]}
 */
function missingCategories(report, required) {
  const have = new Set(report.findings.map((f) => f.category));
  return required.filter((id) => !have.has(id));
}

/**
 * @param {boolean} asJson
 * @returns {Promise<number>}
 */
export async function runDemo(asJson) {
  const selfRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const bundled = findBundledExamples(selfRoot);
  /** @type {string | null} */
  let temp = null;
  /** @type {string} */
  let goodDir;
  /** @type {string} */
  let listFile;

  if (bundled) {
    goodDir = bundled.good;
    listFile = bundled.list;
  } else {
    temp = mkdtempSync(join(tmpdir(), 'pathguard-demo-'));
    const good = join(temp, 'good-tree');
    const bad = join(temp, 'bad-tree');
    writeGoodTree(good);
    const { mkdirSync } = await import('node:fs');
    mkdirSync(bad, { recursive: true });
    listFile = join(bad, 'unsafe-paths.txt');
    writeUnsafePathList(listFile);
    goodDir = good;
  }

  try {
    const good = runScan({ dir: goodDir, noGit: true });
    const bad = runScan({ dir: goodDir, fromList: listFile, noGit: true });
    const missing = missingIds(bad, REQUIRED_DEMO_IDS);
    const missingCats = missingCategories(bad, REQUIRED_DEMO_CATEGORIES);
    const goodOk = good.ok && good.exitCode === EXIT_OK;
    const badOk = !bad.ok && bad.exitCode === EXIT_FAIL && missing.length === 0 && missingCats.length === 0;
    const ok = goodOk && badOk;

    const goodView = { ...good, dir: 'examples/good-tree' };
    const badView = { ...bad, dir: 'examples/bad-tree/unsafe-paths.txt' };

    if (asJson) {
      const payload = {
        ok,
        exitCode: ok ? EXIT_OK : EXIT_FAIL,
        good: goodView,
        bad: badView,
        expectedBadIds: [...REQUIRED_DEMO_IDS],
        expectedBadCategories: [...REQUIRED_DEMO_CATEGORIES],
        missingBadIds: missing,
        missingBadCategories: missingCats,
        goodDir: 'examples/good-tree',
        listFile: 'examples/bad-tree/unsafe-paths.txt',
      };
      process.stdout.write(formatJson(payload));
      return ok ? EXIT_OK : EXIT_FAIL;
    }

    const lines = [
      'pathguard --demo',
      '',
      '1) examples/good-tree (expected: PASS)',
      formatHuman(goodView).trimEnd(),
      '',
      '2) examples/bad-tree/unsafe-paths.txt (expected: FAIL with all five problem categories)',
      formatHuman(badView).trimEnd(),
      '',
    ];
    if (!goodOk) {
      lines.push('Demo error: good-tree did not pass.');
    }
    if (!badOk) {
      if (missing.length > 0) {
        lines.push(`Demo error: unsafe path list did not report expected findings: ${missing.join(', ')}`);
      } else if (missingCats.length > 0) {
        lines.push(`Demo error: missing categories: ${missingCats.join(', ')}`);
      } else if (bad.ok) {
        lines.push('Demo error: unsafe path list passed, but it must fail.');
      }
    }
    if (ok) {
      lines.push(
        'Demo result: PASS (good-tree passed; unsafe path list failed for reserved names, illegal characters, trailing dots/spaces, over-long paths, and case conflicts).',
      );
    } else {
      lines.push('Demo result: FAIL');
    }
    process.stdout.write(`${lines.join('\n')}\n`);
    return ok ? EXIT_OK : EXIT_FAIL;
  } finally {
    if (temp) {
      rmSync(temp, { recursive: true, force: true });
    }
  }
}
