---
'block-no-verify': patch
---

Stop failing closed with "Bad substitution" on valid pattern-removal expansions whose pattern holds a space, an operator or quotes, such as `${r% *}` or `"${r%"x y"}"`. bash never prints or runs that pattern, so it is now dropped before the command is parsed. A pattern holding `$`, a backtick or `{` is still checked as before.
