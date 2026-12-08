#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_ZIP="${1:-$SCRIPT_DIR/../promptshare-openai-plugin.zip}"

rm -f "$OUT_ZIP"
(
  cd "$SCRIPT_DIR"
  zip -r -X "$OUT_ZIP" plugin.json mcp.json assets skills -x "*.DS_Store" "*__MACOSX*"
)

echo "Built $OUT_ZIP"
unzip -l "$OUT_ZIP"
