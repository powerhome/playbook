#!/bin/bash

# Pre-commit hook (Husky): verify generated token JSON files are in sync.
#
# Runs when playbook token SCSS or types (e.g. colors.ts) are staged. Regenerates
# token JSONs via yarn generate:tokens and fails if any generated file changed.
#
# Currently: only colors.json. When adding typography, spacing, etc., extend the
# staged-file pattern below and compare each generated file (e.g. typography.json),
# listing all that need staging in the failure message.

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR" || exit 1

# Only run when staged files can affect generated tokens.
if ! git diff --cached --name-only | grep -Eq '^playbook/app/pb_kits/playbook/(tokens/.+\.scss|types/colors\.ts)$'; then
  exit 0
fi

cd playbook || exit 1

BEFORE=$(cat lib/playbook/tokens/colors.json 2>/dev/null || echo "")

echo "Verifying generated tokens (colors.json)..."
if ! yarn generate:tokens --silent >/dev/null; then
  echo ""
  echo "❌ Token generation failed!"
  echo ""
  echo "Fix the generator error above, then retry your commit."
  echo "You can also run: cd playbook && yarn generate:tokens"
  echo ""
  exit 1
fi

AFTER=$(cat lib/playbook/tokens/colors.json 2>/dev/null || echo "")

if [ "$BEFORE" != "$AFTER" ]; then
  echo ""
  echo "❌ lib/playbook/tokens/colors.json is out of sync with token sources!"
  echo ""
  echo "Token files were changed but the generated JSON wasn't regenerated."
  echo "The file has been updated. Please stage it:"
  echo ""
  echo "  git add playbook/lib/playbook/tokens/colors.json"
  echo ""
  exit 1
fi

exit 0
