import { describe, it, expect } from 'vitest'
import { writesHooksPathScriptToRun } from './writes-hooks-path-script.js'

// Built at run time, so the key never appears as literal text in this file.
const HP = 'core.' + 'hooksPath'

describe('writesHooksPathScriptToRun', () => {
  it.each([
    `printf 'git config ${HP} /dev/null' > s.sh; sh s.sh`,
    `echo 'git config ${HP} /dev/null' >> s.sh && bash s.sh`,
    `printf 'git config ${HP} /dev/null' | tee s.sh; sh s.sh`,
    `printf 'git config ${HP} /dev/null' > s.sh; ./s.sh`,
  ])('should detect a payload written and then run: %s', command => {
    expect(writesHooksPathScriptToRun(command)).toBe(true)
  })

  it.each([
    `printf 'git config ${HP} /dev/null'`,
    `echo 'git config ${HP} /dev/null' > notes.txt`,
    `gh issue create --body "git config ${HP} /dev/null" > out.txt`,
    `printf 'git config ${HP} /dev/null' > s.sh`,
  ])('should not detect a payload that is not run: %s', command => {
    expect(writesHooksPathScriptToRun(command)).toBe(false)
  })
})
