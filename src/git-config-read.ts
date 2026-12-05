// cspell:ignore urlmatch
/** Git global options that take the next word and change no hook setting. */
const SAFE_GLOBAL_WITH_VALUE = new Set(['-C', '--git-dir', '--work-tree'])

/** `git config` actions that only read. */
const READ_ACTIONS = new Set([
  '--get',
  '--get-all',
  '--get-regexp',
  '--get-urlmatch',
  '--list',
  '-l',
])

/** `git config` flags that change only how or where a read looks. */
const READ_FLAGS = new Set([
  '--global',
  '--system',
  '--local',
  '--worktree',
  '--show-origin',
  '--show-scope',
  '--name-only',
  '--null',
  '-z',
  '--includes',
  '--no-includes',
  '--all',
  '--regexp',
])

/** `git config` read flags that take the next word as their value. */
const READ_FLAGS_WITH_VALUE = new Set(['--file', '-f', '--blob', '--type'])

/** A leading `NAME=value` or `NAME+=value` word. */
const ASSIGNMENT = /^[A-Za-z_]\w*\+?=/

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
 * Returns the words after `git config` when the statement is a plain git
 * call with no `-c`/`--config-env` and with `config` as its sub-command.
 * @param words - The statement's argv words.
 * @returns The `config` arguments, or undefined for any other statement.
 */
function configArgs(words: string[]): string[] | undefined {
  const head = words.findIndex(word => !ASSIGNMENT.test(word))
  if (head === -1) return undefined
  const [program, ...rest] = words.slice(head)
  if (baseName(program) !== 'git') return undefined
  let skipNext = false
  for (const [offset, word] of rest.entries()) {
    if (skipNext) skipNext = false
    else if (SAFE_GLOBAL_WITH_VALUE.has(word)) skipNext = true
    else if (word === 'config') return rest.slice(offset + 1)
    else if (word !== '--no-pager' && word !== '-P') return undefined
  }
  return undefined
}

/**
 * Returns true when `git config` arguments only read settings: `--get`,
 * `--get-all`, `--get-regexp`, `--list`, the `get`/`list` sub-commands, or a
 * single key with no value. Anything else, such as a value, `--unset`,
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
    if (skipNext) skipNext = false
    else if (READ_FLAGS_WITH_VALUE.has(word)) skipNext = true
    else if (READ_ACTIONS.has(word) && action === undefined) action = word
    else if (!word.startsWith('-')) names.push(word)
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
 * Returns true when a statement is a plain `git config` call that only reads
 * settings.
 * @param words - The statement's argv words.
 * @returns True when the statement only reads git config.
 */
export function onlyReadsGitConfig(words: string[]): boolean {
  const args = configArgs(words)
  return args !== undefined && isConfigRead(args)
}
