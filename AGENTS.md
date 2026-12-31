# Agent instructions — Playbook maintainers

This repository is the **Playbook design system** (kit source + docs website), not a consuming app.

Consumer-facing rule/skill drafts (for apps that import `playbook-ui`) live in [`docs/ai/consumer/`](docs/ai/consumer/) and are **not** applied here.

## Repo layout

| Path | Role |
|------|------|
| `playbook/` | Kit source (React + Rails gem), schemas, playground overrides |
| `playbook-website/` | Docs site, menu.yml, playground UI |
| `playbook-mcp/` | Hosted MCP-UI render server (Rails, `dist/ai`) |
| `docs/` | Contributor docs (AI metadata, playground, global props, global event props) |
| `.cursor/rules/` | Cursor project rules (also useful as reference for other agents) |
| `.cursor/skills/` | Cursor project skills for common maintainer workflows |

## Non-negotiables

1. **Know which package you are in** — `playbook/` vs `playbook-website/` vs `playbook-mcp/` vs repo root.
2. **Prefer** `yarn generate:docs-metadata` **from the repo root** after changing kit props, global props, global event props, tokens, or playground overrides.
3. **Never hand-edit generated files** — they are overwritten by generate/build and pre-commit:
   - `playbook/app/pb_kits/playbook/pb_*/kit.schema.json`
   - `playbook/app/pb_kits/playbook/pb_*/docs/_playground.json`
   - `playbook/app/pb_kits/playbook/utilities/global-props.schema.json`
   - `playbook/app/pb_kits/playbook/utilities/global-event-props.schema.json`
   - `playbook-website/.../AvailableProps/globalPropsValues.ts`
   - `playbook-website/.../AvailableProps/globalEventPropsValues.ts`
   - `playbook/dist/ai/**`
4. **Playground source of truth** is `docs/_playground.overrides.json` per kit — edit that, then regenerate.
5. **Do not install packages** into consuming apps from this repo’s AI guidance; that rule is for consumers. Here, follow normal workspace yarn flows when adding deps intentionally.
6. **No external runtime dependencies in kits** — never load scripts, styles, or data from a CDN or other third-party host (`import('https://…')`, `<script src>`, remote `@import`, hard-coded fetch hosts). Install the package and let Vite bundle it; `import()` of a package still gives a lazy chunk. Run `yarn check:external-deps` (also runs in pre-commit, CI, and every `vite build`). Exceptions need a reviewed entry in `playbook/config/external-runtime-deps.json`; see [`docs/EXTERNAL_RUNTIME_DEPS.md`](docs/EXTERNAL_RUNTIME_DEPS.md).

## Code change hygiene (rules)

Keep rules lean — general quality only. Workflow detail lives in skills + `docs/`. The MCP rule is glob-scoped (`playbook-mcp/**`); the others always apply.

| Topic | Rule |
|-------|------|
| Repo orientation | [`.cursor/rules/playbook-repo.mdc`](.cursor/rules/playbook-repo.mdc) — packages, generated files, regenerate |
| Playbook MCP | [`.cursor/rules/playbook-mcp.mdc`](.cursor/rules/playbook-mcp.mdc) — render server, schemas, client instructions |
| Minimal diffs | [`.cursor/rules/minimal-diffs.mdc`](.cursor/rules/minimal-diffs.mdc) — no drive-by formatting |
| Readable code | [`.cursor/rules/readable-code.mdc`](.cursor/rules/readable-code.mdc) — less code, reuse, clear names, performance, no DS regressions |
| PRs / commits | [`.cursor/rules/pr-hygiene.mdc`](.cursor/rules/pr-hygiene.mdc) — tests, PR titles, and labels |

Pre-commit checks run through **Husky only** ([`.husky/pre-commit`](.husky/pre-commit)); there is no Overcommit. Add new commit checks there, not in a `.overcommit.yml`. See [`docs/GIT_HOOKS.md`](docs/GIT_HOOKS.md).

Formatting is **ESLint + RuboCop** (no Prettier). PR expectations: [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md).

When creating or updating a PR title, follow the [Playbook PR title requirements](docs/PR_TITLES.md). Use a Conventional Commit title and put the Runway key at the end when the PR has one.
Changelog categories come from the PR title. Start the description with `New Kit` or `Deprecated` when appropriate, and use `!` for breaking changes.

## Where to look

| Task | Read first |
|------|------------|
| Regenerate metadata | Skill [`.cursor/skills/docs-metadata/`](.cursor/skills/docs-metadata/) · [`docs/AI_METADATA.md`](docs/AI_METADATA.md) |
| Playground overrides | Skill [`.cursor/skills/kit-playground/`](.cursor/skills/kit-playground/) · [`docs/PLAYGROUND_CONFIG.md`](docs/PLAYGROUND_CONFIG.md) |
| New global prop | Skill [`.cursor/skills/add-global-prop/`](.cursor/skills/add-global-prop/) · [`docs/ADDING_GLOBAL_PROPS.md`](docs/ADDING_GLOBAL_PROPS.md) |
| New global event prop | Skill [`.cursor/skills/add-global-event-prop/`](.cursor/skills/add-global-event-prop/) · [`docs/ADDING_GLOBAL_EVENT_PROPS.md`](docs/ADDING_GLOBAL_EVENT_PROPS.md) |
| Advanced Table docs | [`docs/ADVANCED_TABLE_DOCS.md`](docs/ADVANCED_TABLE_DOCS.md) |
| Deprecation warnings | [`docs/DEPRECATION_WARNINGS.md`](docs/DEPRECATION_WARNINGS.md) |
| Kit status in menu | [`docs/PLATFORM_SPECIFIC_STATUS.md`](docs/PLATFORM_SPECIFIC_STATUS.md) |
| Changelog generator | [`docs/CHANGELOG_GENERATOR.md`](docs/CHANGELOG_GENERATOR.md) |
| MCP render server | [`.cursor/rules/playbook-mcp.mdc`](.cursor/rules/playbook-mcp.mdc) · [`playbook-mcp/README.md`](playbook-mcp/README.md) |
| Stable releases (release-please) | [`docs/RELEASING.md`](docs/RELEASING.md) |
| External runtime dependencies (CDNs, CSP) | [`docs/EXTERNAL_RUNTIME_DEPS.md`](docs/EXTERNAL_RUNTIME_DEPS.md) |
| Pre-commit hooks (Husky) | [`docs/GIT_HOOKS.md`](docs/GIT_HOOKS.md) |

## Cursor-specific paths

- Rules (always-on hygiene): [`.cursor/rules/`](.cursor/rules/)
- Skills (task workflows): [`.cursor/skills/`](.cursor/skills/)

Other agents: treat this file as the entry point; follow the same docs and the rule/skill content under `.cursor/` even if your tool does not auto-load them.
