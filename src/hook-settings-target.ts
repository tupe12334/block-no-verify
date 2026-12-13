/**
 * Every `-C` and `cd` word: each one moves git to another directory. `-C`
 * needs no space after it (git reads `-C/dir` and `-C=dir` too), and either
 * word may be quoted (`"-C"`, `'cd'`) or end at `;`.
 */
const DIR_WORDS = /(?:^|\s)["']?-C|(?:^|[\s;&|(])["']?cd["']?(?=[\s;&|)]|$)/g

/**
 * `cd <dir> &&` at the very start of the input. The directory is an absolute
 * literal: it starts with `/`, with no `$`, backtick, `~`, glob or space. A
 * relative one is refused: the hook's directory may differ from the shell's. It may be quoted
 * with `"` or `'`.
 */
const LEADING_CD =
  /^\s*cd\s+(?:"(\/[\w@%+=:,./-]*)"|'(\/[\w@%+=:,./-]*)'|(\/[\w@%+=:,./-]*))\s*&&\s/

/** `git -C <dir> ` at the start of a statement, with the same literal rule. */
const GIT_DASH_C =
  /^\s*git\s+-C\s+(?:"(\/[\w@%+=:,./-]*)"|'(\/[\w@%+=:,./-]*)'|(\/[\w@%+=:,./-]*))\s/

/** A literal directory, or `'unsafe'` when the -C or cd form is not allowed. */
type HookSettingsTarget = { dir?: string } | 'unsafe'

/**
 * Returns the one capture group that matched. The other groups are undefined,
 * and `join` turns them into empty strings.
 * @param match - The result of `exec` on one of the patterns above.
 * @returns The captured directory.
 */
function captured(match: RegExpExecArray): string {
  return match.slice(1).join('')
}

/**
 * A `.` or `..` segment is refused: the shell's `cd` resolves `..` in the link
 * path, while git runs in the real directory, so a symlink could point the
 * check at one repo and the setting at another.
 * @param dir - The captured absolute directory.
 * @returns `{ dir }`, or `'unsafe'` when a segment is `.` or `..`.
 */
function literalDir(dir: string): HookSettingsTarget {
  return dir.split('/').some(part => part === '.' || part === '..')
    ? 'unsafe'
    : { dir }
}

/**
 * Returns the directory that the core.hooksPath settings run in: none (the
 * hook's own directory), a literal directory, or unsafe. Exactly one `-C` or
 * `cd` word is allowed. It must be either a `cd <dir> &&` at the very start of
 * the input, or `git -C <dir>` at the start of the ONLY statement (split on
 * `;&|()` and newlines) that names the key (case-insensitive core.hookspath).
 * Anything else with a `-C` or `cd` word is unsafe.
 * @param input - The command string to scan.
 * @returns `{}` for no directory, `{ dir }` for a literal one, or `'unsafe'`.
 */
export function hookSettingsTarget(input: string): HookSettingsTarget {
  const found = input.match(DIR_WORDS)
  if (found === null) return {}
  if (found.length > 1) return 'unsafe'
  const cd = LEADING_CD.exec(input)
  if (cd !== null) return literalDir(captured(cd))
  const naming = input
    .split(/[;&|()\n]/)
    .filter(part => /core\.hookspath/i.test(part))
  const dashC = naming.length === 1 ? GIT_DASH_C.exec(naming[0]) : null
  return dashC === null ? 'unsafe' : literalDir(captured(dashC))
}
