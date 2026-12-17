import { describe, it, expect } from 'vitest'
import { checkCommand } from './check-command.js'

// Built at runtime so the source never holds a literal bypass command.
const NV = '--no-' + 'verify'

describe('checkCommand words before git (#86)', () => {
  it.each([
    'if ($x -ne $null) { git commit -m "msg" }',
    'if ($x -ne 0) { echo hi } else { git commit -m "msg" }',
    'if ($code -ne 0) { exit 1 }\ngit commit -m "msg"',
    'nice -n 5 git commit -m "msg"',
  ])('allows %s', command => {
    expect(checkCommand(command).blocked).toBe(false)
  })

  it.each([
    'if ($x -ne $null) { git commit -n -m "msg" }',
    `if ($x -ne 0) { git commit ${NV} -m "msg" }`,
    'if ($x -ne 0) { exit 1 }\ngit commit -nm "msg"',
    `nice -n 5 git push ${NV}`,
  ])('blocks %s', command => {
    expect(checkCommand(command).blocked).toBe(true)
  })
})
