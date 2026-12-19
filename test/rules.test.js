import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolve } from 'node:path';
import {
  DEFAULT_MAX_COMPONENT,
  DEFAULT_MAX_PATH,
  RESERVED_NAMES,
} from '../src/constants.js';
import {
  analyzePath,
  analyzePaths,
  caseConflictFindings,
  isReservedSegment,
  measuredAbsolutePath,
  pathSegments,
} from '../src/rules.js';

test('reserved names cover CON, PRN, AUX, NUL, COM1-COM9, LPT1-LPT9, with extensions and mid-path', () => {
  assert.equal(RESERVED_NAMES.length, 22);
  for (const name of RESERVED_NAMES) {
    assert.equal(isReservedSegment(name), true, name);
    assert.equal(isReservedSegment(name.toLowerCase()), true, name.toLowerCase());
    assert.equal(isReservedSegment(`${name}.txt`), true, `${name}.txt`);
    const findings = analyzePath(`dir/${name}.log`);
    assert.ok(
      findings.some((f) => f.id === 'reserved-name' && f.path === `dir/${name}.log`),
      `missing reserved-name for dir/${name}.log`,
    );
  }
  assert.equal(isReservedSegment('CONSOLE'), false);
  assert.equal(isReservedSegment('COM10'), false);
  assert.equal(isReservedSegment('LPT10'), false);
  assert.equal(isReservedSegment('ACON'), false);
  assert.equal(isReservedSegment('CON.foo.bar'), true);
  assert.equal(isReservedSegment('CON.'), true);
  assert.equal(isReservedSegment('CON '), true);
  const none = analyzePath('src/console.txt');
  assert.equal(none.some((f) => f.id === 'reserved-name'), false);
});

test('illegal characters include <>:"/\\|?* and control characters in a segment', () => {
  const samples = {
    'a<b.txt': '<',
    'a>b.txt': '>',
    'a:b.txt': ':',
    'a"b.txt': '"',
    'a|b.txt': '|',
    'a?b.txt': '?',
    'a*b.txt': '*',
  };
  for (const [name, ch] of Object.entries(samples)) {
    const findings = analyzePath(`x/${name}`);
    assert.ok(
      findings.some((f) => f.id === 'illegal-char' && f.message.includes(`"${ch}"`)),
      `expected illegal-char for ${name}`,
    );
  }
  const control = analyzePath(`x/foo${String.fromCharCode(7)}.txt`);
  assert.ok(control.some((f) => f.id === 'illegal-char' && f.message.includes('U+0007')));
  // Drive-letter colon is not a segment character.
  const drive = analyzePath('C:\\Users\\Public\\readme.txt');
  assert.equal(drive.some((f) => f.id === 'illegal-char'), false);
  assert.deepEqual(pathSegments('C:\\Users\\Public\\readme.txt'), ['Users', 'Public', 'readme.txt']);
});

test('trailing dot and trailing space are reported, but . and .. are not', () => {
  const dot = analyzePath('docs/notes.');
  assert.ok(dot.some((f) => f.id === 'trailing-dot'));
  const space = analyzePath('docs/notes ');
  assert.ok(space.some((f) => f.id === 'trailing-space'));
  const both = analyzePath('docs/notes. ');
  assert.ok(both.some((f) => f.id === 'trailing-space'));
  assert.equal(analyzePath('.').some((f) => f.id === 'trailing-dot'), false);
  assert.equal(analyzePath('src/..').some((f) => f.id === 'trailing-dot'), false);
});

test('size: default MAX_PATH 260 flags length >= 260 and allows 259; component limit 255', () => {
  const root = 'C:\\r';
  // measuredAbsolutePath of an already-absolute path uses the path as-is
  // (after stripping \\?\). Build absolute strings of exact length.
  const prefix = 'C:\\';
  const short = `${prefix}${'a'.repeat(259 - prefix.length)}`;
  const exact = `${prefix}${'b'.repeat(260 - prefix.length)}`;
  const longer = `${prefix}${'c'.repeat(261 - prefix.length)}`;
  assert.equal(short.length, 259);
  assert.equal(exact.length, 260);
  assert.equal(longer.length, 261);
  assert.equal(measuredAbsolutePath(short, root).length, 259);

  const shortFindings = analyzePath(short, { maxPath: DEFAULT_MAX_PATH });
  assert.equal(shortFindings.some((f) => f.id === 'path-too-long'), false, JSON.stringify(shortFindings));

  const exactFindings = analyzePath(exact, { maxPath: DEFAULT_MAX_PATH });
  assert.ok(exactFindings.some((f) => f.id === 'path-too-long'));
  assert.match(exactFindings.find((f) => f.id === 'path-too-long')?.message || '', /260 is >= the limit 260/);

  const longerFindings = analyzePath(longer, { maxPath: DEFAULT_MAX_PATH });
  assert.ok(longerFindings.some((f) => f.id === 'path-too-long'));

  const custom = analyzePath(short, { maxPath: 259 });
  assert.ok(custom.some((f) => f.id === 'path-too-long'));

  const prefixLong = analyzePath(`\\\\?\\${exact}`);
  assert.ok(prefixLong.some((f) => f.id === 'path-too-long'));

  const okComponent = analyzePath(`dir/${'n'.repeat(DEFAULT_MAX_COMPONENT)}.txt`);
  // 'n'*255 + we added .txt? That would be 259. Use exact 255 segment.
  const okSeg = analyzePath(`dir/${'n'.repeat(DEFAULT_MAX_COMPONENT)}`);
  assert.equal(okSeg.some((f) => f.id === 'component-too-long'), false);

  const longSeg = analyzePath(`dir/${'n'.repeat(DEFAULT_MAX_COMPONENT + 1)}`);
  assert.ok(longSeg.some((f) => f.id === 'component-too-long'));
  void okComponent;
});

test('case-conflict detects File.txt vs file.txt in the same directory', () => {
  const findings = analyzePaths(['docs/File.txt', 'docs/file.txt', 'docs/other.txt', 'src/file.txt']);
  const conflicts = findings.filter((f) => f.id === 'case-conflict');
  assert.equal(conflicts.length, 2);
  assert.ok(conflicts.some((f) => f.path === 'docs/File.txt'));
  assert.ok(conflicts.some((f) => f.path === 'docs/file.txt'));
  assert.equal(conflicts.some((f) => f.path === 'src/file.txt'), false);
  assert.match(conflicts[0].message, /File\.txt/);
  assert.match(conflicts[0].message, /file\.txt/);

  const foldedParent = caseConflictFindings(['src/File.txt', 'SRC/file.txt']);
  assert.ok(foldedParent.length >= 2);
  assert.ok(foldedParent.some((f) => f.id === 'case-conflict'));
});

test('analyzePaths skips node_modules by default and can include them', () => {
  const skipped = analyzePaths(['node_modules/CON.txt', 'src/ok.txt']);
  assert.equal(skipped.some((f) => f.path.includes('node_modules')), false);
  const included = analyzePaths(['node_modules/CON.txt'], { includeNodeModules: true });
  assert.ok(included.some((f) => f.id === 'reserved-name'));
});
