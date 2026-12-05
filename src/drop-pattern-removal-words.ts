/**
 * Matches, at one index, the start of a `${NAME%`, `${NAME%%`, `${NAME#` or
 * `${NAME##` pattern-removal expansion. NAME may be a variable, a positional
 * parameter or `@`/`*`.
 * A `#` may come escaped as `\#`, since stripShellComments escapes word hashes.
 */
const PATTERN_REMOVAL_START =
  /\$\{([A-Za-z_][A-Za-z0-9_]*|[0-9]+|[@*])(%%|%|##|\\#\\#|\\##|#\\#|\\?#)/y

/**
 * Characters a dropped word may not hold. `$`, a backtick or `{` may run or
 * nest something. A newline may end a comment or a heredoc. A `'` may close
 * a single-quoted span, so a word without one can never reach past the text
 * bash reads as literal, even when the quote tracking here is wrong.
 */
const UNSAFE_WORD_CHARS = new Set(['$', '`', '{', '\n', "'"])

/**
 * A dropped word must hold one of these: whitespace and the shell operators
 * and quotes that make `shell-quote` throw `Bad substitution` inside a
 * `${NAME…}` word. A word with none of these (`${x%XX}`) parses on its own
 * and is left in place.
 */
const NEEDS_DROP = /[\s;&|()<>=`"']/

/**
 * Returns the index of the `}` that closes a pattern word starting at
 * `start`, honoring double quotes and backslash escapes in the word.
 * @param text - The command text.
 * @param start - Index of the word's first character.
 * @returns The index of the closing `}`, or -1 when the word holds an unsafe,
 *   even escaped, character (see {@link UNSAFE_WORD_CHARS}) or never closes.
 */
function findWordEnd(text: string, start: number): number {
  let inDouble = false
  for (let i = start; i < text.length; i++) {
    const char = text.charAt(i)
    if (UNSAFE_WORD_CHARS.has(char)) return -1
    if (char === '\\') {
      // Where bash reads the `${` as literal text, the backslash is literal
      // too, so an escaped unsafe character is unsafe as well.
      if (UNSAFE_WORD_CHARS.has(text.charAt(i + 1))) return -1
      i += 1
    } else if (char === '"') inDouble = !inDouble
    else if (char === '}' && !inDouble) return i
  }
  return -1
}

/**
 * Replaces each `${NAME%word}`-style pattern removal (`%`, `%%`, `#`, `##`)
 * whose word `shell-quote` cannot parse with `${NAME}`. bash only uses the
 * word as a pattern to cut from the value: the word is never printed and
 * never run. `shell-quote` throws `Bad substitution` on a word that holds
 * whitespace, a shell operator or a quote (`${r% *}`, `${r%;*}`,
 * `"${r%"a b"}"`), so the hook would fail closed on those valid commands.
 *
 * A word `shell-quote` can parse on its own (`${x%XX}`) is left in place: it
 * stays a `$` word and is read as an unresolved program word, so its value
 * cannot be resolved away by a `NAME=value` assignment in the same command.
 *
 * Only a `${` that bash expands is rewritten: one in single quotes or after
 * a backslash is literal text and keeps its form. A word with an unsafe
 * character (see {@link UNSAFE_WORD_CHARS}) keeps its form too, so any
 * substitution in it is still checked, or still fails closed. Run it after
 * heredoc bodies and comments are stripped.
 * @param text - The command text, without heredoc bodies or comments.
 * @returns `text` with each pattern word it cannot parse reduced to `${NAME}`.
 */
export function dropPatternRemovalWords(text: string): string {
  let result = ''
  let inSingle = false
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i)
    if (inSingle) {
      if (char === "'") inSingle = false
    } else if (char === '\\') {
      result += text.slice(i, i + 2)
      i += 1
      continue
    } else if (char === "'") {
      inSingle = true
    } else if (char === '$') {
      PATTERN_REMOVAL_START.lastIndex = i
      const match = PATTERN_REMOVAL_START.exec(text)
      const end = match === null ? -1 : findWordEnd(text, i + match[0].length)
      if (
        match !== null &&
        end !== -1 &&
        NEEDS_DROP.test(text.slice(i + match[0].length, end))
      ) {
        result += `\${${match[1]}}`
        i = end
        continue
      }
    }
    result += char
  }
  return result
}
