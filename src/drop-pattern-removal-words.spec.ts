import { describe, it, expect } from 'vitest'
import { checkCommand } from './check-command.js'
import { dropPatternRemovalWords } from './drop-pattern-removal-words.js'

// Built at runtime so the source never holds a literal bypass command.
const NV = '--no-' + 'verify'
const param = (name: string, op: string, word: string): string =>
  '$' + `{${name}${op}${word}}`

// bash uses a pattern-removal word only as a pattern: it is never printed or
// run. `shell-quote` threw "Bad substitution" on words with a space, an
// operator or quotes, so these valid commands failed closed.
const allowed = [
  `echo ${param('r', '%', ' *')}`,
  `for r in a b; do echo ${param('r', '%', ';*')}; done`,
  `echo ${param('r', '%', '|*')}`,
  `echo "${param('r', '%', '"x y"')}"`,
  `echo ${param('1', '##', ' *')}`,
  `echo ${param('r', '%%', "' '*")}`,
  `git status && echo ${param('r', '#', ' *')}`,
]

describe('pattern-removal expansions', () => {
  it.each(allowed)('allows %s', command => {
    expect(checkCommand(command).blocked).toBe(false)
  })

  it('still blocks a bypass after the expansion', () => {
    const command = `echo ${param('r', '%', ' *')}; git commit ${NV} -m x`
    expect(checkCommand(command).blocked).toBe(true)
  })

  it('keeps a word with a command substitution', () => {
    const word = `"$(git commit ${NV} -m x)"`
    const text = `echo ${param('r', '%', word)}`
    expect(dropPatternRemovalWords(text)).toBe(text)
    expect(checkCommand(text).blocked).toBe(true)
  })

  it('drops only the pattern word', () => {
    expect(dropPatternRemovalWords(`a ${param('r', '%%', ' *')} b`)).toBe(
      'a $' + '{r} b'
    )
  })
})
