---
'block-no-verify': patch
---

Block `${x%XX}`/`${x%%XX}`/`${x#XX}`/`${x##XX}` pattern-removal words as unresolved program words, even when a `NAME=value` assignment in the same command resolves the value. Such a word was expanded to its value before the bypass check and so no longer looked like an unresolved word.
