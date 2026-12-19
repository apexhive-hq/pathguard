import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

export const packageRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const binPath = join(packageRoot, 'bin', 'pathguard.js');
export const examplesDir = join(packageRoot, 'examples');

export function makeTemp(prefix = 'pathguard-test-') {
  return mkdtempSync(join(tmpdir(), prefix));
}

/**
 * @param {string} dir
 */
export function cleanupTemp(dir) {
  if (dir && existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * @param {string[]} args
 * @param {{ cwd?: string, timeout?: number }} [options]
 * @returns {Promise<{ status: number | null, stdout: string, stderr: string }>}
 */
export function runCli(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [binPath, ...args], {
      cwd: options.cwd || packageRoot,
      windowsHide: true,
      env: { ...process.env },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`timeout running pathguard ${args.join(' ')}`));
    }, options.timeout || 30000);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
  });
}

export const FORBIDDEN = [
  'Free MIT',
  '100% free',
  '100% Free',
  'Open-Core',
  'Open Core',
  'x402',
  'Zero Personal Code Paywalls',
  'Founding Batch',
  'steady forever',
  'no fake countdown',
  'KV-backed',
  'C:\\Users',
  'C:/Users',
  '/Users/dev/',
  '/home/dev/',
  'file:///Users/',
];

/**
 * @param {string} text
 * @param {string} label
 */
export function assertNoForbidden(text, label) {
  for (const phrase of FORBIDDEN) {
    if (text.includes(phrase)) {
      throw new Error(`${label} contains forbidden phrase: ${phrase}`);
    }
  }
}
