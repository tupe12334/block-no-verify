/** A count, key or value entry with a known value: not `$`, backtick or empty. */
const KNOWN_ENTRY = /^GIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+)=[^$`]+$/
/** An include key: it loads a config file that can set core.hooksPath. */
const INCLUDE_KEY = /^GIT_CONFIG_KEY_\d+=include/i

/**
 * Returns true when a word sets a git config variable that may override
 * core.hooksPath: a value not known here, an include key, or a variable other
 * than a count, key or value entry (such as `GIT_CONFIG_GLOBAL`, which names a
 * whole config file, or `GIT_CONFIG_PARAMETERS`).
 * @param word - One argv word.
 * @returns True when the word may set a git config override.
 */
export function isUnknownConfigWord(word: string): boolean {
  if (!/^GIT_CONFIG_\w+\+?=/.test(word)) return false
  return !KNOWN_ENTRY.test(word) || INCLUDE_KEY.test(word)
}
