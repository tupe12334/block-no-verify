---
'block-no-verify': patch
---

Stop failing closed with "Bad substitution" on valid pattern-removal expansions whose pattern holds a space, an operator or double quotes, such as `${r% *}` or `"${r%"x y"}"`. bash never prints or runs that pattern, so it is dropped before the command is parsed. An expansion in single quotes or after a backslash, and a pattern holding a single quote, `$`, a backtick, `{` or a newline, keep their form and are checked as before.
