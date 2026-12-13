import { describe, it, expect, vi, beforeEach } from 'vitest'
import { isHookFolderTracked } from './hook-folder-tracked.js'

// Fake git: `rev-parse` prints `inside`, any other call prints `tracked`.
const fakeGit = vi.hoisted(() => ({
  tracked: '',
  inside: 'true',
  fails: false,
  calls: new Array<string[]>(),
  opts: new Array<{ cwd?: string } | undefined>(),
}))

vi.mock('node:child_process', () => ({
  execFileSync: (
    _file: string,
    args: string[],
    opts?: { cwd?: string }
  ): string => {
    fakeGit.calls.push(args)
    fakeGit.opts.push(opts)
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

  it('reads HEAD, so a staged-only file does not count', () => {
    isHookFolderTracked('.githooks')
    expect(fakeGit.calls.at(-1)).toEqual([
      'ls-tree',
      '-r',
      '--name-only',
      '--full-tree',
      'HEAD',
    ])
  })

  it('fails when only a sibling folder has a file', () => {
    fakeGit.tracked = '.githooks-old/pre-push\n'
    expect(isHookFolderTracked('.githooks')).toBe(false)
  })

  it('passes outside a git work tree, where nothing can be checked', () => {
    fakeGit.inside = 'false'
    expect(isHookFolderTracked('.githooks')).toBe(true)
  })

  it('fails in a given directory that is not a work tree', () => {
    fakeGit.inside = 'false'
    expect(isHookFolderTracked('.githooks', '/repo/.git')).toBe(false)
  })

  it('fails when git fails', () => {
    fakeGit.fails = true
    expect(isHookFolderTracked('.githooks')).toBe(false)
  })

  it('runs both git calls in the given directory', () => {
    fakeGit.calls = []
    fakeGit.opts = []
    isHookFolderTracked('.githooks', '/some/dir')
    expect(fakeGit.calls).toHaveLength(2)
    expect(fakeGit.opts.map(opt => opt?.cwd)).toEqual([
      '/some/dir',
      '/some/dir',
    ])
  })
})
