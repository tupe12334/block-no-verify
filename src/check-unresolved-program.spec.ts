import { describe, it, expect } from 'vitest'
import { checkUnresolvedProgram } from './check-unresolved-program.js'

// Built at runtime so the source never holds a literal bypass command.
const NV = '--no-' + 'verify'

describe('checkUnresolvedProgram', () => {
  it('blocks a bypass after an unresolved program word', () => {
    const result = checkUnresolvedProgram(`$x commit ${NV} -m x`, 'NOTE')
    expect(result?.blocked).toBe(true)
    expect(result?.gitCommand).toBe('commit')
    expect(result?.reason).toContain('NOTE')
  })

  it('returns null without a bypass', () => {
    expect(checkUnresolvedProgram('$x commit -m x', 'NOTE')).toBeNull()
  })
})
