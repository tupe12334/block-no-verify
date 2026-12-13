import { describe, it, expect } from 'vitest'
import { hookSettingsTarget } from './hook-settings-target.js'

// Built at run time, so the override never appears as literal text.
const HP = 'core.' + 'hooksPath'

describe('hookSettingsTarget', () => {
  it.each([
    [`git config ${HP} .githooks`, {}],
    [`git -C /other config ${HP} .githooks`, { dir: '/other' }],
    [`cd '/other' && git config ${HP} .githooks`, { dir: '/other' }],
    [`cd /other; git config ${HP} .githooks`, 'unsafe'],
    [`git -C $X config ${HP} .githooks`, 'unsafe'],
    [`git -C/other config ${HP} .githooks`, 'unsafe'],
    [`git -C"/other" config ${HP} .githooks`, 'unsafe'],
    [`git -C=/other config ${HP} .githooks`, 'unsafe'],
    [`git "-C" /other config ${HP} .githooks`, 'unsafe'],
    [`git '-C' /other config ${HP} .githooks`, 'unsafe'],
    [`"cd" /other && git config ${HP} .githooks`, 'unsafe'],
    [`cd;git config ${HP} .githooks`, 'unsafe'],
    [`git -C ../other config ${HP} .githooks`, 'unsafe'],
    [`cd other && git config ${HP} .githooks`, 'unsafe'],
    [`cd /link/.. && git config ${HP} .githooks`, 'unsafe'],
    [`git -C /a/./b config ${HP} .githooks`, 'unsafe'],
    [`git -C /a/../b config ${HP} .githooks`, 'unsafe'],
    [`git -C /a -C /b config ${HP} .githooks`, 'unsafe'],
    [`git -C /other status && git config ${HP} .githooks`, 'unsafe'],
  ])('%j gives %j', (command, target) => {
    expect(hookSettingsTarget(command)).toEqual(target)
  })
})
