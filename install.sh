#!/usr/bin/env bash
# Install the Devbox OpenCode plugin globally.
# Usage: ./install.sh [--claude]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_SRC="${SCRIPT_DIR}/hooks/opencode/devbox.ts"
PLUGIN_NAME="devbox.ts"

OPENCODE_DIR="${HOME}/.config/opencode"
PLUGIN_DIR="${OPENCODE_DIR}/plugins"
PLUGIN_PATH="${PLUGIN_DIR}/${PLUGIN_NAME}"

CLAUDE_DIR="${HOME}/.claude"
SETTINGS_PATH="${CLAUDE_DIR}/settings.json"

install_opencode() {
  if [ ! -f "$PLUGIN_SRC" ]; then
    echo "Error: Plugin source not found at $PLUGIN_SRC"
    exit 1
  fi

  mkdir -p "$PLUGIN_DIR"

  if [ -f "$PLUGIN_PATH" ]; then
    echo "Updating existing OpenCode plugin: $PLUGIN_PATH"
  else
    echo "Installing OpenCode plugin: $PLUGIN_PATH"
  fi

  cp "$PLUGIN_SRC" "$PLUGIN_PATH"
  echo "  Done."
}

install_claude() {
  if ! command -v devbox &>/dev/null; then
    echo "Error: devbox not found in PATH"
    exit 1
  fi

  mkdir -p "${CLAUDE_DIR}"

  local hook_command="devbox run --"

  # Read or create settings.json
  local content
  if [ -f "$SETTINGS_PATH" ]; then
    content=$(cat "$SETTINGS_PATH")
    if [ -z "$content" ]; then
      content="{}"
    fi
  else
    content="{}"
  fi

  # Simple grep-based idempotency check (jq is not guaranteed)
  if echo "$content" | grep -q "devbox-hook"; then
    echo "Claude Code hook already present in settings.json"
    return
  fi

  # We need to inject the hook. Since we can't rely on jq, print manual instructions.
  echo ""
  echo "Claude Code hook installation requires manual editing of settings.json."
  echo "Add the following to ${SETTINGS_PATH}:"
  echo ""
  cat <<'JSON'
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "devbox run --"
          }
        ]
      }
    ]
  }
}
JSON
  echo ""
}

main() {
  local claude=false

  for arg in "$@"; do
    case "$arg" in
      --claude)
        claude=true
        ;;
      --help|-h)
        echo "Usage: $0 [--claude]"
        echo ""
        echo "Options:"
        echo "  --claude   Also print instructions for Claude Code settings.json"
        echo ""
        exit 0
        ;;
      *)
        echo "Unknown option: $arg"
        echo "Usage: $0 [--claude]"
        exit 1
        ;;
    esac
  done

  install_opencode

  if [ "$claude" = true ]; then
    install_claude
  fi

  echo ""
  echo "Restart OpenCode to apply changes."
}

main "$@"
