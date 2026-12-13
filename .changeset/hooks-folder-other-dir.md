---
'block-no-verify': patch
---

Allow setting the hooks path to a tracked in-repo hook folder with `git -C <dir>` or a leading `cd <dir> &&`. The tracked check now runs in that directory, so a missing or untracked folder in another repo stays blocked (#194).
