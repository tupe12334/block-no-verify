import { allowedHookFolderSettings } from './allowed-hook-folder-settings.js'
import { canMaskMessageValues } from './can-mask-message-values.js'
import { hasEnvOverrideThatRuns } from './hooks-path-env-scope.js'
import { hookSettingsDirectory } from './hook-settings-directory.js'
import { isHookFolderTracked } from './hook-folder-tracked.js'
import { namesHooksPathAsTextOnly } from './hooks-path-text-only.js'

/**
 * Returns true when every core.hooksPath setting in the command only enables a
 * standard in-repo hook folder (`.githooks`, `.husky`, `.husky/_`). Enabling
 * the repo's own committed hooks is not a bypass, so these are allowed. The
 * folder must hold a committed file, checked from the hook's working
 * directory. A setting inside an `ssh ` statement runs in the remote shell, so
 * that check is skipped for it. Each statement is judged on its own, so an
 * `ssh` word elsewhere in the command does not skip the check. A
 * `git -C <dir>` or leading `cd <dir> &&` makes the tracked check run in that
 * directory.
 * @param input - The command string to scan.
 * @returns True when the core.hooksPath settings are all allowed.
 */
function onlyEnablesRepoHooks(input: string): boolean {
  const folders = allowedHookFolderSettings(input)
  if (folders === undefined) return false
  const runsLocally = input
    .split(/[;&|()\n]/)
    .some(part => /core\.hookspath/i.test(part) && !/^\s*ssh\s/.test(part))
  const dir = hookSettingsDirectory(input)
  return (
    !runsLocally || folders.every(folder => isHookFolderTracked(folder, dir))
  )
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
 * @param input - The command string to scan, with message values masked.
 * @param rawInput - The command as written, with its quotes, for the
 *   tokenized read check. When absent, `input` is used.
 * @returns True when a core.hooksPath override is detected.
 * @throws {InputTooLongError} When the input is too large to check in
 *   bounded time: a variable expansion grows past `MAX_INPUT_LENGTH`, or one
 *   statement has very many `git` words. `checkCommand` blocks such input.
 */
export function hasHooksPathOverride(
  input: string,
  rawInput?: string
): boolean {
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
  // Match: git config ... core.hooksPath, which may persistently rewrite the
  // repo hooks path (a value, `--unset`, `--add`, `set`, `unset`, ...).
  // `--global`, `--system` and `--file` writes are blocked.
  const raw = rawInput === undefined ? input : rawInput
  const setsWithDashC = /-c\s[^;&|()]*?["']?core\.hookspath["']?\s*=/i.test(
    input
  )
  const namesKeyWithConfig =
    /\bconfig\b/.test(input) && /core\.hookspath/i.test(input)
  // A one-line command without heredocs, comments or aliases splits into the
  // shell's statements, so the tokenized check may allow it when every
  // statement that names the key only reads, prints or searches it. Any other
  // command keeps the text scan: a key with a value, or an unset.
  const setsHooksPath = canMaskMessageValues(raw)
    ? (setsWithDashC || namesKeyWithConfig) && !namesHooksPathAsTextOnly(raw)
    : setsWithDashC ||
      (namesKeyWithConfig &&
        (/core\.hookspath["']?\s*[= ]\s*\S/i.test(input) ||
          /(?:--unset(?:-all)?|\bunset)\s+["']?core\.hookspath/i.test(input)))
  if (setsHooksPath && !onlyEnablesRepoHooks(input)) {
    return true
  }

  // Hardening only: the scoped check adds blocks and never allows.
  return hasEnvOverrideThatRuns(input)
}
