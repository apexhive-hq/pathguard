/**
 * @typedef {object} ParsedArgs
 * @property {'help' | 'version' | 'demo' | 'scan' | 'usage'} command
 * @property {string} [dir]
 * @property {string} [fromList]
 * @property {boolean} json
 * @property {number} [maxPath]
 * @property {boolean} includeNodeModules
 * @property {boolean} noGit
 * @property {string} [error]
 */

/**
 * @param {string[]} argv
 * @returns {ParsedArgs}
 */
export function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.some((a) => a === '--help' || a === '-h')) {
    return empty('help');
  }
  if (args.some((a) => a === '--version' || a === '-v')) {
    return empty('version');
  }

  let json = false;
  /** @type {string | undefined} */
  let dir;
  /** @type {string | undefined} */
  let fromList;
  /** @type {number | undefined} */
  let maxPath;
  let includeNodeModules = false;
  let noGit = false;
  let demo = false;
  /** @type {string[]} */
  const positionals = [];

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--json') {
      json = true;
      continue;
    }
    if (a === '--demo') {
      demo = true;
      continue;
    }
    if (a === '--include-node-modules') {
      includeNodeModules = true;
      continue;
    }
    if (a === '--no-git') {
      noGit = true;
      continue;
    }
    if (a === '--dir' || a === '--from-list' || a === '--max-path') {
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        return usage(json, `missing value for ${a}`);
      }
      if (a === '--dir') dir = next;
      else if (a === '--from-list') fromList = next;
      else {
        const parsed = parseMaxPath(next);
        if (parsed.error) return usage(json, parsed.error);
        maxPath = parsed.value;
      }
      i += 1;
      continue;
    }
    if (a.startsWith('--dir=')) {
      const value = a.slice('--dir='.length);
      if (!value) return usage(json, 'missing value for --dir');
      dir = value;
      continue;
    }
    if (a.startsWith('--from-list=')) {
      const value = a.slice('--from-list='.length);
      if (!value) return usage(json, 'missing value for --from-list');
      fromList = value;
      continue;
    }
    if (a.startsWith('--max-path=')) {
      const value = a.slice('--max-path='.length);
      const parsed = parseMaxPath(value);
      if (parsed.error) return usage(json, parsed.error);
      maxPath = parsed.value;
      continue;
    }
    if (a.startsWith('-') && a !== '-') {
      return usage(json, `unknown option: ${a}`);
    }
    positionals.push(a);
  }

  if (demo) {
    if (positionals.length > 0) {
      return usage(json, '--demo does not take a command or directory; run pathguard --demo');
    }
    if (dir || fromList) {
      return usage(json, '--demo does not accept --dir or --from-list; it uses the bundled examples');
    }
    return {
      command: 'demo',
      json,
      includeNodeModules,
      noGit,
      maxPath,
    };
  }

  if (positionals[0] === 'scan') {
    const rest = positionals.slice(1);
    if (rest.length > 1) {
      return usage(json, 'too many arguments for scan');
    }
    if (rest[0] && dir && rest[0] !== dir) {
      return usage(json, 'conflicting directory arguments');
    }
    return {
      command: 'scan',
      dir: rest[0] || dir || '.',
      fromList,
      json,
      maxPath,
      includeNodeModules,
      noGit,
    };
  }

  if (positionals.length === 0) {
    return usage(
      json,
      'missing command. Use pathguard scan, pathguard --demo, or pathguard --help',
    );
  }

  return usage(json, `unknown command: ${positionals[0]}`);
}

/**
 * @param {'help' | 'version'} command
 * @returns {ParsedArgs}
 */
function empty(command) {
  return { command, json: false, includeNodeModules: false, noGit: false };
}

/**
 * @param {boolean} json
 * @param {string} error
 * @returns {ParsedArgs}
 */
function usage(json, error) {
  return { command: 'usage', json, includeNodeModules: false, noGit: false, error };
}

/**
 * @param {string} value
 * @returns {{ value?: number, error?: string }}
 */
function parseMaxPath(value) {
  if (!value) return { error: 'missing value for --max-path' };
  if (!/^[0-9]+$/.test(value)) {
    return { error: '--max-path must be a positive integer' };
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    return { error: '--max-path must be a positive integer' };
  }
  return { value: n };
}
