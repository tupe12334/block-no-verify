import { allowedHookFolderSettings } from './allowed-hook-folder-settings.js'
import { setsHooksPathWithConfig } from './git-config-sets-hooks-path.js'
import { hasEnvOverrideThatRuns } from './hooks-path-env-scope.js'
import { isHookFolderTracked } from './hook-folder-tracked.js'
import { writesHooksPathScriptToRun } from './writes-hooks-path-script.js'

/**
 * Returns true when every core.hooksPath setting in the command only enables a
 * standard in-repo hook folder (`.githooks`, `.husky`, `.husky/_`). Enabling
 * the repo's own committed hooks is not a bypass, so these are allowed. The
 * folder must hold a committed file, checked from the hook's working
 * directory. A setting inside an `ssh ` statement runs in the remote shell, so
 * that check is skipped for it. Each statement is judged on its own, so an
 * `ssh` word elsewhere in the command does not skip the check.
 * @param input - The command string to scan.
 * @returns True when the core.hooksPath settings are all allowed.
 */
function onlyEnablesRepoHooks(input: string): boolean {
  const folders = allowedHookFolderSettings(input)
  if (folders === undefined) return false
  const runsLocally = input
    .split(/[;&|()\n]/)
    .some(part => /core\.hookspath/i.test(part) && !/^\s*ssh\s/.test(part))
  return !runsLocally || folders.every(isHookFolderTracked)
}

/**
 * Checks if the input contains a core.hooksPath override which is used to
 * bypass git hooks by redirecting the hooks directory. Only an override that
 * points at a standard in-repo hook folder is allowed, because it enables the
 * repo's own committed hooks. Any other value, such as `/dev/null`, a path
 * outside the repo, or an empty value, is blocked. Git config section and key
 * names are case-insensitive, so every match is too: `core.hookspath` and
 * `CORE.HOOKSPATH` redirect hooks the same way (#91). The env forms
 * (GIT_CONFIG_*) and `--global`, `--system`, `--file` and `--worktree` are
 * always blocked.
 * @param input - The command string to scan.
 * @returns True when a core.hooksPath override is detected.
 * @throws {InputTooLongError} When the input is too large to check in
 *   bounded time: a variable expansion grows past `MAX_INPUT_LENGTH`, or one
 *   statement has very many `git` words. `checkCommand` blocks such input.
 */
export function hasHooksPathOverride(input: string): boolean {
  // Match: GIT_CONFIG_COUNT=N ... GIT_CONFIG_KEY_i=core.hooksPath
  // Git reads config from numbered env var sets: COUNT, KEY_0..N-1, VALUE_0..N-1.
  if (
    /GIT_CONFIG_COUNT=\d/.test(input) &&
    /GIT_CONFIG_KEY_\d+=core\.hookspath/i.test(input)
  ) {
    return true
  }

  // Match: GIT_CONFIG_PARAMETERS containing core.hooksPath
  // Git also reads config from this space-separated list of 'key=value' pairs.
  if (
    input.includes('GIT_CONFIG_PARAMETERS=') &&
    /core\.hookspath/i.test(input)
  ) {
    return true
  }

  // Match: -c core.hooksPath=<value> with optional quotes around the value
  // Handles: -c core.hooksPath=/dev/null, -c "core.hooksPath=", -c 'core.hooksPath=/tmp'
  // Words between `-c` and the key are allowed: a redirection there
  // (`git -c > f core.hooksPath=…`) does not stop git reading the key.
  // Match: git config [--local] core.hooksPath <value>
  // This persistently rewrites the repo hooks path rather than overriding it
  // for a single invocation, so it is blocked even when a value is set with a
  // space instead of `=`. A bare read (no value, e.g. `git config
  // core.hooksPath` or `--get`/`--unset`) is intentionally not matched since it
  // does not redirect hooks. `--global`, `--system` and `--file` are blocked.
  const setsHooksPath =
    /-c\s[^;&|()]*?["']?core\.hookspath["']?\s*=/i.test(input) ||
    /--config-env[= ]core\.hookspath/i.test(input) ||
    setsHooksPathWithConfig(input) ||
    writesHooksPathScriptToRun(input)
  if (setsHooksPath && !onlyEnablesRepoHooks(input)) {
    return true
  }

  // Hardening only: the scoped check adds blocks and never allows.
  return hasEnvOverrideThatRuns(input)
}
