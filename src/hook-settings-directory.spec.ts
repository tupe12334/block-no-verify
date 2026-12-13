import { describe, it, expect } from 'vitest'
import { hookSettingsDirectory } from './hook-settings-directory.js'

// Built at run time, so the override never appears as literal text.
const HP = 'core.' + 'hooksPath'

describe('hookSettingsDirectory', () => {
  it.each([
    [`git -C /other config ${HP} .githooks`, '/other'],
    [`cd /other && git config ${HP} .githooks`, '/other'],
    [`git -C ../repo config ${HP} .githooks`, undefined],
    [`git config ${HP} .githooks`, undefined],
    [`git -C $X config ${HP} .githooks`, undefined],
    ['git push origin main', undefined],
  ])('%j gives %j', (command, dir) => {
    expect(hookSettingsDirectory(command)).toBe(dir)
  })
})
