import { canMaskMessageValues } from './can-mask-message-values.js'
import { ENV_ASSIGNMENT } from './env-assignment.js'
import { extractNestedStatements } from './extract-nested-statements.js'
import { isMessageProgram } from './is-message-program.js'
import { keyStatementKind } from './key-statement.js'
import { MESSAGE_OPTIONS } from './message-options.js'
import type { ParseToken } from './parse-token.js'
import { tokenizeCommand } from './tokenize-command.js'

/** Shell control operators that end a statement. */
const CONTROL_OPERATORS = new Set([';', '&&', '||', '|', '|&', '&'])

/** Redirections. `(`, `<(` and any other operator leave the tokenized path. */
const REDIRECTS = new Set(['>', '>>', '<', '>&', '<&', '&>', '>|'])

/** The core.hooksPath key, matched case-insensitively like git does. */
const HOOKS_PATH = /core\.hookspath/i

/** One statement, with what its redirections and its pipe do. */
interface Statement {
  /** The argv words, without redirection operators and targets. */
  words: string[]
  /** True when it writes output to a file, which a later statement can read. */
  writesFile: boolean
  /** True when a `|` sends its output to the next statement. */
  pipesOut: boolean
}

/**
 * Returns true when a word names core.hooksPath, or may name it once the
 * shell expands a brace or a glob in it (`core.hooks{Path,}`).
 * @param word - An argv word.
 * @returns True when the word holds the key.
 */
const namesKey = (word: string): boolean =>
  HOOKS_PATH.test(word) || (/[{}*?[]/.test(word) && /hook/i.test(word))

/**
 * Splits a token stream into statements at control operators. Redirections
 * are dropped from the words. An output redirection to a file other than
 * `/dev/null`, or to a descriptor other than 1 or 2, marks the statement. A
 * number before the operator stays a word: the tokenizer gives `2>x` and
 * `2 >x` the same tokens, and in the second the number is an argument.
 * @param tokens - The parsed token stream.
 * @returns The statements, in order, or undefined when an operator such as a
 *   subshell or a process substitution can run words this model misses.
 */
function readStatements(tokens: ParseToken[]): Statement[] | undefined {
  let current: Statement = { words: [], writesFile: false, pipesOut: false }
  const statements = [current]
  let redirect: string | undefined
  for (const token of tokens) {
    // A glob is a word too, also as a redirection target.
    const isGlob =
      typeof token !== 'string' && 'op' in token && token.op === 'glob'
    const word =
      typeof token === 'string' ? token : isGlob ? token.pattern : undefined
    if (word !== undefined) {
      if (redirect === undefined) current.words.push(word)
      else {
        const toFd = redirect === '>&' && /^[12]$/.test(word)
        if (redirect.includes('>') && word !== '/dev/null' && !toFd) {
          current.writesFile = true
        }
        redirect = undefined
      }
    } else if (typeof token === 'string' || !('op' in token)) return undefined
    else if (CONTROL_OPERATORS.has(token.op)) {
      current.pipesOut = token.op === '|' || token.op === '|&'
      current = { words: [], writesFile: false, pipesOut: false }
      statements.push(current)
    } else if (REDIRECTS.has(token.op)) {
      redirect = token.op
    } else {
      return undefined
    }
  }
  return statements
}

/**
 * Drops commit message and PR body values from a git or gh statement, so
 * prose that names the key is not read as a setting. A command substitution
 * in a value is still checked, as its own nested statement. A `git config`
 * statement keeps every word: git reads a word after the key as its value.
 * @param words - The statement's argv words.
 * @returns The words without message values.
 */
function dropMessageValues(words: string[]): string[] {
  const program = words.find(word => !ENV_ASSIGNMENT.test(word))
  const keep = program === undefined || !isMessageProgram(program)
  if (keep || words.includes('config')) return words
  const kept: string[] = []
  let previous = ''
  for (const word of words) {
    const [option] = word.split('=')
    if (!MESSAGE_OPTIONS.has(previous) && !MESSAGE_OPTIONS.has(option))
      kept.push(word)
    previous = word
  }
  return kept
}

/**
 * Returns true when every statement that names the key reads it, or prints
 * or searches it, with output that stays text: not written to a file, and
 * piped only into more text programs. Output kept in a file or a pipe could
 * reach a later write that does not name the key, and a read such as
 * `--name-only --get-regexp` prints key names.
 * @param statements - The statements, in order.
 * @returns True when no statement can carry the key into a write.
 */
function keyStaysText(statements: Statement[]): boolean {
  let nextKeepsText = true
  for (const statement of [...statements].reverse()) {
    const kind = keyStatementKind(statement.words)
    if (kind === 'compound') return false
    const keepsText: boolean =
      !statement.writesFile && (!statement.pipesOut || nextKeepsText)
    if (statement.words.some(namesKey)) {
      if (kind === 'other' || !keepsText) return false
    }
    nextKeepsText = kind === 'text' && keepsText
  }
  return true
}

/**
 * Returns true when every statement that names core.hooksPath only reads it
 * (`git config --get`, `--list`, a bare key) or prints or searches it
 * (`echo`, `printf`, `cat`, `grep`, `rg`, `find`, `head`, `tail`, `wc`) with
 * output that stays text. A command substitution may not name the key.
 * Commit message and PR body values are left out. Input with a heredoc,
 * a comment, an alias or an unquoted newline (see `canMaskMessageValues`),
 * input the tokenizer cannot parse, and input where no statement names the
 * key all make this false.
 * @param input - The command text as written, with its quotes.
 * @returns True when no statement can set core.hooksPath.
 */
export function namesHooksPathAsTextOnly(input: string): boolean {
  if (!canMaskMessageValues(input)) return false
  let statements: Statement[] | undefined
  let nested: string[][]
  try {
    const tokens = tokenizeCommand(input)
    statements = readStatements(tokens)
    nested = extractNestedStatements(tokens)
  } catch {
    return false
  }
  if (statements === undefined) return false
  // Output of a command substitution is not traced, so the key may not be
  // named in one at all.
  if (nested.some(words => words.some(namesKey))) return false
  if (!statements.some(statement => statement.words.some(namesKey))) {
    return false
  }
  return keyStaysText(
    statements.map(statement => ({
      ...statement,
      words: dropMessageValues(statement.words),
    }))
  )
}
