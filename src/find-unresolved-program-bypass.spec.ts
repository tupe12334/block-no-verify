import { describe, it, expect } from 'vitest'
import { findUnresolvedProgramBypass } from './find-unresolved-program-bypass.js'

// Built at runtime so the source never holds a literal bypass command.
const NV = '--no-' + 'verify'
const dollar = '$'

describe('findUnresolvedProgramBypass', () => {
  it.each([
    [`x=gitXX; ${dollar}{x%XX} commit ${NV} -m x`, 'commit'],
    [`x=gitXX; ${dollar}{x%%XX} commit ${NV} -m x`, 'commit'],
    [`${dollar}x commit ${NV} -m x`, 'commit'],
    [`${dollar}{x} commit ${NV} -m x`, 'commit'],
    [`"${dollar}x" push ${NV}`, 'push'],
    [`${dollar}x commit -n -m x`, 'commit'],
    [`FOO=1 ${dollar}x commit ${NV}`, 'commit'],
    [`${dollar}(echo git) commit ${NV} -m x`, 'commit'],
    [`\`echo git\` commit ${NV} -m x`, 'commit'],
    [`ls && ${dollar}x push ${NV}`, 'push'],
  ])('flags %s', (input, command) => {
    expect(findUnresolvedProgramBypass(input)).toBe(command)
  })

  it.each([
    `${dollar}x commit -m x`,
    `${dollar}x status`,
    `${dollar}EDITOR file.txt`,
    `${dollar}x commit -m "${NV}"`,
    `echo ${dollar}x commit ${NV}`,
    // A variable set in the command resolves to a program that is not git.
    `x=foo; ${dollar}x commit ${NV}`,
  ])('allows %s', input => {
    expect(findUnresolvedProgramBypass(input)).toBeNull()
  })
})
