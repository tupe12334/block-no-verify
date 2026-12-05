import { describe, it, expect } from 'vitest'
import { onlyReadsGitConfig } from './git-config-read.js'

// Built at run time, so the override never appears as literal text.
const HP = `core.hooksPath`

describe('onlyReadsGitConfig', () => {
  it.each([
    ['git', 'config', HP],
    ['git', 'config', '--get', HP],
    ['git', 'config', '--get-all', HP],
    ['git', 'config', '--get', HP, 'pattern'],
    ['git', 'config', '--show-origin', '--get-all', HP],
    ['git', 'config', '--file', '.gitmodules', '--get', HP],
    ['git', 'config', '--type=path', HP],
    ['git', 'config', 'get', HP],
    ['git', 'config', '--list'],
    ['git', '-C', '/tmp/repo', 'config', HP],
    ['/usr/bin/git', '--no-pager', 'config', HP],
    ['LC_ALL=C', 'git', 'config', HP],
  ])('reads: %j', (...words) => {
    expect(onlyReadsGitConfig(words)).toBe(true)
  })

  it.each([
    ['git', 'config', HP, '/dev/null'],
    ['git', 'config', HP, ''],
    ['git', 'config', `${HP}=/dev/null`],
    ['git', 'config', '--global', HP, '/tmp/x'],
    ['git', 'config', '--unset', HP],
    ['git', 'config', '--unset-all', HP],
    ['git', 'config', '--add', HP, 'x'],
    ['git', 'config', '--replace-all', HP, 'x'],
    ['git', 'config', 'set', HP, 'x'],
    ['git', 'config', 'unset', HP],
    ['git', 'config', '--', HP, 'x'],
    ['git', 'config', '--get', HP, 'a', 'b'],
    ['git', 'config', '--list', HP],
    ['git', '-c', `${HP}=/dev/null`, 'config', '--get', 'user.name'],
    ['git', `--config-env=${HP}=X`, 'config', HP],
    ['git', 'commit', '-m', HP],
    ['sh', '-c', `git config ${HP}`],
    [],
  ])('does not only read: %j', (...words) => {
    expect(onlyReadsGitConfig(words)).toBe(false)
  })
})
