import { describe, it, expect } from 'vitest'
import { checkCommand } from './check-command.js'

// Built at runtime so the source never holds a literal bypass command.
const NV = '--no-' + 'verify'

/** A heredoc body, with its terminator, that names both bypass flags. */
const body = `fix: x\n\nIt's (now) safe to use -n and ${NV} | \`here\`\nEOF`

describe('checkCommand commit message in a quoted heredoc', () => {
  it.each([
    `git commit -F - <<'EOF'\n${body}`,
    `git commit -F- <<"EOF"\n${body}`,
    `git commit --file=- <<\\EOF\n${body}`,
    `git commit --file - <<-'EOF'\n${body}`,
    `cd /repo && git add -A && git commit -F - <<'EOF' && git push\n${body}`,
    `git -C /repo commit --amend -F - <<'EOF'\n${body}\ngit status`,
  ])('allows %s', command => {
    expect(checkCommand(command).blocked).toBe(false)
  })

  it.each([
    // The flag is outside the message.
    `git commit ${NV} -F - <<'EOF'\n${body}`,
    `git commit -F - -n <<'EOF'\n${body}`,
    `git commit -F - <<'EOF' -n\n${body}`,
    `git commit -F - <<'EOF'\n${body}\ngit push ${NV}`,
    // A shell may run the body.
    `bash <<'EOF'\ngit commit ${NV} -F -\nEOF`,
    `git commit -F - <<'EOF' | bash\nx; git push ${NV}\nEOF`,
    `{ git commit -F - <<'EOF'\nx; git push ${NV}\nEOF\n} | bash`,
    `git() { bash; }; git commit -F - <<'EOF'\ngit push ${NV}\nEOF`,
    `tee s.sh <<'A' && git commit -F - <<'EOF'\ngit push ${NV}\nA\nx\nEOF`,
    // The operator is quoted or commented text, so the next lines are commands.
    `echo "; git commit -F - <<'EOF'"\ngit push ${NV}\nEOF`,
    `echo '\ngit commit -F - <<\\EOF\n'; git push ${NV}\nEOF`,
    `# ; git commit -F - <<'EOF'\ngit push ${NV}\nEOF`,
  ])('blocks %s', command => {
    expect(checkCommand(command).blocked).toBe(true)
  })
})
