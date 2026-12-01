import { describe, it, expect, vi, beforeEach } from 'vitest'
import { checkCommand } from './check-command.js'
import { hasHooksPathOverride } from './has-hooks-path-override.js'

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

// Built at run time, so the override never appears as literal text.
const HP = 'core.' + 'hooksPath'

/** Sets the fake git output for the next calls. */
function setGit(tracked: string, inside = 'true'): void {
  fakeGit.tracked = tracked
  fakeGit.inside = inside
  fakeGit.fails = false
}

describe('core.hooksPath set to a standard in-repo hook folder', () => {
  beforeEach(() => {
    setGit('.githooks/pre-push\n.husky/pre-commit\n.husky/_/pre-push\n')
  })

  it.each([
    `git config ${HP} .githooks`,
    `git config ${HP} .husky`,
    `git config ${HP} ./.githooks/`,
    `git config ${HP} .husky/_`,
    `git config --local ${HP} .githooks`,
    `git config ${HP} "./.githooks/"`,
    `git config ${HP} '.husky'`,
    `git -c ${HP}=.husky/_ commit -m x`,
    `git -c "${HP}=.githooks" push origin main`,
    `git -c ${HP}=./.husky/ status`,
  ])('allows %j', command => {
    expect(hasHooksPathOverride(command)).toBe(false)
    expect(checkCommand(command).blocked).toBe(false)
  })

  it('allows the real case inside ssh, without a local tracked check', () => {
    setGit('')
    const command = `ssh nixos 'git config ${HP} .githooks'`
    expect(hasHooksPathOverride(command)).toBe(false)
    expect(checkCommand(command).blocked).toBe(false)
  })

  it('allows a quoted key with an allowed folder when it is tracked', () => {
    expect(hasHooksPathOverride(`git config '${HP}' .githooks`)).toBe(false)
  })

  it('allows a setting when the cwd is not inside a git work tree', () => {
    setGit('', 'false')
    expect(hasHooksPathOverride(`git config ${HP} .githooks`)).toBe(false)
  })
})

describe('core.hooksPath with a redirect to another repo or directory', () => {
  beforeEach(() => {
    setGit('.githooks/pre-push\n')
  })

  it.each([
    `git -C /other -c ${HP}=.githooks commit -m x`,
    `cd /other && git config ${HP} .githooks`,
    `pushd /other >/dev/null; git config ${HP} .githooks`,
    `pushd /other && git config ${HP} .githooks; popd`,
    `GIT_DIR=/x git config ${HP} .githooks`,
    `git --git-dir=/other/.git config ${HP} .githooks`,
    `git --work-tree /other config ${HP} .githooks`,
    `GIT_WORK_TREE=/other git config ${HP} .githooks`,
  ])('blocks %j', command => {
    expect(hasHooksPathOverride(command)).toBe(true)
  })
})

describe('core.hooksPath blocked values and forms', () => {
  beforeEach(() => {
    setGit('.githooks/pre-push\n')
  })

  it.each([
    `git config ${HP} /dev/null`,
    `git config ${HP} ''`,
    `git config ${HP} /tmp/x`,
    `git config ${HP} ../x`,
    `git config ${HP} $HOOKS`,
    `git config ${HP} ~/hooks`,
    `git config ${HP} .githooks/../x`,
    `git -c ${HP}=/dev/null commit -m x`,
    `git -c ${HP}= push`,
    `git -c ${HP}=$HOOKS push`,
    `git config ${HP}=.githooks`,
  ])('blocks %j', command => {
    expect(hasHooksPathOverride(command)).toBe(true)
  })

  it('blocks a /dev/null value through checkCommand too', () => {
    expect(checkCommand(`git config ${HP} /dev/null`).blocked).toBe(true)
  })

  it.each([
    `git config 'core.hooksPath' /dev/null`,
    `git -c 'core.hooksPath'=/dev/null commit -m x`,
    `git -c ${HP}=.githooks commit -m "ssh "`,
    `git -c ${HP}=.githooks commit -m "ok"; ssh nixos 'git status'`,
  ])('blocks %j when the folder has no committed file', command => {
    setGit('')
    expect(hasHooksPathOverride(command)).toBe(true)
  })

  it.each([
    `git config --global ${HP} .githooks`,
    `git config --system ${HP} .githooks`,
    `git config --file .git/config ${HP} .githooks`,
    `git config -f .git/config ${HP} .githooks`,
    `git config --worktree ${HP} .githooks`,
  ])('blocks a scope flag: %j', command => {
    expect(hasHooksPathOverride(command)).toBe(true)
  })

  it.each([
    `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=${HP} GIT_CONFIG_VALUE_0=.githooks git commit -m x`,
    `GIT_CONFIG_PARAMETERS="'${HP}=.githooks'" git commit -m x`,
    `git --config-env=${HP}=HP_ENV status`,
  ])('blocks the env form even with an allowed folder: %j', command => {
    expect(hasHooksPathOverride(command)).toBe(true)
  })

  it('blocks when one setting is allowed and another is bad', () => {
    expect(
      hasHooksPathOverride(
        `git -c ${HP}=.githooks -c ${HP}=/dev/null commit -m x`
      )
    ).toBe(true)
  })

  it('blocks two config statements where one value is bad', () => {
    expect(
      hasHooksPathOverride(
        `git config ${HP} .githooks && git config ${HP} /tmp/x`
      )
    ).toBe(true)
  })
})

describe('untracked hook folder check (cwd inside a work tree)', () => {
  it('blocks an allowed folder with no tracked file', () => {
    setGit('')
    expect(hasHooksPathOverride(`git config ${HP} .githooks`)).toBe(true)
    expect(checkCommand(`git config ${HP} .githooks`).blocked).toBe(true)
  })

  it('blocks an untracked .husky folder set with -c', () => {
    setGit('')
    expect(hasHooksPathOverride(`git -c ${HP}=.husky commit -m x`)).toBe(true)
  })

  it('blocks when git fails (fail closed)', () => {
    setGit('')
    fakeGit.fails = true
    expect(hasHooksPathOverride(`git config ${HP} .githooks`)).toBe(true)
  })
})
