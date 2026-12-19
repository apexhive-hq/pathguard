export const EXIT_OK = 0;
export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

/**
 * Default absolute path length limit. This is the Win32 MAX_PATH constant
 * (260). pathguard flags a path when the measured length is greater than or
 * equal to this value. See README for the measurement rules
 * and the NUL-terminator interpretation.
 */
export const DEFAULT_MAX_PATH = 260;

/** Maximum length of a single path segment on Windows / NTFS. */
export const DEFAULT_MAX_COMPONENT = 255;

export const SKIP_DIR_GIT = '.git';
export const SKIP_DIR_NODE_MODULES = 'node_modules';

export const RESERVED_NAMES = Object.freeze([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
]);

export const RESERVED_NAME_RE = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/i;

/** Characters that are illegal in a Windows path segment, including C0 controls. */
export const ILLEGAL_CHAR_RE = /[<>:"/\\|?*\u0000-\u001F]/;

export const FINDING_IDS = Object.freeze({
  reservedName: 'reserved-name',
  illegalChar: 'illegal-char',
  trailingDot: 'trailing-dot',
  trailingSpace: 'trailing-space',
  pathTooLong: 'path-too-long',
  componentTooLong: 'component-too-long',
  caseConflict: 'case-conflict',
});

export const CATEGORIES = Object.freeze({
  reservedName: 'reserved-name',
  illegalChar: 'illegal-char',
  trailingDotOrSpace: 'trailing-dot-or-space',
  pathTooLong: 'path-too-long',
  caseConflict: 'case-conflict',
});
