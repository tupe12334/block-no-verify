import { hookSettingsTarget } from './hook-settings-target.js'

/** Standard hook folders a repo commits and points core.hooksPath at. */
const REPO_HOOK_FOLDERS = new Set(['.githooks', '.husky', '.husky/_'])

/** Scope flags that write the setting outside the plain repo config. */
const OTHER_SCOPE =
  /(?:^|\s)(?:--global|--system|--worktree|--file|-f)(?=[\s=]|$)/

/**
 * Words that point git at another repo (`--git-dir`, `--work-tree`, `GIT_DIR=`,
 * `GIT_WORK_TREE=`) or change the shell directory (`pushd`, `popd`). These
 * words still make the hook unable to tell the repo. Plain `git -C <dir>` and
 * leading `cd <dir> &&` are handled by settingsTarget.
 */
const REPO_REDIRECT =
  /--git-dir|--work-tree|GIT_DIR=|GIT_WORK_TREE=|(?:^|[\s;&|(])(?:pushd|popd)\s/

/** `-c core.hooksPath=<value>`, with optional quotes around the value. */
const DASH_C =
  /(?:^|[\s'"(;&|])-c\s+(["']?)core\.hookspath=(["']?)(?<value>[^\s"';&|()`]*)\2\1/gi

/** `git config [--local] core.hooksPath <value>`, with optional quotes. */
const CONFIG =
  /\bconfig\s(?:--local\s)?(["']?)core\.hookspath\1\s(["']?)(?<value>[^\s"';&|()`]*)\2(?=[\s"';&|()]|$)/gi

/**
 * Returns the canonical in-repo hook folder for a core.hooksPath value. One
 * leading `./` and one trailing `/` are dropped first. Any other value, such
 * as `/dev/null`, `../x`, `$HOOKS`, `~/x` or an empty string, returns
 * undefined.
 * @param value - The unquoted core.hooksPath value.
 * @returns The folder name, or undefined when the value is not allowed.
 */
function toRepoHookFolder(value: string): string | undefined {
  const withoutDot = value.startsWith('./') ? value.slice(2) : value
  const folder = withoutDot.endsWith('/') ? withoutDot.slice(0, -1) : withoutDot
  return REPO_HOOK_FOLDERS.has(folder) ? folder : undefined
}

/**
 * Returns the in-repo hook folders that a command sets core.hooksPath to, but
 * only when every core.hooksPath setting in the command has an allowed plain
 * form and an allowed value. One bad setting makes the whole result undefined.
 * Scope flags (`--global`, `--system`, `--file`, `-f`, `--worktree`) make the
 * result undefined too. So do words that redirect git to another repo
 * (`--git-dir`, `--work-tree`, `GIT_DIR=`, `GIT_WORK_TREE=`, `pushd`, `popd`).
 * `-C` and `cd` are allowed only in the two literal forms that
 * hookSettingsTarget accepts, and a redirected command may carry only one
 * setting. The env forms (GIT_CONFIG_*) are not handled here, so the caller
 * still blocks them.
 * @param input - The command string to scan.
 * @returns The canonical folder names, or undefined when any setting is not allowed.
 */
export function allowedHookFolderSettings(input: string): string[] | undefined {
  if (OTHER_SCOPE.test(input) || REPO_REDIRECT.test(input)) return undefined
  const target = hookSettingsTarget(input)
  if (target === 'unsafe') return undefined
  const settingCount = [...input.matchAll(/core\.hookspath/gi)].length
  const folders: string[] = []
  for (const match of [...input.matchAll(DASH_C), ...input.matchAll(CONFIG)]) {
    const value = match.groups?.value
    const folder = value === undefined ? undefined : toRepoHookFolder(value)
    if (folder === undefined) return undefined
    folders.push(folder)
  }
  const redirected = target.dir !== undefined && folders.length !== 1
  return folders.length > 0 && folders.length === settingCount && !redirected
    ? folders
    : undefined
}
