#!/usr/bin/env bash
set -euo pipefail

# Commits and pushes pending Git changes in safe batches (default: 100 files per batch)
# Usage: bash scripts/push-in-batches.sh [batch_size]
# Run this from a local clone, terminal, or GitHub Codespace where .git is present.

BATCH_SIZE="${1:-100}"
if ! [[ "$BATCH_SIZE" =~ ^[0-9]+$ ]] || [ "$BATCH_SIZE" -lt 1 ]; then
  echo "Batch size must be a positive integer (got: $BATCH_SIZE)"
  exit 1
fi

if [ ! -d .git ]; then
  echo "No .git directory found here. Run this script from a local clone of your GitHub repository."
  exit 1
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$BRANCH" = "HEAD" ]; then
  echo "Detached HEAD state detected. Checkout a branch (e.g. main) first."
  exit 1
fi

BATCH_NUM=1
while true; do
  mapfile -d '' -t FILES < <(
    git status --porcelain=v1 -z -uall \
      | while IFS= read -r -d '' entry; do
          status="${entry:0:2}"
          path="${entry:3}"
          # For renames/copies (R/C), skip the old path field that immediately follows
          if [[ "$status" == R* || "$status" == C* ]]; then
            IFS= read -r -d '' _old_path || true
          fi
          printf '%s\0' "$path"
        done \
      | head -z -n "$BATCH_SIZE"
  )

  COUNT="${#FILES[@]}"
  if [ "$COUNT" -eq 0 ]; then
    echo "All pending changes have been committed and pushed."
    break
  fi

  echo "=== Batch $BATCH_NUM ($COUNT files) ==="
  git add -A -- "${FILES[@]}"
  git commit -m "Sync workspace batch $BATCH_NUM ($COUNT files)"
  git push origin "$BRANCH"
  BATCH_NUM=$((BATCH_NUM + 1))
done
