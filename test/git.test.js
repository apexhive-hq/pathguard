import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeFilesystemAndGitPaths, parseGitLsFilesOutput } from '../src/git.js';

test('parseGitLsFilesOutput reads a Node-built NUL-separated listing', () => {
  const raw = Buffer.from(['src/Index.ts', 'src/index.ts', 'README.md', ''].join('\0'), 'utf8');
  assert.deepEqual(parseGitLsFilesOutput(raw), ['src/Index.ts', 'src/index.ts', 'README.md']);
  assert.deepEqual(parseGitLsFilesOutput(''), []);
  assert.deepEqual(parseGitLsFilesOutput(Buffer.from(['a', 'b', ''].join('\0'), 'utf8')), ['a', 'b']);
  assert.deepEqual(parseGitLsFilesOutput('docs\\File.txt\0docs\\file.txt\0'), ['docs/File.txt', 'docs/file.txt']);
});

test('mergeFilesystemAndGitPaths keeps Git-only casings and drops duplicates', () => {
  const merged = mergeFilesystemAndGitPaths(
    ['README.md', 'docs/File.txt'],
    ['README.md', 'docs/File.txt', 'docs/file.txt'],
  );
  assert.deepEqual(merged, ['README.md', 'docs/File.txt', 'docs/file.txt']);
  assert.deepEqual(mergeFilesystemAndGitPaths(['a\\b'], ['a/b', 'c']), ['a/b', 'c']);
});
