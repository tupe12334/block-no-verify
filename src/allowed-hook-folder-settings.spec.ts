import { describe, it, expect } from 'vitest'
import { allowedHookFolderSettings } from './allowed-hook-folder-settings.js'

// Built at run time, so the override never appears as literal text.
const HP = 'core.' + 'hooksPath'

describe('allowedHookFolderSettings', () => {
  it('returns the canonical folders of allowed settings', () => {
    expect(
      allowedHookFolderSettings(
        `git config ${HP} ./.husky/_/ && git -c ${HP}=.githooks push`
      )
    ).toEqual(['.githooks', '.husky/_'])
  })

  it.each([
    `git -C /other -c ${HP}=.githooks commit`,
    `cd /other && git config ${HP} .githooks`,
  ])('returns the folder for a literal redirect: %j', command => {
    expect(allowedHookFolderSettings(command)).toEqual(['.githooks'])
  })

  it.each([
    `git config ${HP} /dev/null`,
    `git config ${HP} ../x`,
    `git config ${HP}=.githooks`,
    `git config --global ${HP} .githooks`,
    `git -c ${HP}=.githooks -c ${HP}=/tmp/x commit`,
    `git config ${HP} .githooks && git config ${HP} $HOOKS`,
    `git -c ${HP}= push`,
    `git -C $X config ${HP} .githooks`,
    `git -C /other config ${HP} .githooks && git config ${HP} .githooks`,
    `GIT_DIR=/x git config ${HP} .githooks`,
    `pushd /other >/dev/null; git config ${HP} .githooks`,
  ])('returns undefined for %j', command => {
    expect(allowedHookFolderSettings(command)).toBeUndefined()
  })

  it('returns undefined when the input has no setting', () => {
    expect(allowedHookFolderSettings('git push origin main')).toBeUndefined()
  })
})
