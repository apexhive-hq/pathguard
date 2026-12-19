import { EXIT_USAGE } from './constants.js';
import { parseArgs } from './args.js';
import { helpText, versionText } from './helptext.js';
import { runDemo } from './demo.js';
import { formatHuman, formatJson } from './report.js';
import { runScan } from './scan.js';

/**
 * @param {string[]} argv
 * @returns {Promise<number>}
 */
export async function runCli(argv) {
  const parsed = parseArgs(argv);
  if (parsed.command === 'help') {
    process.stdout.write(helpText());
    return 0;
  }
  if (parsed.command === 'version') {
    process.stdout.write(`${versionText()}\n`);
    return 0;
  }
  if (parsed.command === 'usage') {
    const msg = parsed.error ? `pathguard: ${parsed.error}\n` : 'pathguard: invalid arguments\n';
    process.stderr.write(msg);
    process.stderr.write('Use pathguard --help for usage.\n');
    return EXIT_USAGE;
  }
  if (parsed.command === 'demo') {
    return runDemo(parsed.json);
  }

  const report = runScan({
    dir: parsed.dir || '.',
    fromList: parsed.fromList,
    maxPath: parsed.maxPath,
    includeNodeModules: parsed.includeNodeModules,
    noGit: parsed.noGit,
  });
  if (parsed.json) {
    process.stdout.write(formatJson(report));
  } else {
    process.stdout.write(formatHuman(report));
  }
  return report.exitCode;
}
