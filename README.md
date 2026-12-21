# block-no-verify

A security tool that blocks ways AI agents can bypass local git hooks. It flags the `--no-verify` flag, `core.hooksPath` overrides, GitHub MCP tool calls that write through the GitHub API, and hook-manager disable env vars (Husky, Lefthook, Overcommit, pre-commit).

Powered by [`@polyhook/sdk`](https://github.com/tupe12334/polyhook) — write the hook once, run it everywhere.

## Why?

When using AI coding assistants like Claude Code, Cursor, Windsurf, Cline, or Amp, you might have git hooks (pre-commit, pre-push) that enforce code quality, run tests, or perform security checks. Agents can side-step those hooks in several common ways:

- passing `--no-verify` to a git command,
- overriding `core.hooksPath` in any letter case (e.g. `git -c core.hookspath=/dev/null ...`),
- calling GitHub MCP tools such as `mcp__github__push_files` that commit or merge directly through the GitHub API, skipping the local hook chain entirely,
- setting a hook manager's own disable environment variable, e.g. `HUSKY=0`, `HUSKY_SKIP_HOOKS=1`, `LEFTHOOK=0`, `OVERCOMMIT_DISABLE=1`, or a non-empty `SKIP=` (pre-commit framework),
- hiding any of the above in a git alias (`git -c alias.ci="commit --no-verify" ci`),
- wrapping any of the above in a shell command string (`bash -c "..."`, `sh -c '...'`),
- running any of the above from a string in code passed to an interpreter (`python3 -c`, `node -e`, `perl -e`, an `awk` program) or fed to one on stdin, from an `echo`/`printf` script piped into a shell, or from a `pwsh -EncodedCommand` value.

This package provides a CLI that blocks all of these, working with any AI tool that supports command / tool-use hooks. Text that only mentions a bypass inside a commit or PR message is allowed. A command it cannot parse (for example an unterminated `${`) is blocked, because it cannot confirm that the command is safe.

## Used By

<a href="https://github.com/langgenius/dify">
  <img src="https://github.com/langgenius.png" width="50" height="50" alt="Dify" title="Dify - Open-source LLM app development platform (133k★)">
</a>
<a href="https://github.com/nicolargo/glances">
  <img src="https://raw.githubusercontent.com/nicolargo/glances/develop/docs/_static/Glances%20Text%20Logo.svg" width="50" height="50" alt="Glances" title="Glances - Cross-platform system monitoring tool (32k★)">
</a>
<a href="https://github.com/pubkey/rxdb">
  <img src="https://raw.githubusercontent.com/pubkey/rxdb/master/docs-src/static/files/logo/rxdb_mini.svg" width="50" height="50" alt="RxDB" title="RxDB - Local-first database for JavaScript applications (23k★)">
</a>
<a href="https://github.com/promptfoo/promptfoo">
  <img src="https://github.com/promptfoo.png" width="50" height="50" alt="Promptfoo" title="Promptfoo - LLM testing and evaluation framework (18k★)">
</a>
<a href="https://github.com/YFGaia/dify-plus">
  <img src="https://github.com/YFGaia.png" width="50" height="50" alt="Dify Plus" title="Dify Plus - Enhanced Dify distribution (2k★)">
</a>
<a href="https://github.com/forcedotcom/salesforcedx-vscode">
  <img src="https://github.com/forcedotcom.png" width="50" height="50" alt="Salesforce Extensions for VS Code" title="Salesforce Extensions for VS Code (1k★)">
</a>
<a href="https://centy.io">
  <img src="https://github.com/centy-io.png" width="50" height="50" alt="Centy" title="Centy">
</a>
<a href="https://worktree.io">
  <img src="https://github.com/worktree-io.png" width="50" height="50" alt="Worktree" title="Worktree">
</a>

## Supported Agents

See [polyhook's supported tools list](https://github.com/tupe12334/polyhook#supported-tools).

## Installation

Add as a dev dependency to ensure a consistent, pinned version:

```bash
pnpm add -D block-no-verify
# or
npm install --save-dev block-no-verify
```

Then use it with `pnpm exec block-no-verify` or `npm exec block-no-verify`.

## Platform Integration

### Claude Code

Add to your `.claude/settings.json`. The first matcher handles shell commands (`--no-verify`, `core.hooksPath`); the second matches any GitHub MCP tool so direct-to-API writes are also blocked:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec block-no-verify"
          }
        ]
      },
      {
        "matcher": "mcp__github__.*",
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec block-no-verify"
          }
        ]
      }
    ]
  }
}
```

### Cursor

Cursor 1.7+ supports hooks via `.cursor/hooks.json`. The `beforeShellExecution` hook runs before any shell command.

Create `.cursor/hooks.json` in your project root:

```json
{
  "version": 1,
  "hooks": {
    "beforeShellExecution": [
      {
        "command": "pnpm exec block-no-verify",
        "failClosed": true
      }
    ]
  }
}
```

> **Note:** Setting `"failClosed": true` ensures Cursor blocks the shell command if the hook crashes, times out, or returns a non-zero exit code (Cursor hooks fail open by default). Cursor hooks are in beta; see [Cursor Hooks Documentation](https://cursor.com/docs/agent/hooks) for the latest information.

### Windsurf

Add to your `.windsurf/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": ".*",
        "hooks": [
          {
            "type": "command",
            "command": "pnpm exec block-no-verify"
          }
        ]
      }
    ]
  }
}
```

### Gemini CLI

Add to your `.gemini/settings.json`:

```json
{
  "hooks": {
    "BeforeTool": [
      {
        "matcher": "run_shell_command",
        "hooks": [
          {
            "name": "block-no-verify",
            "type": "command",
            "command": "pnpm exec block-no-verify",
            "timeout": 5000
          }
        ]
      }
    ]
  }
}
```

> **Note:** Hooks are disabled by default in Gemini CLI. See [Gemini CLI Hooks Documentation](https://geminicli.com/docs/hooks/) for details.

## Supported Git Commands

The following git commands are monitored for `--no-verify`:

- `git commit`
- `git push`
- `git merge`
- `git cherry-pick`
- `git rebase`
- `git am`

## Blocked GitHub MCP Tools

The following GitHub MCP tools are blocked because they write through the GitHub API and therefore skip local git hooks:

- `mcp__github__create_or_update_file`
- `mcp__github__delete_file`
- `mcp__github__push_files`
- `mcp__github__merge_pull_request`
- `mcp__github__update_pull_request_branch`

Read-only GitHub MCP tools (e.g. `mcp__github__get_file_contents`, `mcp__github__list_pull_requests`) are not blocked.

## Hook Manager Bypasses

Some hook managers ship their own escape hatch, separate from `git --no-verify`. These are detected and blocked when present alongside a monitored git command:

| Manager    | Bypass                 | Notes                                         |
| ---------- | ---------------------- | --------------------------------------------- |
| Husky      | `HUSKY=0`              | Disables all husky hooks                      |
| Husky 4    | `HUSKY_SKIP_HOOKS=1`   | Skips all husky 4 hooks                       |
| Lefthook   | `LEFTHOOK=0`           | Disables all lefthook hooks                   |
| Overcommit | `OVERCOMMIT_DISABLE=1` | Disables all overcommit hooks                 |
| pre-commit | non-empty `SKIP=`      | Skips the named hook(s), or all with `SKIP=*` |

## Behavior

| Command                  | Blocked? | Notes                                         |
| ------------------------ | -------- | --------------------------------------------- |
| `git commit --no-verify` | Yes      |                                               |
| `git commit -n`          | Yes      | `-n` is shorthand for `--no-verify` in commit |
| `git push --no-verify`   | Yes      |                                               |
| `git push -n`            | No       | `-n` means `--dry-run` in push                |
| `git merge --no-verify`  | Yes      |                                               |
| `git merge -n`           | No       | `-n` means `--no-commit` in merge             |
| `git commit -m "msg"`    | No       | No `--no-verify` flag                         |

## Testing

This package is end-to-end tested daily via the [moadim.io](https://moadim.io) tool.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and guidelines.

## License

MIT

## References

- [polyhook SDK](https://github.com/tupe12334/polyhook)
- [Claude Code Hooks](https://docs.anthropic.com/en/docs/claude-code)
- [Gemini CLI Hooks](https://geminicli.com/docs/hooks/)
- [Cursor Hooks](https://cursor.com/docs/agent/hooks)
