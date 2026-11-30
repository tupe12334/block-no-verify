import { describe, it, expect, vi, beforeEach } from 'vitest'
import { isHookFolderTracked } from './hook-folder-tracked.js'

// Fake git: `rev-parse` prints `inside`, `ls-files` prints `tracked`.
const fakeGit = vi.hoisted(() => ({
  tracked: '',
  inside: 'true',
  fails: false,
}))

vi.mock('node:child_process', () => ({
  execFileSync: (_file: string, args: string[]): string => {
    if (fakeGit.fails) throw new Error()
    return args[0] === 'rev-parse' ? `${fakeGit.inside}\n` : fakeGit.tracked
  },
}))

describe('isHookFolderTracked', () => {
  beforeEach(() => {
    fakeGit.tracked = ''
    fakeGit.inside = 'true'
    fakeGit.fails = false
  })

  it('passes when the folder has a tracked file', () => {
    fakeGit.tracked = '.githooks/pre-push\n'
    expect(isHookFolderTracked('.githooks')).toBe(true)
  })

  it('fails when the folder has no tracked file', () => {
    expect(isHookFolderTracked('.githooks')).toBe(false)
  })

  it('passes outside a git work tree, where nothing can be checked', () => {
    fakeGit.inside = 'false'
    expect(isHookFolderTracked('.githooks')).toBe(true)
  })

  it('fails when git fails', () => {
    fakeGit.fails = true
    expect(isHookFolderTracked('.githooks')).toBe(false)
  })
})
