import type { Plugin } from "@opencode-ai/plugin"
import * as fs from "node:fs"
import * as path from "node:path"

// Devbox OpenCode Plugin
// Automatically prefixes bash/shell commands with `devbox run --` when:
// 1. The current project contains a devbox.json
// 2. The command is not already prefixed
// 3. The OpenCode instance is not already inside a devbox shell or direnv

const EXCLUDED_PREFIXES = [
  "devbox ",
  "cd ",
  "pwd",
  "echo ",
  "export ",
  "unset ",
  "alias ",
  "unalias ",
  "source ",
  ". ",
  "history",
  "fg",
  "bg",
  "jobs",
  "kill ",
  "exit",
  "shopt ",
  "set ",
  "umask ",
  "wait",
  "true",
  "false",
  "popd",
  "pushd",
  "dirs",
]

// Shell metacharacters that indicate compound / pipeline commands.
// Wrapping these naively with `devbox run --` would change semantics
// because only the first subcommand would run inside devbox.
const SHELL_METACHARS = /[;&|]|`|\$\(|\$\{|<\(|>\(|\n|\r/

function isExcluded(command: string): boolean {
  const trimmed = command.trim()
  for (const prefix of EXCLUDED_PREFIXES) {
    if (trimmed.startsWith(prefix)) return true
  }
  // Pure assignment (e.g. FOO=bar) with no command
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(trimmed) && !trimmed.includes(" ")) {
    return true
  }
  // Compound / pipeline commands — wrapping changes semantics
  if (SHELL_METACHARS.test(trimmed)) {
    return true
  }
  return false
}

/**
 * Walk up from startDir looking for devbox.json.
 * Stop at .git directories to avoid escaping the project scope.
 */
function findDevboxJson(startDir: string): string | null {
  let current = path.resolve(startDir)
  const root = path.parse(current).root

  while (current !== root) {
    const devboxPath = path.join(current, "devbox.json")
    try {
      fs.accessSync(devboxPath, fs.constants.F_OK)
      return devboxPath
    } catch {
      // not found here
    }

    // Stop at project boundary
    try {
      const gitPath = path.join(current, ".git")
      const stat = fs.statSync(gitPath)
      if (stat.isDirectory() || stat.isFile()) {
        return null
      }
    } catch {
      // .git doesn't exist here, keep walking
    }

    const parent = path.dirname(current)
    if (parent === current) break
    current = parent
  }
  return null
}

function isInsideDevboxShell(): boolean {
  return !!process.env.DEVBOX_SHELL_ENABLED
}

function isInsideDirenv(): boolean {
  return !!(
    process.env.DIRENV_DIR ||
    process.env.DIRENV_FILE ||
    process.env.DIRENV_WATCHES
  )
}

function alreadyPrefixed(command: string): boolean {
  return command.trim().startsWith("devbox run -- ")
}

function tryWrap(command: string): string | null {
  if (alreadyPrefixed(command)) return null
  if (isExcluded(command)) return null
  if (isInsideDevboxShell()) return null
  if (isInsideDirenv()) return null

  const devboxPath = findDevboxJson(process.cwd())
  if (!devboxPath) return null

  return `devbox run -- ${command}`
}

export const DevboxOpenCodePlugin: Plugin = async ({ $ }) => {
  try {
    await $`which devbox`.quiet()
  } catch {
    console.warn("[devbox] devbox binary not found in PATH — plugin disabled")
    return {}
  }

  return {
    "tool.execute.before": async (input, output) => {
      const tool = String(input?.tool ?? "").toLowerCase()
      if (tool !== "bash" && tool !== "shell") return

      const args = output?.args
      if (!args || typeof args !== "object") return

      const command = (args as Record<string, unknown>).command
      if (typeof command !== "string" || !command) return

      const wrapped = tryWrap(command)
      if (wrapped && wrapped !== command) {
        ;(args as Record<string, unknown>).command = wrapped
      }
    },
  }
}
