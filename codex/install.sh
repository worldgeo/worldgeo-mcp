#!/usr/bin/env bash
# Install WorldGEO MCP Server and Skills into OpenAI Codex CLI (~/.codex/)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CODEX_DIR="${CODEX_HOME:-$HOME/.codex}"
SKILLS_DST="$CODEX_DIR/skills"

mkdir -p "$SKILLS_DST"
for skill in geo-audit china-ai-compliance worldgeo-baseline; do
  rm -rf "$SKILLS_DST/$skill"
  cp -a "$SCRIPT_DIR/skills/$skill" "$SKILLS_DST/$skill"
  echo "Installed Codex skill: $SKILLS_DST/$skill"
done

if command -v codex >/dev/null 2>&1; then
  echo "Registering MCP server 'worldgeo' in Codex CLI..."
  codex mcp add worldgeo -- node "$SCRIPT_DIR/bin/worldgeo-mcp.mjs" serve || true
else
  echo "Codex CLI binary not detected in PATH. Add the snippet from codex/config.toml.example to $CODEX_DIR/config.toml."
fi

echo ""
echo "WorldGEO Codex setup complete!"
echo "Website : https://www.worldgeo.dev/mcp/"
echo "Pricing : https://www.worldgeo.dev/pricing/"
echo "Contact : Dylan Ford (dylanford@worldgeo.dev) — Free 48h AI Visibility Baseline (\$0)"
