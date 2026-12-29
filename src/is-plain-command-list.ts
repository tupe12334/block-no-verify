/** A heredoc operator whose delimiter is one plain word, quoted or not. */
const PLAIN_HEREDOC = /<<-?[ \t]*(?:'\w+'|"\w+"|\\?\w+)(?=[\s;&]|$)/g

/**
 * Returns true when a command text without its heredoc bodies is only simple
 * commands joined by `&&`, `||`, `;`, `&` or newlines. Such a text has no
 * quote, comment, pipe, grouping, substitution or redirect, so each heredoc in
 * it is real and no shell reads the output of a command.
 * @param text - The command text with its heredoc bodies removed.
 * @returns True when the text is a plain list of simple commands.
 */
export function isPlainCommandList(text: string): boolean {
  const rest = text.replace(PLAIN_HEREDOC, '').replaceAll('||', '')
  return !/[|<>(){}$`'"\\#]/.test(rest)
}
