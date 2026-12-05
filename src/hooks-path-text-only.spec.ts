// cspell:ignore fprint
import { describe, it, expect } from 'vitest'
import { checkCommand } from './check-command.js'

// Built at run time, so the override never appears as literal text.
const HP = 'core.' + 'hooksPath'

const ALLOWED = [
  `git config --get ${HP}`,
  `git config ${HP}`,
  'git config --list',
  `git config --list | grep ${HP}`,
  `git config --get-all ${HP}`,
  `git config --show-origin --get-all ${HP}`,
  `git config --global --get ${HP}`,
  `git config get ${HP}`,
  `git -C /tmp/repo config --get ${HP}`,
  `git config --get ${HP}; ls`,
  `git config --get ${HP} && ls .husky`,
  `git config ${HP}; ls .husky`,
  `cd /tmp/repo && git config ${HP}; grep -n x .githooks/pre-push | head -3`,
  `git -C /tmp/repo config --get ${HP}; ls .git/hooks | grep -v sample`,
  `ls; git config ${HP}; echo "hp=$?"`,
  `grep -rn ${HP} .git/config`,
  `grep -c "${HP}=" .git/config`,
  `rg ${HP} src`,
  `find . -name config -newer x; grep ${HP} .git/config`,
  `echo "git config ${HP} /dev/null"`,
  `printf '%s\\n' "${HP} /dev/null"`,
  `cat .git/config | grep ${HP}`,
  `git commit -m "docs: never run git config ${HP} /dev/null"`,
  `git config ${HP}\nls`,
  `git config --get ${HP} 2>/dev/null`,
  `git config --get ${HP} > /dev/null; echo $?`,
  `git config --get ${HP} 2>&1 | head -1`,
  `grep -rn ${HP} .git/config | head -3`,
  // Text in an echo argument is not run (was blocked before 1.4.8).
  `echo 'HP=/dev/null git --config-env=${HP}=HP commit'`,
]

const BLOCKED = [
  `git config ${HP} /dev/null`,
  `git config ${HP}=/dev/null`,
  `git config --global ${HP} /tmp/x`,
  `git config --local ${HP} /tmp/x`,
  `git config --system ${HP} /tmp/x`,
  `git config --unset ${HP}`,
  `git config --unset-all ${HP}`,
  `git config --global --unset ${HP}`,
  `git config unset ${HP}`,
  `git config set ${HP} /dev/null`,
  `git config --add ${HP} /dev/null`,
  `git config --replace-all ${HP} /dev/null`,
  `git config ${HP} ""`,
  `git config ${HP} ''`,
  `cat <<'EOF' > x.sh\ngit config ${HP} /dev/null\nEOF\nsh x.sh`,
  `cat > x.sh <<EOF\ngit config ${HP} /dev/null\nEOF\nsh x.sh`,
  `source /dev/stdin <<EOF\ngit config ${HP} /dev/null\nEOF`,
  `. /dev/stdin <<EOF\ngit config ${HP} /dev/null\nEOF`,
  // A heredoc body is dropped before the check, so it stays blocked.
  `cat <<'EOF'\ngit config ${HP} /dev/null\nEOF`,
  `echo x\n$G config ${HP} /dev/null`,
  `git config --unset ${HP}\nls`,
  `ls\ngit config unset ${HP}`,
  `git config ${HP} --global`,
  `git config ${HP} -z`,
  `echo ${HP} > k; git config "$(cat k)" /dev/null`,
  `echo ${HP} >> k; git config "$(cat k)" /dev/null`,
  `printf -v K %s ${HP}; git config "$K" /dev/null`,
  `echo "git config ${HP} /dev/null" > x.sh; sh x.sh`,
  `echo ${HP} | xargs git config`,
  `echo ${HP} | head -1 | xargs git config`,
  `rg --pre ./run.sh ${HP} .git/config`,
  `find .git -name config -fprint ${HP}`,
  `cat <(git config ${HP} /dev/null)`,
  `diff <(git config --get ${HP}) x`,
  `echo $(/usr/bin/gi? config ${HP} /dev/null)`,
  `(git config ${HP} /dev/null)`,
  `ls; (git config ${HP} /dev/null)`,
  `git config ${HP} /tmp/*`,
  `git config ${HP} <<< /dev/null`,
  `exec 3>k; echo ${HP} >&3; git config "$(cat k)" /dev/null`,
  `git config ${HP} -m`,
  `git config ${HP} --title`,
  `git config ${HP} --body=x`,
  `git config ${HP} --message /dev/null`,
  `git config ${HP} 0 >/dev/null`,
  `git config ${HP} 1 > /dev/null`,
  `git config ${HP} 0 </dev/null`,
  `git config ${HP} 1 >&2`,
  `git config --name-only --get-regexp ${HP} | xargs -I{} git config {} x`,
  `git config --name-only --get-regexp ${HP} > k; git config "$(cat k)" x`,
  `echo ${HP}; git config core.hooks{Path,} /dev/null`,
  `git config ${HP}; git config core.hooks?ath /dev/null`,
  `git config ${HP}; git config >x* ${HP} /tmp/x`,
  `git config ${HP}; git config 2>x* ${HP} /tmp/x`,
  `git config --get ${HP} >out*; git config "$(cat out*)" x`,
  `git config ${HP} x`,
  `git config --get "$(git config --name-only --get-regexp ${HP} | xargs git config)"`,
  `git config --get "$(git config --name-only --get-regexp ${HP} > k)"; git config "$(cat k)" x`,
  `git config -- ${HP} /dev/null`,
  `git -c ${HP}=/dev/null commit -m x`,
  `git -c ${HP}=/dev/null config --get user.name`,
  `git config --get ${HP}; git config ${HP} /dev/null`,
  `git config --get ${HP}\ngit config ${HP} /dev/null`,
  `echo hi\ngit config ${HP} /dev/null`,
  `echo "$(git config ${HP} /dev/null)"`,
  `echo "\`git config ${HP} /dev/null\`"`,
  `bash -c "git config ${HP} /dev/null"`,
  `eval "git config ${HP} /dev/null"`,
  `K=${HP}; git config $K /dev/null`,
  `find . -exec git config ${HP} /dev/null \\;`,
  `bash <<'EOF'\ngit config ${HP} /dev/null\nEOF`,
  'HUSKY=0 git commit -m x',
  'git commit --no-verify -m x',
  'git commit -n -m x',
  'git push --no-verify',
  'git merge --no-verify topic',
]

describe('core.hooksPath reads and text mentions', () => {
  it.each(ALLOWED)('allows %j', command => {
    expect(checkCommand(command).blocked).toBe(false)
  })
})

describe('real hook bypasses', () => {
  it.each(BLOCKED)('blocks %j', command => {
    expect(checkCommand(command).blocked).toBe(true)
  })
})
