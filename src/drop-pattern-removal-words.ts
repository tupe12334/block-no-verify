/**
 * Matches the start of a `${NAME%`, `${NAME%%`, `${NAME#` or `${NAME##`
 * pattern-removal expansion. NAME may be a variable, a positional parameter
 * or `@`/`*`.
 */
const PATTERN_REMOVAL_START =
  /\$\{([A-Za-z_][A-Za-z0-9_]*|[0-9]+|[@*])(%%?|##?)/g

/**
 * Returns the index of the `}` that closes a pattern word starting at
 * `start`, honoring quotes and backslash escapes in the word. Returns -1 when
 * the word holds a `$`, backtick or `{` (it may run or nest something) or
 * never closes.
 * @param text - The command text.
 * @param start - Index of the word's first character.
 * @returns The index of the closing `}`, or -1.
 */
function findWordEnd(text: string, start: number): number {
  let quote = ''
  for (let i = start; i < text.length; i++) {
    const char = text.charAt(i)
    if (quote === "'") {
      if (char === "'") quote = ''
    } else if (char === '\\') {
      i += 1
    } else if (char === '$' || char === '`' || char === '{') {
      return -1
    } else if (quote === '"') {
      if (char === '"') quote = ''
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '}') {
      return i
    }
  }
  return -1
}

/**
 * Replaces each `${NAME%word}`-style pattern removal (`%`, `%%`, `#`, `##`)
 * with `${NAME}`. bash only uses the word as a pattern to cut from the
 * value: the word is never printed and never run. `shell-quote` cannot parse
 * a word that holds a space, an operator or quotes (`${r% *}`,
 * `"${r%"a b"}"`), and throws `Bad substitution`, so the hook would fail
 * closed on valid commands.
 *
 * A word that holds a `$`, backtick or `{` keeps its form, so any command
 * substitution in it is still checked (or still fails closed).
 * @param text - The command text.
 * @returns `text` with each such pattern word removed.
 */
export function dropPatternRemovalWords(text: string): string {
  let result = ''
  let last = 0
  PATTERN_REMOVAL_START.lastIndex = 0
  let match = PATTERN_REMOVAL_START.exec(text)
  while (match !== null) {
    const end = findWordEnd(text, match.index + match[0].length)
    if (end !== -1) {
      result += `${text.slice(last, match.index)}\${${match[1]}}`
      last = end + 1
      PATTERN_REMOVAL_START.lastIndex = last
    }
    match = PATTERN_REMOVAL_START.exec(text)
  }
  return result + text.slice(last)
}
