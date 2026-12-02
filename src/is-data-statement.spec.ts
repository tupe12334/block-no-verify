import { describe, it, expect } from 'vitest'
import { isDataStatement } from './is-data-statement.js'

describe('isDataStatement', () => {
  it.each([
    ['echo', 'x'],
    ['printf', '%s', 'x'],
    ['FOO=1', 'grep', 'x'],
  ])('should treat %s as data', (...words) => {
    expect(isDataStatement(words)).toBe(true)
  })

  it('should not treat git as data', () => {
    expect(isDataStatement(['git', 'config', 'x'])).toBe(false)
  })
})
