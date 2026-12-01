/** A file-writing redirect (`>`, `>>`, not `&>` or `>&`) or `tee`. */
const WRITES_FILE = /(?<!&)>>?(?!&)|\btee\b/

/** A word that runs a shell or a script file: `sh`, `bash`, `source`, `./x`. */
const RUNS_SHELL =
  /(?:^|[\s;&|(`])(?:(?:ba|z|da|k|a)?sh|source|eval|\.)(?=\s|$)|(?:^|[\s;&|(`])\.\/\S/

/** A `git config` write of core.hooksPath, quoted or not, in raw text. */
const CONFIG_HOOKS_PATH_WRITE =
  /\bconfig\s[^;&|\n]*core\.hookspath["']?\s*[= ]\s*\S/i

/**
 * Returns true when a command writes a `git config` core.hooksPath line to a
 * file, and also runs a shell or a script. The file's text is not parsed, so
 * the raw text is checked. Only a command that writes and runs is judged, so
 * `echo` or `gh` text that only mentions the key is still allowed.
 * shortcut: the payload is matched as raw text, so a split or encoded payload is missed, upgrade when script files are parsed.
 * @param input - The command text to scan.
 * @returns True when the text writes a hooks-path config line and runs a shell.
 */
export function writesHooksPathScriptToRun(input: string): boolean {
  return (
    CONFIG_HOOKS_PATH_WRITE.test(input) &&
    WRITES_FILE.test(input) &&
    RUNS_SHELL.test(input)
  )
}
