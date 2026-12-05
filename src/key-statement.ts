// cspell:ignore fgrep egrep execdir okdir urlmatch fprint fprintf esac
import { ENV_ASSIGNMENT } from './env-assignment.js'

/** Git global options that take the next word and change no hook setting. */
const SAFE_GLOBAL_WITH_VALUE = new Set(['-C', '--git-dir', '--work-tree'])

/** `git config` actions that only read. */
const READ_ACTIONS = new Set(
  '--get --get-all --get-regexp --get-urlmatch --list -l'.split(' ')
)

/** `git config` flags that change only how or where a read looks. */
const READ_FLAGS = new Set(
  [
    '--global --system --local --worktree --show-origin --show-scope',
    '--name-only --null -z --includes --no-includes',
  ]
    .join(' ')
    .split(' ')
)

/** Read flags that only the `get` sub-command takes. */
const GET_FLAGS = new Set(['--all', '--regexp'])

/** Shell reserved words that open, join or close a compound command. */
const RESERVED =
  /^(?:[{}!]|if|then|elif|else|fi|for|while|until|do|done|case|esac|select|function)$/

/** `git config` read flags that take the next word as their value. */
const READ_FLAGS_WITH_VALUE = new Set(['--file', '-f', '--blob', '--type'])

/** Programs that only print or search their words and never run them. */
const TEXT_PROGRAMS = new Set(
  'echo printf cat grep egrep fgrep rg find head tail wc'.split(' ')
)

/** Words that make a text program run a command or write a file. */
const RUNS_OR_WRITES = new Set(
  '-exec -execdir -ok -okdir -fprint -fprint0 -fprintf -fls -delete --pre'.split(
    ' '
  )
)

/** What a statement does with its words. */
type Kind = 'read' | 'text' | 'compound' | 'other'

/** The program of a statement and its arguments. */
interface Program {
  /** The lower-case base name of the program word. */
  name: string
  /** The words after the program word. */
  args: string[]
}

/**
 * Returns the base name of a program word, without a path or `.exe`.
 * @param word - A program word.
 * @returns The lower-case base name.
 */
function baseName(word: string): string {
  const start = Math.max(word.lastIndexOf('/'), word.lastIndexOf('\\')) + 1
  return word
    .slice(start)
    .toLowerCase()
    .replace(/\.exe$/, '')
}

/**
 * Returns the program of a statement: its first word that is not a
 * `NAME=value` assignment, and the words after it.
 * @param words - The statement's argv words.
 * @returns The program, or undefined for an assignment-only statement.
 */
function programOf(words: string[]): Program | undefined {
  const head = words.findIndex(word => !ENV_ASSIGNMENT.test(word))
  if (head === -1) return undefined
  const [program, ...args] = words.slice(head)
  return { name: baseName(program), args }
}

/**
 * Returns true when a program only prints or searches its words. A bare
 * `git` word means unquoted newlines may have merged a git command into the
 * statement, and a backtick or `$(` may run one, so neither is text. So is
 * `find -exec`, `rg --pre` or `printf -v`, which run a command or keep the
 * text for later.
 * @param program - The statement's program.
 * @param program.name - The program's base name.
 * @param program.args - The words after the program word.
 * @returns True when the statement is text only.
 */
function isText({ name, args }: Program): boolean {
  if (!TEXT_PROGRAMS.has(name)) return false
  if (name === 'printf' && args.some(word => word.startsWith('-v'))) {
    return false
  }
  return !args.some(
    word =>
      baseName(word) === 'git' ||
      /`|\$\(/.test(word) ||
      RUNS_OR_WRITES.has(word) ||
      word.startsWith('--pre=')
  )
}

/**
 * Returns the words after `git config` when the program is a plain git call
 * with no `-c`/`--config-env` and with `config` as its sub-command.
 * @param program - The statement's program.
 * @param program.name - The program's base name.
 * @param program.args - The words after the program word.
 * @returns The `config` arguments, or undefined for any other statement.
 */
function configArgs({ name, args }: Program): string[] | undefined {
  if (name !== 'git') return undefined
  let skipNext = false
  for (const [offset, word] of args.entries()) {
    if (skipNext) skipNext = false
    else if (SAFE_GLOBAL_WITH_VALUE.has(word)) skipNext = true
    else if (word === 'config') return args.slice(offset + 1)
    else if (/^(?:--git-dir|--work-tree)=/.test(word)) continue
    else if (word !== '--no-pager' && word !== '-P') return undefined
  }
  return undefined
}

/**
 * Returns true when `git config` arguments only read settings: `--get`,
 * `--get-all`, `--get-regexp`, `--list`, the `get`/`list` sub-commands, or a
 * single key with no value. git reads options only before the first name, so
 * every later word is a name or a value: `git config core.hooksPath --global`
 * sets the value `--global`. Anything else, such as a value, `--unset`,
 * `--add`, `set`, `unset` or a `key=value` word, is not a read.
 * @param args - The words after `git config`.
 * @returns True when the call only reads.
 */
function isConfigRead(args: string[]): boolean {
  const [first] = args
  const verb = first === 'get' || first === 'list' ? first : undefined
  let action = verb
  let skipNext = false
  const names: string[] = []
  for (const word of verb === undefined ? args : args.slice(1)) {
    if (names.length > 0) names.push(word)
    else if (skipNext) skipNext = false
    else if (READ_FLAGS_WITH_VALUE.has(word)) skipNext = true
    else if (READ_ACTIONS.has(word) && action === undefined) action = word
    else if (!word.startsWith('-')) names.push(word)
    else if (verb === 'get' && GET_FLAGS.has(word)) continue
    else if (!READ_FLAGS.has(word) && !/^--(?:file|blob|type)=/.test(word)) {
      return false
    }
  }
  if (names.some(name => name.includes('='))) return false
  if (action === undefined) return names.length === 1
  if (action === 'list' || action === '--list' || action === '-l') {
    return names.length === 0
  }
  return names.length >= 1 && names.length <= 2
}

/**
 * Returns what a statement does with its words: `read` for a plain
 * `git config` call that only reads, `text` for a program that only prints or
 * searches them, `compound` for a reserved word such as `{` or `if`, whose
 * redirection or pipe applies to statements before it, `other` for anything
 * else.
 * @param words - The statement's argv words, without redirections.
 * @returns The statement's kind.
 */
export function keyStatementKind(words: string[]): Kind {
  const program = programOf(words)
  if (program === undefined) return 'other'
  if (RESERVED.test(program.name)) return 'compound'
  if (isText(program)) return 'text'
  const args = configArgs(program)
  return args !== undefined && isConfigRead(args) ? 'read' : 'other'
}
