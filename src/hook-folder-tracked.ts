import { execFileSync } from 'node:child_process'

/**
 * Returns true when an in-repo hook folder is safe to enable from the hook's
 * working directory. Outside a git work tree there is nothing to check, so the
 * folder passes. Inside one, the folder must hold at least one git-tracked
 * file: an agent could otherwise create an empty `.githooks` to bypass hooks.
 * The pathspec `:(top)` checks the repo root, where git runs hooks from. Any
 * git failure returns false, so the command is blocked (fail closed).
 * @param folder - The canonical hook folder, such as `.githooks`.
 * @returns True when the folder passes the check.
 */
export function isHookFolderTracked(folder: string): boolean {
  try {
    const inside = execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (inside !== 'true') return true
    const listed = execFileSync('git', ['ls-files', '--', `:(top)${folder}`], {
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    return listed.length > 0
  } catch {
    return false
  }
}
