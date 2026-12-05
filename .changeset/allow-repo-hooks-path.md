---
'block-no-verify': patch
---

Allow core.hooksPath settings that enable a standard in-repo hook folder (`.githooks`, `.husky`, `.husky/_`), when git tracks a file in that folder. Other values stay blocked.
