import { describe, it, expect } from 'vitest'
import { isPlainCommandList } from './is-plain-command-list.js'

describe('isPlainCommandList', () => {
  it.each([
    ["git add -A && git commit -F - <<'EOF'\nEOF", true],
    ['a || b; c &', true],
    ['a | bash', false],
    ['a > f', false],
    ['a "b"', false],
    ['a # b', false],
    ['{ a; }', false],
    ['a $(b)', false],
  ])('%s', (text, expected) => {
    expect(isPlainCommandList(text)).toBe(expected)
  })
})
