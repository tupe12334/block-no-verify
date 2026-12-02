import { describe, it, expect } from 'vitest'
import { setsHooksPathWithConfig } from './git-config-sets-hooks-path.js'

// Built at run time, so the key never appears as literal text in this file.
const HP = 'core.' + 'hooksPath'

describe('setsHooksPathWithConfig', () => {
  it.each([
    `git config ${HP} /dev/null`,
    `git config ${HP} ''`,
    `git config --local ${HP} $HOOKS`,
    `git config ${HP}=/tmp/x`,
    `git -C repo config ${HP} x`,
    `ls && git config ${HP} x`,
  ])('should detect a value set with git config: %s', command => {
    expect(setsHooksPathWithConfig(command)).toBe(true)
  })

  it.each([
    `git config ${HP}`,
    `git config --get ${HP}`,
    `git config --unset ${HP}`,
    `gh issue create --body "git config ${HP} x"`,
    `echo "${HP} config"`,
    `curl -d '{"state":"git config ${HP} x"}' https://example.com`,
  ])('should not detect: %s', command => {
    expect(setsHooksPathWithConfig(command)).toBe(false)
  })
})
