import { execFileSync } from 'node:child_process'

/**
 * Returns true when an in-repo hook folder is safe to enable from the hook's
 * working directory. Outside a git work tree there is nothing to check, so the
 * folder passes, unless a directory is given: that one must be a work tree.
 * Inside one, the folder must hold at least one file in HEAD: an agent could
 * otherwise create an empty or staged `.githooks` to bypass hooks.
 * `--full-tree` lists paths from the repo root, where git runs hooks.
 * Any git failure returns false, so the command is blocked (fail closed).
 * @param folder - The canonical hook folder, such as `.githooks`.
 * @param cwd - The directory git runs in. Defaults to the hook's own directory;
 *   a `git -C <dir>` or `cd <dir> &&` setting passes its directory here.
 * @returns True when the folder passes the check.
 */
export function isHookFolderTracked(folder: string, cwd?: string): boolean {
  try {
    const inside = execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      timeout: 2000,
      cwd,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    // A directory the command names can be a `.git` folder or a bare repo:
    // git still finds the repo there, but prints `false`. Only the hook's own
    // directory may pass as "no repo".
    if (inside !== 'true') return cwd === undefined
    // Committed files only: a staged file is not in HEAD, so it cannot pass.
    const listed = execFileSync(
      'git',
      ['ls-tree', '-r', '--name-only', '--full-tree', 'HEAD'],
      {
        encoding: 'utf8',
        timeout: 2000,
        cwd,
        stdio: ['ignore', 'pipe', 'ignore'],
      }
    )
    return listed.split('\n').some(path => path.startsWith(`${folder}/`))
  } catch {
    return false
  }
}
