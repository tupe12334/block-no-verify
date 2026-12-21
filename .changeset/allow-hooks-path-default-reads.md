---
'block-no-verify': patch
---

Stop blocking `git config` reads of core.hooksPath that pass `--default` (#190). `--default` takes a value and only changes what a read prints, so `git config --default '' --get core.hooksPath` and `git config get --default '' core.hooksPath` now pass. Before, the value was read as a second name, so the read looked like a write. A `--default` with a real write (a value, `set`, `--unset`, `--add`) still blocks.
