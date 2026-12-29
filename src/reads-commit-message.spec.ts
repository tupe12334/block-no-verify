import { describe, it, expect } from 'vitest'
import { readsCommitMessage } from './reads-commit-message.js'

describe('readsCommitMessage', () => {
  it.each([
    ["git commit -F - <<'EOF'", true],
    ["git -C /repo commit --file=- <<'EOF'", true],
    ["git add -A && git commit -F- <<'EOF'", true],
    ["git commit <<'EOF'", false],
    ["git commit -F msg.txt <<'EOF'", false],
    ["git -c alias.x=y commit -F - <<'EOF'", false],
    ["git commit -F - && bash <<'EOF'", false],
    ["tee f <<'A' && git commit -F - <<'EOF'", false],
  ])('%s', (line, expected) => {
    expect(readsCommitMessage(line)).toBe(expected)
  })
})
