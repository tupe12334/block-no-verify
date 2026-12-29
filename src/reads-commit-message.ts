import { commandWords } from './command-words.js'

/** A `git commit` option, with its value, that reads the message from stdin. */
const MESSAGE_FROM_STDIN = /\s(?:-F\s*|--file(?:=|\s+))-(?=\s|$)/

/**
 * Returns true when the only heredoc a line opens is the message of a
 * `git commit`: `git add -A && git commit -F - <<'EOF'`. Git options other
 * than `-C <dir>` are not accepted, because `-c` can change what git runs.
 * @param line - The line that opens the heredoc.
 * @returns True when git reads the heredoc body as a commit message.
 */
export function readsCommitMessage(line: string): boolean {
  const parts = line.split('<<')
  if (parts.length !== 2) return false
  const before = parts[0]
  const start = Math.max(before.lastIndexOf('&'), before.lastIndexOf(';')) + 1
  const command = before.slice(start)
  const words = commandWords(command)
  if (words[0] !== 'git') return false
  if (words[words[1] === '-C' ? 3 : 1] !== 'commit') return false
  return MESSAGE_FROM_STDIN.test(command)
}
