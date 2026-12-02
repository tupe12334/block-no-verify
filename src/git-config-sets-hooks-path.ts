import { extractNestedStatements } from './extract-nested-statements.js'
import { isDataStatement } from './is-data-statement.js'
import { splitStatements } from './split-statements.js'
import { tokenizeCommand } from './tokenize-command.js'

/** The core.hooksPath key, any case, with an optional `=value`. */
const HOOKS_PATH_KEY = /^core\.hookspath(?:=|$)/i

/** The git program word, with an optional `.exe` (Windows). */
const GIT_PROGRAM = /^git(?:\.exe)?$/i

/**
 * A variable program word, such as `$GIT` or `${GIT}`, which may expand to git.
 * The parser expands an unset one to an empty word, so an empty word counts too.
 * shortcut: an env var set to a non-git value is not judged, upgrade when the parser keeps unexpanded words.
 */
const VARIABLE_PROGRAM = /^\$\{?\w+\}?$/

/**
 * Returns true when one statement runs `git config` with a core.hooksPath key
 * that gets a value. The `git` word and the `config` word must be in the same
 * statement, and the key must come after `config`. The value is either after
 * `=` or the next word. A read (no value) is not a set.
 * @param words - The statement's argv words.
 * @returns True when the statement sets core.hooksPath through git config.
 */
function setsHooksPathInStatement(words: string[]): boolean {
  if (isDataStatement(words)) return false
  const gitIndex = words.findIndex(
    word =>
      GIT_PROGRAM.test(basename(word)) ||
      word === '' ||
      VARIABLE_PROGRAM.test(word)
  )
  if (gitIndex === -1) return false
  const configIndex = words.indexOf('config', gitIndex + 1)
  if (configIndex === -1) return false
  const tail = words.slice(configIndex + 1)
  const key = tail.find(word => HOOKS_PATH_KEY.test(word))
  if (key === undefined) return false
  return key.includes('=') || tail.indexOf(key) + 1 < tail.length
}

/**
 * Returns the last path part of a program word, so `/usr/bin/git` gives `git`.
 * @param word - A program word.
 * @returns The part after the last `/`.
 */
function basename(word: string): string {
  return word.slice(word.lastIndexOf('/') + 1)
}

/**
 * Returns true when a command sets core.hooksPath with `git config`. The check
 * works on parsed words, so the key and the `config` word must be arguments of
 * a real git invocation. Text that only mentions them, such as a `gh` issue
 * body, an `echo`, or a `curl` payload, does not count.
 * @param input - The command text to scan.
 * @returns True when a git config statement sets core.hooksPath.
 */
export function setsHooksPathWithConfig(input: string): boolean {
  const tokens = tokenizeCommand(input)
  return [...splitStatements(tokens), ...extractNestedStatements(tokens)].some(
    setsHooksPathInStatement
  )
}
