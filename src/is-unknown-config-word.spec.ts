import { describe, it, expect } from 'vitest'
import { isUnknownConfigWord } from './is-unknown-config-word.js'

describe('isUnknownConfigWord', () => {
  it.each([
    'GIT_CONFIG_COUNT=1',
    'GIT_CONFIG_KEY_0=user.name',
    'GIT_CONFIG_VALUE_0=ssh://git@github.com/',
    'npm',
    'FOO=bar',
  ])('is false for %j', word => {
    expect(isUnknownConfigWord(word)).toBe(false)
  })

  it.each([
    'GIT_CONFIG_COUNT=$N',
    'GIT_CONFIG_KEY_0=',
    'GIT_CONFIG_KEY_0=`cat k`',
    'GIT_CONFIG_KEY_0=include.path',
    'GIT_CONFIG_KEY_0=IncludeIf.x.path',
    'GIT_CONFIG_PARAMETERS+=x',
    'GIT_CONFIG_PARAMETERS=x',
    'GIT_CONFIG_GLOBAL=/tmp/x',
    'GIT_CONFIG_SYSTEM=/tmp/x',
  ])('is true for %j', word => {
    expect(isUnknownConfigWord(word)).toBe(true)
  })
})
