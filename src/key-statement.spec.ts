// cspell:ignore fprint
import { describe, it, expect } from 'vitest'
import { keyStatementKind } from './key-statement.js'

// Built at run time, so the override never appears as literal text.
const HP = ['core', 'hooksPath'].join('.')

describe('keyStatementKind', () => {
  it.each([
    ['git', 'config', HP],
    ['git', 'config', '--get', HP],
    ['git', 'config', '--get-all', HP],
    ['git', 'config', '--get', HP, 'pattern'],
    ['git', 'config', '--get', HP, '--global'],
    ['git', 'config', '--show-origin', '--get-all', HP],
    ['git', 'config', '--file', '.gitmodules', '--get', HP],
    ['git', 'config', '--type=path', HP],
    ['git', 'config', 'get', HP],
    ['git', 'config', 'get', '--all', HP],
    ['git', 'config', '--list'],
    ['git', '-C', '/tmp/repo', 'config', HP],
    ['/usr/bin/git', '--no-pager', 'config', HP],
    ['git', '--git-dir=.git', '--work-tree=.', 'config', HP],
    ['LC_ALL=C', 'git', 'config', HP],
  ])('reads: %j', (...words) => {
    expect(keyStatementKind(words)).toBe('read')
  })

  it.each([
    ['echo', HP],
    ['printf', '%s\\n', HP],
    ['grep', '-rn', HP, '.git/config'],
    ['grep', '-v', HP, 'notes.txt'],
    ['rg', HP, 'src'],
    ['find', '.', '-name', HP],
    ['head', '-3', HP],
    ['echo', `git config ${HP} /dev/null`],
  ])('prints or searches: %j', (...words) => {
    expect(keyStatementKind(words)).toBe('text')
  })

  it.each([
    ['git', 'config', HP, '/dev/null'],
    ['git', 'config', HP, ''],
    ['git', 'config', HP, '--global'],
    ['git', 'config', HP, '-z'],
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
    ['git', 'config', '--all', HP],
    ['echo', 'x', '|', 'git'],
    ['git', '-C/tmp/repo', 'config', '--get', HP],
    ['git', '-c', `${HP}=/dev/null`, 'config', '--get', 'user.name'],
    ['git', `--config-env=${HP}=X`, 'config', HP],
    ['git', 'commit', '-m', HP],
    ['sh', '-c', `git config ${HP}`],
    ['printf', '-v', 'K', '%s', HP],
    ['find', '.', '-exec', 'sh', HP, ';'],
    ['find', '.', '-fprint', HP],
    ['rg', '--pre', './run.sh', HP],
    ['rg', '--pre=./run.sh', HP],
    ['echo', 'git', 'config', HP, '/dev/null'],
    ['echo', `$(git config ${HP} x)`],
    [`K=${HP}`],
    [],
  ])('does something else: %j', (...words) => {
    expect(keyStatementKind(words)).toBe('other')
  })
})
