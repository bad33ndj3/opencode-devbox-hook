# Devbox Hook for OpenCode

Automatically wraps bash/shell commands with `devbox run --` when your project uses [Devbox](https://www.jetpack.io/devbox) and you're not already inside a devbox shell or direnv.

## How It Works

The OpenCode plugin intercepts `tool.execute.before` events for `bash` and `shell` tools. If:

1. The current working directory (or any parent up to the project root) contains a `devbox.json`
2. The command is **not** already prefixed with `devbox run --`
3. The OpenCode instance is **not** running inside a devbox shell (`DEVBOX_SHELL_ENABLED`) or direnv (`DIRENV_DIR` / `DIRENV_FILE` / `DIRENV_WATCHES`)
4. The command is not a shell builtin (e.g. `cd`, `export`, `exit`) or compound command (`&&`, `||`, `;`, pipes)

…then the command is transparently rewritten:

```
git status    →    devbox run -- git status
cargo test    →    devbox run -- cargo test
```

## Installation

### OpenCode Plugin (Global)

```bash
./install.sh
```

This copies `hooks/opencode/devbox.ts` to `~/.config/opencode/plugins/devbox.ts`.

Restart OpenCode after installation.

## Scope Safety

When searching for `devbox.json`, the plugin walks up from the current working directory but **stops at `.git`** to avoid escaping the project/workspace scope.

## Excluded Commands

The following are never wrapped to avoid broken semantics or unnecessary overhead:

- Shell builtins: `cd`, `pwd`, `echo`, `export`, `unset`, `alias`, `source`, `history`, `exit`, `set`, `umask`, `true`, `false`, `pushd`, `popd`, `dirs`, `jobs`, `fg`, `bg`, `wait`, `kill`
- Already prefixed: `devbox run -- ...`
- Compound commands containing `&&`, `||`, `;`, `|`, command substitution, or heredocs
- Pure variable assignments without a command (e.g. `FOO=bar`)

## Inspiration

Based on the [RTK OpenCode hook](https://github.com/rtk-ai/rtk) pattern.
