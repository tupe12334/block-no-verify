---
'block-no-verify': patch
---

Stop blocking every git config environment entry as a hooks path override. A count, key or value entry with a value known in the command text (for example a url insteadOf key in front of npm ci) now passes. An entry with a run-time value, an include key, and file or parameter variables such as the global, system and parameters ones still block. Fixes #192.
