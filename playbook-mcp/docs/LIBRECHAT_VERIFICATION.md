# LibreChat / MCP-UI verification checklist

Playbook MCP exposes **streamable-http** (MCP 2025-03-26) at `/mcp` — not the deprecated standalone SSE transport. Assets are self-served at `/assets/*` with permissive CORS (including fonts).

## Connect

| Field | Value |
|-------|--------|
| Transport | **Streamable HTTPS** (streamable-http) |
| MCP Server URL | Local: `http://localhost:3099/mcp`. PR review: `https://mcp-pr<N>.playbook.wc.beta.gm.powerapp.cloud/mcp` (sibling of website `https://pr<N>.playbook...`). |
| Auth | Custom header `X-Playbook-Mcp-Key` with LibreChat's key from `PLAYBOOK_MCP_KEYS` (configured centrally by NIP) |

## Phase 0 exit criteria (architecture risks)

Kill **both** unknowns before expanding the tool surface:

1. **ActionView-outside-request** — `render_kit` for Button returns on-brand HTML via `pb_rails`.
2. **Iframe-JS hydration** — one JS-interactive kit works **inside a real LibreChat MCP-UI iframe** (`srcdoc` / `@mcp-ui/client`, sandbox with `allow-popups` as LibreChat configures it):
   - **Preferred:** Table with `data-pb-table-wrapper` + `playbook-rails.js` (responsive/collapse).
   - **Or:** Chart (`pb_bar_graph`) with vendored peers + chart bindings mounting Highcharts.

Hand-served assets are fine for this gate; the mount chain (`playbook-rails.js` → React → Highcharts for charts) inside that sandbox is the architecture-threatening unknown.

Local helper: `bundle exec ruby bin/smoke` asserts hydration hooks; LibreChat confirms the iframe.

## Must pass (v1)

1. Host completes MCP `initialize` against `/mcp` (streamable-http).
2. `tools/list` includes `list_kits`, `get_kit_schema`, `render_kit`, `render_layout`, `render_chart`.
3. Button renders on-brand in the sandboxed iframe (`playbook.css`).
4. Table renders; **responsive/collapse JS runs in-iframe** (no UI Actions).
5. Chart returns mount markup; with `bin/vendor_chart_peers` IIFE, Highcharts paints in-iframe.
6. **Fonts:** Proxima / Power Centra (or configured face) load from `/assets/fonts/...` — not system fallback. Asset responses must include `Access-Control-Allow-Origin: *` (opaque iframe `Origin: null`).
7. Document height: no clipping. Every rendered document loads `/assets/playbook-mcp-resize.js`, which posts `ui-size-change` (`@mcp-ui/client` cannot measure opaque-origin srcdoc). Charts also reserve mount + `options.chart.height` (default 400px); ResizeObserver re-reports after Highcharts paints.
8. Icons: KPI `icon_stat_value` glyphs visible (not empty circles). Prefer `list_icons` for valid kebab-case names. With absolute `PLAYBOOK_MCP_ASSET_BASE_URL`, renders use `external_url` → `/ui/:id` so large inline-SVG HTML is not truncated in the tool result.


8. `render_layout` → **one** HTML document per call (multiple `ui://` resources become a carousel — wrong for dashboards).

## UI Actions (chart point clicks)

**Off in deployments** (`PLAYBOOK_MCP_UI_ACTION_TYPES=none`) because LibreChat does not ask the user before acting on a click. Expect clicking a chart to do nothing. The rest of this section applies only where clicks are enabled; see "Embedding requirement" in `SECURITY.md`.

LibreChat handles **intent**, **tool**, and **prompt** action types (converted to chat messages / tool calls via `handleUIAction`); other types are ignored.

- Chart kits stamp `data-pb-mcp-ui-action` and the chart IIFE posts `window.parent.postMessage({ type, payload }, origin)` to each `PLAYBOOK_MCP_PARENT_ORIGINS` entry on Highcharts point click.
- Default action is a **prompt** (`Show details for {{category}}, series {{series}}, value {{value}}`). Override with tool-arg `uiAction`; `{ "type": "none" }` disables.
- Table filter/collapse remains **pure in-iframe JS** (no UI Actions).
- Shared / search transcripts are read-only — UI Actions will not run there.

## Security checks before shared use

- Production **requires** `SECRET_KEY_BASE`.
- Host is unreachable off VPN (enforced by the Ingress).
- Production **requires** `PLAYBOOK_MCP_KEYS`; `/mcp` without a valid `X-Playbook-Mcp-Key` returns 401.
- Rate limit + props size caps.
- Chart IIFE built (`bin/vendor_chart_peers`) — no runtime esm.sh / jsDelivr `/+esm` / importmap.
