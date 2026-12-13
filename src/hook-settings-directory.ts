import { hookSettingsTarget } from './hook-settings-target.js'

/**
 * Returns the literal directory that a `git -C <dir>` or leading `cd <dir> &&`
 * moves the core.hooksPath settings to. Undefined when there is no such
 * directory, or when the form is unsafe.
 * @param input - The command string to scan.
 * @returns The directory, or undefined.
 */
export function hookSettingsDirectory(input: string): string | undefined {
  const target = hookSettingsTarget(input)
  return target === 'unsafe' ? undefined : target.dir
}
