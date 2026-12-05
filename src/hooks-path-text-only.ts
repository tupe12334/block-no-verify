// cspell:ignore fgrep egrep execdir okdir
import { canMaskMessageValues } from './can-mask-message-values.js'
import { ENV_ASSIGNMENT } from './env-assignment.js'
import { extractNestedStatements } from './extract-nested-statements.js'
import { onlyReadsGitConfig } from './git-config-read.js'
import { isMessageProgram } from './is-message-program.js'
import { MESSAGE_OPTIONS } from './message-options.js'
import { splitStatements } from './split-statements.js'
import { tokenizeCommand } from './tokenize-command.js'

/** Programs that only print or search their words and never run them. */
const TEXT_PROGRAMS = new Set([
  'echo',
  'printf',
  'cat',
  'grep',
  'egrep',
  'fgrep',
  'rg',
  'find',
])

/** `find` actions that run a command, so its words are not only text. */
const FIND_RUNS = new Set(['-exec', '-execdir', '-ok', '-okdir'])

/** The core.hooksPath key, matched case-insensitively like git does. */
const HOOKS_PATH = /core\.hookspath/i

/**
 * Returns the base name of a program word, without a path or `.exe`.
 * @param word - A program word.
 * @returns The lower-case base name.
 */
function baseName(word: string): string {
  const start = Math.max(word.lastIndexOf('/'), word.lastIndexOf('\\')) + 1
  return word
    .slice(start)
    .toLowerCase()
    .replace(/\.exe$/, '')
}

/**
 * Returns true when a statement only prints or searches its words. A bare
 * `git` word in it means unquoted newlines may have merged a git command into
 * the statement, and a backtick or `$(` may run one, so neither is text.
 * @param words - The statement's argv words.
 * @returns True when the statement is text only.
 */
function isTextStatement(words: string[]): boolean {
  const head = words.findIndex(word => !ENV_ASSIGNMENT.test(word))
  if (head === -1) return false
  const [program, ...args] = words.slice(head)
  if (!TEXT_PROGRAMS.has(baseName(program))) return false
  if (args.some(word => baseName(word) === 'git' || /`|\$\(/.test(word))) {
    return false
  }
  return baseName(program) !== 'find' || !args.some(w => FIND_RUNS.has(w))
}

/**
 * Drops commit message and PR body values from a git or gh statement, so
 * prose that names the key is not read as a setting. A command substitution
 * in a value is still checked, as its own nested statement.
 * @param words - The statement's argv words.
 * @returns The words without message values.
 */
function dropMessageValues(words: string[]): string[] {
  const program = words.find(word => !ENV_ASSIGNMENT.test(word))
  if (program === undefined || !isMessageProgram(program)) return words
  const kept: string[] = []
  let previous = ''
  for (const word of words) {
    const [option] = word.split('=')
    const isValue =
      MESSAGE_OPTIONS.has(previous) ||
      (word.includes('=') && MESSAGE_OPTIONS.has(option))
    if (!isValue) kept.push(word)
    previous = word
  }
  return kept
}

/**
 * Returns true when every statement that names core.hooksPath only prints,
 * searches or reads it: a `git config` read, or an `echo`, `printf`, `cat`,
 * `grep`, `rg` or `find` (without `-exec`) word. Statements inside command
 * substitutions count too. Any other statement that names the key, such as a
 * write, an unset, an assignment or an unknown program, makes this false.
 * Commit message and PR body values are left out, but only when the
 * tokenizer's statements match the shell's (see `canMaskMessageValues`).
 * Input the tokenizer cannot parse, or where no statement names the key,
 * makes this false too.
 * @param input - The command text as written, with its quotes.
 * @returns True when no statement can set core.hooksPath.
 */
export function namesHooksPathAsTextOnly(input: string): boolean {
  let statements: string[][]
  try {
    const tokens = tokenizeCommand(input)
    statements = [
      ...splitStatements(tokens),
      ...extractNestedStatements(tokens),
    ]
  } catch {
    return false
  }
  const namesKey = (words: string[]): boolean =>
    words.some(word => HOOKS_PATH.test(word))
  // The key may sit in text the tokenizer drops, such as a heredoc body that
  // a program runs later: then nothing proves it is text.
  if (!statements.some(namesKey)) return false
  const masked = canMaskMessageValues(input)
    ? statements.map(dropMessageValues)
    : statements
  return masked
    .filter(namesKey)
    .every(words => isTextStatement(words) || onlyReadsGitConfig(words))
}
