import { describe, it, expect } from 'vitest'
import { checkCommand } from './check-command.js'
import { dropPatternRemovalWords } from './drop-pattern-removal-words.js'

// Built at runtime so the source never holds a literal bypass command.
const NV = '--no-' + 'verify'
const COMMIT = `git commit ${NV} -m x`
const param = (name: string, op: string, word: string): string =>
  '$' + `{${name}${op}${word}}`

/**
 * True when the command is blocked, or when it cannot be parsed: run-hook
 * turns a parse error into a block ("could not parse").
 * @param command - The command to check.
 * @returns Whether the hook blocks the command.
 */
function blocksOrFailsClosed(command: string): boolean {
  try {
    return checkCommand(command).blocked
  } catch {
    return true
  }
}

// bash uses a pattern-removal word only as a pattern: it is never printed or
// run. `shell-quote` threw "Bad substitution" on words with a space, an
// operator or quotes, so these valid commands failed closed.
const allowed = [
  `echo ${param('r', '%', ' *')}`,
  `for r in a b; do echo ${param('r', '%', ';*')}; done`,
  `echo ${param('r', '%', '|*')}`,
  `echo "${param('r', '%', '"x y"')}"`,
  `echo ${param('1', '##', ' *')}`,
  `git status && echo ${param('r', '#', ' *')}`,
]

// A `${` that bash reads as literal text must never have its "word" dropped:
// the word would swallow the real command after it.
const bypasses = [
  `echo '${param('r', '%', `'; ${COMMIT}; echo '`)}'`,
  `echo \\${param('r', '%', ` x; ${COMMIT}; echo `)}`,
  `echo "$(echo '${param('r', '%', `'; ${COMMIT}; echo '`)}')"`,
  `# it's\necho '${param('r', '%', `'; ${COMMIT}; echo '`)}'`,
  `echo ${param('r', '%', ' *')}; ${COMMIT}`,
  // `$'\''` makes the quote tracking here and bash disagree, so `\'` in the
  // word would close bash's single-quoted span.
  `echo $'\\'' '${param('r', '%', `\\'; ${COMMIT}; echo \\'`)}' '`,
]

describe('pattern-removal expansions', () => {
  it.each(allowed)('allows %s', command => {
    expect(checkCommand(command).blocked).toBe(false)
  })

  it.each(bypasses)('still blocks %s', command => {
    expect(blocksOrFailsClosed(command)).toBe(true)
  })

  it('keeps a word with a command substitution', () => {
    const text = `echo ${param('r', '%', `"$(${COMMIT})"`)}`
    expect(dropPatternRemovalWords(text)).toBe(text)
    expect(checkCommand(text).blocked).toBe(true)
  })

  it('keeps a single-quoted or escaped expansion', () => {
    const quoted = `echo '${param('r', '%', ' *')}'`
    const escaped = `echo \\${param('r', '%', ' *')}`
    expect(dropPatternRemovalWords(quoted)).toBe(quoted)
    expect(dropPatternRemovalWords(escaped)).toBe(escaped)
    const escapedQuote = `echo ${param('r', '%', "\\' *")}`
    expect(dropPatternRemovalWords(escapedQuote)).toBe(escapedQuote)
  })

  it('drops only the pattern word', () => {
    expect(dropPatternRemovalWords(`a ${param('r', '%%', ' *')} b`)).toBe(
      'a $' + '{r} b'
    )
  })

  // A word shell-quote parses on its own is kept, so it stays a `$` word and
  // an assignment in the same command cannot resolve it away.
  it('keeps a plain pattern word', () => {
    expect(dropPatternRemovalWords(`a ${param('x', '%', 'XX')} b`)).toBe(
      `a ${param('x', '%', 'XX')} b`
    )
    expect(dropPatternRemovalWords(`a ${param('x', '%%', 'XX')} b`)).toBe(
      `a ${param('x', '%%', 'XX')} b`
    )
  })
})
