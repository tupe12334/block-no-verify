---
'block-no-verify': patch
---

Block empty or variable-only core.hooksPath values, which turned off every hook. Stop blocking commands whose text only mentions the hooks-path key next to the word `config`.
