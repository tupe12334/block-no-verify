---
'block-no-verify': patch
---

Read only the words from `git` on when a statement invokes git, so a PowerShell `-ne` or a `nice -n 5` before `git commit` is no longer read as `-n` (#86).
