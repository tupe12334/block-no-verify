import type { CheckResult } from './check-result.js'
import { findUnresolvedProgramBypass } from './find-unresolved-program-bypass.js'

/**
 * Blocks a bypass after a program word the hook cannot resolve (see
 * {@link findUnresolvedProgramBypass}).
 * @param input - The raw command string.
 * @param note - Text appended to the block reason.
 * @returns The block, or null when the input has no such bypass.
 */
export function checkUnresolvedProgram(
  input: string,
  note: string
): CheckResult | null {
  const command = findUnresolvedProgramBypass(input)
  if (command === null) return null
  return {
    blocked: true,
    reason: `BLOCKED: --no-verify is not allowed with ${command} after a program name the hook cannot resolve, which may be git. Git hooks must not be bypassed. ${note}`,
    gitCommand: command,
  }
}
