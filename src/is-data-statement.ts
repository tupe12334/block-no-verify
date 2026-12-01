// cspell:ignore fgrep egrep
/** Programs that only print or search their arguments and never run them. */
const DATA_PROGRAMS = new Set([
  'echo',
  'printf',
  'cat',
  'tee',
  'grep',
  'egrep',
  'fgrep',
])

/** A leading `NAME=value` or `NAME+=value` word. */
const ASSIGNMENT = /^[A-Za-z_]\w*\+?=/

/**
 * Returns true when a statement only prints, copies or searches its words, so
 * an override written in those words is text, not a setting.
 * @param words - The statement's argv words.
 * @returns True when the statement is data.
 */
export function isDataStatement(words: string[]): boolean {
  const head = words.find(word => !ASSIGNMENT.test(word))
  if (head === undefined) return true
  return DATA_PROGRAMS.has(head.slice(head.lastIndexOf('/') + 1))
}
