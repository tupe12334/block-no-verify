---
'block-no-verify': patch
---

Treat a quoted heredoc that gives the message to `git commit -F -` as data, so a message that mentions `-n` or the skip flag is no longer blocked.
