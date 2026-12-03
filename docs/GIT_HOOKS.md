# Git Hooks

Playbook runs local commit checks with **Husky only**. Overcommit was removed; do not add a `.overcommit.yml` or install Overcommit in this repo.

Husky installs itself on `yarn install` (the root `prepare` script runs `husky install`, which sets `core.hooksPath` to `.husky/`). There is nothing else to set up.

## What runs on commit

[`.husky/pre-commit`](../.husky/pre-commit) runs these in order and stops at the first failure:

| Check | Script | Runs when |
|-------|--------|-----------|
| Merge conflict markers, broken symlinks, paths that differ only by case | [`.git-hooks/pre_commit/verify_staged_files.sh`](../.git-hooks/pre_commit/verify_staged_files.sh) | Any file is staged |
| ESLint and RuboCop | `yarn lint-staged` (config in the root `package.json`) | Staged `.js/.jsx/.ts/.tsx` and `.rb` files |
| External runtime dependencies | [`playbook/scripts/check-external-runtime-deps.js`](../playbook/scripts/check-external-runtime-deps.js) | Every commit ([details](EXTERNAL_RUNTIME_DEPS.md)) |
| Generated tokens (`colors.json`) in sync | [`.git-hooks/pre_commit/verify_tokens.sh`](../.git-hooks/pre_commit/verify_tokens.sh) | Token SCSS or `types/colors.ts` staged |
| Generated docs metadata in sync | [`.git-hooks/pre_commit/verify_docs_metadata.sh`](../.git-hooks/pre_commit/verify_docs_metadata.sh) | Kit, global prop, playground, or form metadata sources staged ([details](AI_METADATA.md#keeping-schemas-in-sync)) |

The token and metadata checks regenerate files. If they fail, stage the regenerated files and commit again.

Git itself already refuses commits with an empty author name or an empty message, so there are no hooks for those.

## Adding a check

1. Put the logic in a script under `.git-hooks/pre_commit/` (or a `yarn` script). Have it check `git diff --cached --name-only` and exit 0 early when nothing relevant is staged, so unrelated commits stay fast.
2. Call it from `.husky/pre-commit`. Put cheap checks before slow ones.
3. Document it in the table above.

## Hooks are not enforcement

Anyone can skip hooks with `git commit --no-verify`, and hooks only run on machines that ran `yarn install`. Checks that must never be bypassed also need to run in CI (`playbook/bin/build`, the Vite build, or a GitHub workflow).
