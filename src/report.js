import { DEFAULT_MAX_PATH, EXIT_FAIL, EXIT_OK } from './constants.js';

/**
 * @typedef {object} ScanReport
 * @property {boolean} ok
 * @property {number} exitCode
 * @property {string} dir
 * @property {number} pathCount
 * @property {number} maxPath
 * @property {string} source
 * @property {import('./rules.js').Finding[]} findings
 * @property {string} [error]
 */

/**
 * @param {import('./rules.js').Finding[]} findings
 * @returns {number}
 */
export function exitCodeForFindings(findings) {
  return findings.length > 0 ? EXIT_FAIL : EXIT_OK;
}

/**
 * @param {ScanReport} report
 * @returns {string}
 */
export function formatHuman(report) {
  const lines = [];
  lines.push('pathguard scan');
  lines.push(`Directory: ${report.dir}`);
  lines.push(`Paths inspected: ${report.pathCount}`);
  lines.push(`Max path limit: ${report.maxPath} (Windows MAX_PATH default ${DEFAULT_MAX_PATH})`);
  lines.push(`Source: ${report.source}`);
  if (report.error) {
    lines.push(`Error: ${report.error}`);
  }
  lines.push('');
  if (!report.findings || report.findings.length === 0) {
    lines.push('No findings.');
  } else {
    for (const finding of report.findings) {
      const loc = finding.path ? ` [${finding.path}]` : '';
      lines.push(`ERROR ${finding.id}${loc}: ${finding.message}`);
    }
  }
  lines.push('');
  const errors = (report.findings || []).length;
  if (report.ok) {
    lines.push('Result: PASS');
  } else {
    lines.push(`Result: FAIL (${errors} error${errors === 1 ? '' : 's'})`);
  }
  return `${lines.join('\n')}\n`;
}

/**
 * @param {object} report
 * @returns {string}
 */
export function formatJson(report) {
  return `${JSON.stringify(report, null, 2)}\n`;
}
