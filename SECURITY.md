# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability within the design system or its hosted services, **do not open a public GitHub issue**. Report it privately through GitHub's private vulnerability reporting: [open a draft security advisory](https://github.com/powerhome/playbook/security/advisories/new). All security vulnerabilities will be promptly addressed.

## Supported Versions

Only the latest version of the design system is supported.
For the latest version, go [here](https://github.com/powerhome/playbook/blob/master/playbook/lib/playbook/version.rb#L5).

## Updates and Upgrades

It is important to regularly update and upgrade the design system to ensure that it is up-to-date with the latest security patches.

## Hosted service: playbook-mcp

`playbook-mcp` is a network-reachable MCP-UI render server. It is in scope for this security policy in addition to the `playbook_ui` library.

### Production requirements (fail closed)

- `SECRET_KEY_BASE` must be set (no committed default in production).
- `PLAYBOOK_MCP_KEYS` must be set: one `consumer:key` pair per calling system (comma-separated). Production refuses to boot without it.

### Controls

- Network exposure is enforced by the Ingress, not in-app. `playbook-mcp` has its own Traefik Ingresses (`playbook-mcp-traefik`, plus `playbook-mcp-traefik-ui` for `/ui/`), separate from the website's. It stays on the cluster's default VPN scope in every environment and does not set Traefik `https-public` (the website sets that in production to be reachable off VPN). There is no application IP allowlist.
- Rate limiting (`PLAYBOOK_MCP_RATE_LIMIT_MAX`, `PLAYBOOK_MCP_RATE_LIMIT_WINDOW`) — per consumer key, per process.
- `/mcp` request bodies over `PLAYBOOK_MCP_MAX_BODY_BYTES` (256 KiB) get a 413 before anything parses them.
- Input size caps (`PLAYBOOK_MCP_MAX_PROPS_BYTES`), applied to a `render_layout` call's combined items, plus a layout item cap (`PLAYBOOK_MCP_MAX_LAYOUT_ITEMS`).
- Kit names resolved only through Playbook `KitResolver` + `dist/ai` schema validation.
- Prop values are checked beyond their top-level type: every number prop is capped (±1000 by default, larger only for named display values such as `value`), non-finite numbers are rejected, string props may not contain HTML markup (some kits embed props in inline `<script>` JSON), element-id props (`id`, `*Id`) may not be bare JavaScript identifiers (they would shadow page globals such as `window.ComponentRegistry`), and array/object props are limited in nesting depth and may not contain markup either (chart kits' Highcharts `options` excepted; see below).
- HTML `children` allowed only for composition kits (`table`, `card`, etc.) and sanitized with a SafeList (no scripts / event handlers / `id`).
- Links (`<a>` / `<area>`, including SVG `xlink:href`) in a rendered document keep their text but lose `href` (and `target` / `rel` / `ping` / `download`); documents are parsed as HTML5, as a browser would, so attribute tricks cannot hide an `href`, and the CSP sets `form-action 'none'`. (A new tab is no option: hosts sandbox the iframe without `allow-popups`.) Chart options lose `href` / `url` keys and `<a>` tags, and the chart bundle limits Highcharts to in-page `#` references, so nothing navigates the render iframe to another page.
- Chart `options` are scrubbed of Highcharts HTML/JS sinks (`useHTML`, `*formatter`, `events`, etc.) and prototype-polluting keys, and chart kits always render in strict mode (`sanitize_options: true`, an allowlist of presentation and data keys).
- Chart click follow-ups are **declarative** `uiAction` templates posted via `postMessage`; the server's resolved action is the only one a chart mount carries, and user-supplied Highcharts event functions are not accepted. `PLAYBOOK_MCP_UI_ACTION_TYPES` sets which types are allowed. Deployments set `none`: clicks are off (see "Embedding requirement" below). When `tool` is allowed, it may only name this server's own tools (`render_kit`, `render_layout`, `render_chart`, `get_kit_schema`).
- Iframe scripts `postMessage` only to the host origins in `PLAYBOOK_MCP_PARENT_ORIGINS` (stamped on each document), and `/ui/:id` sends `frame-ancestors` with the same list. Production refuses to boot without it; unset means any parent, for local hosts only.
- Generated MCP-UI documents set a Content-Security-Policy; chart peers are self-hosted under `/assets/vendor` (run `bin/vendor_chart_peers`), not third-party CDNs at runtime.
- Static assets are path-allowlisted under gem `dist/` / `fonts/` + vendored chart peers, with permissive CORS (`Access-Control-Allow-Origin: *`) so opaque-origin sandboxed iframes can load web fonts.
- Per-consumer shared secrets: every `/mcp` request must send a configured key in `X-Playbook-Mcp-Key` (compared in constant time). Each consumer has its own key, so one can be rotated or revoked without breaking the others.
- Transport is streamable-http only (deprecated standalone SSE is not used).
- Every `/mcp` request writes one structured log line (`mcp_call`, or `mcp_unauthorized` for 401s): consumer, JSON-RPC method, tool name, HTTP status and duration. Arguments and key values are never logged.

### Embedding requirement: confirm before acting on a click

This applies to **any host that embeds a render**. A host may have click actions enabled only if it asks the user before it submits a prompt or runs a tool that came from an iframe. A host that does not ask gets renders with clicks turned off (`PLAYBOOK_MCP_UI_ACTION_TYPES=none`). Charts still render without clicks.

Chart data flows into the click's prompt text, so a host that submits it without asking gives untrusted data a path to the model (indirect prompt injection), and the model may then call any tool it has. Only the host can close this: the server's tool allowlist limits what a chart asks for, not what the model does next.

| Host | Asks the user first? | Clicks |
|------|----------------------|--------|
| LibreChat | No (confirmed by NIP, December 2026) | Off |

The setting covers a whole deployment, not one consumer, so clicks stay off while any host using that deployment does not ask. Once every one does (for example LibreChat with a confirmation step or its "MCP Apps" mode, or the Nitro host proposed in powerhome/nexus#1333), clicks can be turned on without another SWORD review: change the setting and update this table.

### Data that passes through

Callers send chart series, table contents, and other kit props/children. The server only renders them: it reads no Power data, changes nothing outside the request, and persists nothing beyond short-lived renders in process memory. Tool props and children are never logged.

### Rendered UI links (`/ui/:id`)

Browser iframes cannot send the consumer key, so `/ui/:id` is reachable by whoever holds the link. It is protected by:

- 144-bit random ids and a 15-minute expiry (`PLAYBOOK_MCP_RENDER_TTL_SECONDS`). LibreChat stores these links in conversations, including shared ones, which is why the expiry is short.
- `Referrer-Policy: no-referrer` and `Cache-Control: private, no-store`.
- Ids are masked in request logs (`/ui/[FILTERED]`).
- Traefik access logs keep full paths and ship to the platform OpenSearch, so `/ui/` has its own Ingress (`playbook-mcp-traefik-ui`) with `router.observability.accesslogs: "false"`. Status and timing for those requests come from the app's request log instead, where the id is masked.
- `frame-ancestors` limited to `PLAYBOOK_MCP_PARENT_ORIGINS`.

A render call can pass `resourceType: "raw_html"` to get the document inline instead of a `/ui/:id` link (some hosts only render inline HTML); `PLAYBOOK_MCP_RESOURCE_TYPE` sets the default.

### When this model stops being enough

Shared secrets are sufficient only while the server stays a stateless renderer on the VPN. Switch to NitroID OAuth (MCP authorization spec, as the Nexus MCP gateway does) before exposing it to the internet, adding a tool that reads Power data, persisting anything for a user, or acting on a user's behalf.

### Consumers and keys

| Consumer | Holder |
|----------|--------|
| `librechat` | NIP (configured centrally in LibreChat; end users never see the key) |
| `dw_agent` | Data-warehouse agent owners |

Staging/production keys live in sops-encrypted `playbook-mcp/config/deploy/<env>/secrets.yaml` (`consumerKeys`). To rotate or revoke a consumer, change or remove only its entry and redeploy.

Report MCP service issues the same way as design-system vulnerabilities (private vulnerability reporting, not a public issue), and include the service version from `GET /health` when possible.
