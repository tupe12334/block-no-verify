---
'block-no-verify': patch
---

Stop blocking reads and text mentions of core.hooksPath. A command is now split into statements with the shell tokenizer, and a statement that only reads the key (`git config --get`, `--list`, a bare key) or prints or searches it (`echo`, `printf`, `cat`, `grep`, `rg`, `find` without `-exec`) no longer blocks the whole command, so `git config core.hooksPath; ls` passes. `git config --unset`, `--unset-all`, `--add`, `--replace-all`, `set` and `unset` of core.hooksPath are now blocked, like a value write.
