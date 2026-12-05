import { quote } from 'shell-quote'
import { ENV_ASSIGNMENT } from './env-assignment.js'
import type { GitCommand } from './git-command.js'
import { hasNoVerifyFlag } from './has-no-verify-flag.js'
import { splitStatements } from './split-statements.js'
import { tokenizeCommand } from './tokenize-command.js'
import { GIT_COMMANDS_WITH_NO_VERIFY } from './types.js'

/**
 * Returns true when the shell word is an expansion whose value the hook does
 * not know: `$x`, `${x}` and `${x%…}` parse to an empty word, a `$(…)`
 * substitution leaves a `$` word, and a backtick span starts with a backtick.
 * @param word - The statement's program word.
 * @returns True when bash may run the word as any program, `git` included.
 */
function isUnresolvedProgram(word: string): boolean {
  return word === '' || word.startsWith('$') || word.startsWith('`')
}

/**
 * Finds a statement whose program word is an expansion the hook cannot
 * resolve, followed by a guarded sub-command and a bypass flag (#175). Bash
 * may run such a word as `git` (`x=gitXX; ${x%XX} commit -n`), so the rest
 * of the statement is checked as a git call.
 * @param input - The raw command string.
 * @returns The guarded sub-command of the first such statement, or null.
 */
export function findUnresolvedProgramBypass(input: string): GitCommand | null {
  for (const statement of splitStatements(tokenizeCommand(input))) {
    const program = statement.findIndex(word => !ENV_ASSIGNMENT.test(word))
    const word = program === -1 ? undefined : statement.at(program)
    if (word === undefined || !isUnresolvedProgram(word)) continue
    const rest = statement.slice(program + 1)
    const found = GIT_COMMANDS_WITH_NO_VERIFY.find(
      command =>
        rest.includes(command) && hasNoVerifyFlag(`git ${quote(rest)}`, command)
    )
    if (found !== undefined) return found
  }
  return null
}
