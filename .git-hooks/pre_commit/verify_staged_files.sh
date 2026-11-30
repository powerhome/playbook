#!/bin/bash
# Pre-commit hook (Husky): block merge conflict markers, broken symlinks, and
# paths that differ only by letter case (they collide on macOS and Windows).
# Ported from Overcommit's built-in MergeConflicts, BrokenSymlinks, and
# CaseConflicts hooks. Only checks staged files.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

STAGED="$(git diff --cached --name-only --diff-filter=ACMR)"
if [ -z "$STAGED" ]; then
  exit 0
fi

FAILED=0

# Conflict markers in the staged content (not the working tree). Only the opening
# marker, like Overcommit, since ======= is also a Markdown heading underline.
CONFLICTS="$(git diff --cached --name-only -z --diff-filter=ACMR \
  | xargs -0 git grep --cached -I -n -E '^<<<<<<<[ 	]' -- 2>/dev/null || true)"
if [ -n "$CONFLICTS" ]; then
  echo ""
  echo "❌ Merge conflict markers in staged files:"
  echo "$CONFLICTS" | sed 's/^/  /'
  FAILED=1
fi

BROKEN=""
while IFS= read -r -d '' file; do
  if [ -L "$file" ] && [ ! -e "$file" ]; then
    BROKEN+="  $file"$'\n'
  fi
done < <(git diff --cached --name-only -z --diff-filter=ACMR)
if [ -n "$BROKEN" ]; then
  echo ""
  echo "❌ Broken symlinks (target does not exist):"
  printf '%s' "$BROKEN"
  FAILED=1
fi

CASE_CONFLICTS="$(awk '
  NR == FNR { staged[tolower($0)] = 1; next }
  { key = tolower($0); count[key]++; paths[key] = paths[key] "  " $0 "\n" }
  END { for (key in count) if (count[key] > 1 && (key in staged)) printf "%s", paths[key] }
' <(printf '%s\n' "$STAGED") <(git ls-files))"
if [ -n "$CASE_CONFLICTS" ]; then
  echo ""
  echo "❌ Paths that differ only by letter case (they collide on case-insensitive file systems):"
  printf '%s' "$CASE_CONFLICTS"
  FAILED=1
fi

if [ "$FAILED" -ne 0 ]; then
  echo ""
  echo "Fix the files above, stage them, and commit again."
  echo ""
fi

exit "$FAILED"
