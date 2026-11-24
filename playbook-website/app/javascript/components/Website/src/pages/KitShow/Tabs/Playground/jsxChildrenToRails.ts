// Keep in sync with COMPONENT_KITS in app/services/playground/jsx_children_renderer.rb.
const COMPONENT_KITS: Record<string, string> = {
  Caption: "caption",
  Body: "body",
  Button: "button",
  Title: "title",
  Badge: "badge",
  Icon: "icon",
  FlexItem: "flex/flex_item",
  Card: "card",
  Image: "image",
  Currency: "currency",
  TitleDetail: "title_detail",
  BreadCrumbItem: "bread_crumbs/bread_crumb_item",
  "Layout.Side": "layout/sidebar",
  "Layout.Body": "layout/body",
  "Layout.Header": "layout/header",
  "Layout.Footer": "layout/footer",
  "Layout.Item": "layout/item",
  ListItem: "list/item",
  Nav: "nav",
  NavItem: "nav/item",
  "Table.Head": "table/table_head",
  "Table.Body": "table/table_body",
  "Table.Row": "table/table_row",
  "Table.Header": "table/table_header",
  "Table.Cell": "table/table_cell",
  "Timeline.Item": "timeline/item",
};

// React prop name => Rails prop name, per Rails kit (after snake_case). `null`
// drops the prop. Keep in sync with RAILS_PROP_RENAMES in jsx_children_renderer.rb.
const RAILS_PROP_RENAMES: Record<string, Record<string, string | null>> = {
  "bread_crumbs/bread_crumb_item": { href: "link", component: null },
  "table/table_head": { header_style: null },
  "table/table_row": { header_style: null },
  "table/table_header": { col_span: "colspan" },
  "table/table_cell": { col_span: "colspan" },
};

const CAPTION_FALLBACK_CLASS = "pb_caption_kit_md";
const TAG_NAME = "[A-Z][A-Za-z0-9]*(?:\\.[A-Z][A-Za-z0-9]*)*";
const SELF_CLOSING_TAG = new RegExp(`^<(${TAG_NAME})(\\s[^>]*)?\\s*\\/>`);
const OPEN_TAG = new RegExp(`^<(${TAG_NAME})(\\s[^>]*)?>`);
const ISO_DATE_PREFIX = /^(\d{4}-\d{2}-\d{2})(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/** A Ruby expression emitted as-is in generated ERB (e.g. `Date.parse("2026-04-09")`). */
interface RubyExpression {
  rubyExpression: string;
}

const isRubyExpression = (value: unknown): value is RubyExpression =>
  typeof value === "object" && value !== null && "rubyExpression" in value;

/**
 * Double-quoted Ruby string literal. JSON escapes are valid Ruby escapes; `#{`,
 * `#$`, and `#@` are escaped so copied ERB never interpolates typed text.
 */
export function rubyString(value: string): string {
  return JSON.stringify(value).replace(/#(?=[{$@])/g, "\\#");
}

/** Rails kit path for a JSX child component name (e.g. `NavItem` → `nav/item`). */
export function railsKitForComponent(name: string): string | undefined {
  return COMPONENT_KITS[name];
}

type JsxSegment =
  | { type: "self_closing"; name: string; attrs: string }
  | { type: "block"; name: string; attrs: string; content: string }
  | { type: "text"; content: string };

function formatRailsPropName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/-/g, "_")
    .toLowerCase();
}

function coerceJsxValue(value: string): string | number | boolean | RubyExpression {
  const trimmed = value.trim();
  // new Date("2026-04-09T15:30:00.000Z") => Date.parse("2026-04-09"); Rails Timeline items take a Date.
  const isoDate = trimmed.match(/^new Date\(\s*['"]([^'"]+)['"]\s*\)$/)?.[1]?.match(ISO_DATE_PREFIX);
  if (isoDate) return { rubyExpression: `Date.parse(${JSON.stringify(isoDate[1])})` };
  const quoted = trimmed.match(/^['"](.*)['"]$/);
  if (quoted) return quoted[1];
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed);
  if (trimmed === "true" || trimmed === "false") return trimmed === "true";
  return trimmed;
}

function parseJsxAttrs(attrString: string): Record<string, unknown> {
  const props: Record<string, unknown> = {};

  attrString.replace(/([\w]+)="([^"]*)"/g, (_, name, value) => {
    props[formatRailsPropName(name)] = value;
    return "";
  });

  attrString.replace(/([\w]+)=\{([^}]*)\}/g, (_, name, value) => {
    props[formatRailsPropName(name)] = coerceJsxValue(value);
    return "";
  });

  // Strip name="..." / name={...} so words inside values (e.g. text="A dark caption")
  // are not treated as bare boolean props.
  const remainder = attrString
    .replace(/\w+="[^"]*"/g, " ")
    .replace(/\w+=\{[^}]*\}/g, " ");

  remainder
    .split(/\s+/)
    .filter((name) => /^[a-zA-Z]\w*$/.test(name))
    .forEach((name) => {
      const snake = formatRailsPropName(name);
      if (!(snake in props)) props[snake] = true;
    });

  return props;
}

function renameRailsProps(kit: string, props: Record<string, unknown>): Record<string, unknown> {
  const renames = RAILS_PROP_RENAMES[kit];
  if (!renames) return props;

  const renamed: Record<string, unknown> = {};
  Object.entries(props).forEach(([name, value]) => {
    const target = name in renames ? renames[name] : name;
    if (target) renamed[target] = value;
  });
  return renamed;
}

function formatRubyProps(props: Record<string, unknown>): string {
  const entries = Object.entries(props).filter(([, value]) => value !== undefined && value !== "");
  if (entries.length === 0) return "";

  const inner = entries
    .map(([key, value]) => {
      if (typeof value === "boolean") return `${key}: ${value}`;
      if (typeof value === "number") return `${key}: ${value}`;
      if (isRubyExpression(value)) return `${key}: ${value.rubyExpression}`;
      return `${key}: ${rubyString(String(value))}`;
    })
    .join(", ");

  return `props: { ${inner} }`;
}

export function extractJsxText(content: string): string {
  const text = content.trim();
  const jsxQuoted = text.match(/^\{'([^']*)'\}$/);
  if (jsxQuoted) return jsxQuoted[1];
  const jsxDoubleQuoted = text.match(/^\{"([^"]*)"\}$/);
  if (jsxDoubleQuoted) return jsxDoubleQuoted[1];
  return text;
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Matches <Name ...>...</Name>, counting nested <Name> tags so a Nav inside a
// NavItem (or a Card inside a Card) is not cut at the first closing tag.
function matchBlock(source: string): { segment: JsxSegment; consumed: number } | null {
  const open = source.match(OPEN_TAG);
  if (!open) return null;

  const name = escapeRegExp(open[1]);
  const tags = new RegExp(`<${name}(?:\\s[^>]*)?>|<\\/${name}>`, "g");
  tags.lastIndex = open[0].length;
  let depth = 1;
  let match: RegExpExecArray | null;

  while (depth > 0 && (match = tags.exec(source))) {
    if (match[0].startsWith("</")) depth -= 1;
    else if (!match[0].endsWith("/>")) depth += 1;
  }

  if (depth > 0 || !match) return null;

  return {
    segment: {
      type: "block",
      name: open[1],
      attrs: open[2] ?? "",
      content: source.slice(open[0].length, match.index),
    },
    consumed: match.index + match[0].length,
  };
}

function parseSegments(children: string): JsxSegment[] {
  const segments: JsxSegment[] = [];
  let remaining = children.trim();

  while (remaining.length > 0) {
    remaining = remaining.replace(/^\s+/, "");

    const selfClosing = remaining.match(SELF_CLOSING_TAG);
    if (selfClosing) {
      segments.push({
        type: "self_closing",
        name: selfClosing[1],
        attrs: selfClosing[2] ?? "",
      });
      remaining = remaining.slice(selfClosing[0].length);
      continue;
    }

    const block = matchBlock(remaining);
    if (block) {
      segments.push(block.segment);
      remaining = remaining.slice(block.consumed);
      continue;
    }

    const jsxText = remaining.match(/^\{'([^']*)'\}/);
    if (jsxText) {
      segments.push({ type: "text", content: jsxText[1] });
      remaining = remaining.slice(jsxText[0].length);
      continue;
    }

    const plain = remaining.match(/^([^\n<]+)/);
    if (plain?.[1]?.trim()) {
      segments.push({ type: "text", content: plain[1].trim() });
      remaining = remaining.slice(plain[0].length);
      continue;
    }

    break;
  }

  return segments;
}

function renderComponentLines(
  name: string,
  props: Record<string, unknown>,
  innerLines: string[] | null,
  indent: string
): string[] {
  const kit = COMPONENT_KITS[name];
  const propsBlock = formatRubyProps(kit ? renameRailsProps(kit, props) : props);

  if (kit) {
    if (innerLines && innerLines.length > 0) {
      const opener = propsBlock
        ? `${indent}<%= pb_rails("${kit}", ${propsBlock}) do %>`
        : `${indent}<%= pb_rails("${kit}") do %>`;
      return [opener, ...innerLines, `${indent}<% end %>`];
    }

    if (propsBlock) {
      return [`${indent}<%= pb_rails("${kit}", ${propsBlock}) %>`];
    }

    return [`${indent}<%= pb_rails("${kit}") %>`];
  }

  if (name === "Caption") {
    const text = String(props.text ?? innerLines?.[0]?.trim() ?? "");
    if (text) {
      return [`${indent}<div class="${CAPTION_FALLBACK_CLASS}">${text}</div>`];
    }
  }

  return [];
}

function renderSegmentLines(segment: JsxSegment, indent: string): string[] {
  if (segment.type === "text") {
    return [`${indent}${segment.content}`];
  }

  const props = parseJsxAttrs(segment.attrs);

  if (segment.type === "self_closing") {
    return renderComponentLines(segment.name, props, null, indent);
  }

  const innerContent = segment.content.trim();
  let innerLines: string[] | null = null;

  if (looksLikeJsxChildren(innerContent)) {
    innerLines = translateJsxChildrenToRails(innerContent, `${indent}  `);
  } else if (innerContent) {
    innerLines = [`${indent}  ${extractJsxText(innerContent)}`];
  }

  return renderComponentLines(segment.name, props, innerLines, indent);
}

export function wrapFlexDocExample(code: string): string {
  return `<div class="flex-doc-example">\n${code}\n</div>`;
}

export function wrapFlexOutput(kitName: string, code: string): string {
  return kitName === "flex" ? wrapFlexDocExample(code) : code;
}

export function looksLikeRailsChildren(children?: string | null): boolean {
  return Boolean(children?.includes("pb_rails("));
}

export function parseJsxBodyChildren(
  children?: string
): { text?: string; dark: boolean } | null {
  if (!children?.trim()) return null;

  const match = children.trim().match(/^<Body(\s+([^>]*))?\s*\/?>$/i);
  if (!match) return null;

  const attrs = match[2] ?? "";
  const textMatch = attrs.match(/text="([^"]*)"/);

  return {
    text: textMatch?.[1],
    dark: /\bdark\b/.test(attrs),
  };
}

export function formatBodyProps(body: { text?: string; dark: boolean }): string {
  const props: string[] = [];
  if (body.text) props.push(`text: ${rubyString(body.text)}`);
  if (body.dark) props.push("dark: true");
  return props.length > 0 ? `{ ${props.join(", ")} }` : "{}";
}

function formatBodyJsxAsRails(children: string): string | null {
  const body = parseJsxBodyChildren(children);
  if (!body) return null;

  const propsBlock = formatBodyProps(body);
  return propsBlock === "{}"
    ? `<%= pb_rails("body") %>`
    : `<%= pb_rails("body", props: ${propsBlock}) %>`;
}

export function childrenToBlockLines(children: string, indent = "  "): string[] {
  const trimmed = children.trim();
  if (looksLikeRailsChildren(trimmed)) return railsChildrenToBlockLines(trimmed, indent);
  if (looksLikeJsxChildren(trimmed)) return translateJsxChildrenToRails(trimmed, indent);
  return [`${indent}${extractJsxText(trimmed)}`];
}

// Removes the indent every line shares, keeping nested pb_rails blocks indented.
export function stripRailsChildrenIndent(children: string): string {
  const lines = children.split("\n");
  const indents = lines
    .filter((line) => line.trim())
    .map((line) => line.match(/^\s*/)![0].length);
  const shared = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(Math.min(shared, line.match(/^\s*/)![0].length))).join("\n");
}

export function formatChildrenForRailsEditor(children: string): string {
  const trimmed = children.trim();
  if (!trimmed) return children;
  if (looksLikeRailsChildren(trimmed)) return stripRailsChildrenIndent(children);

  const bodyLine = formatBodyJsxAsRails(trimmed);
  if (bodyLine) return bodyLine;

  const jsxText = trimmed.match(/^\{'([^']*)'\}$/);
  if (jsxText) return jsxText[1];

  if (looksLikeJsxChildren(trimmed)) {
    return translateJsxChildrenToRails(trimmed, "").join("\n");
  }

  return children;
}

export function railsChildrenToBlockLines(children: string, indent = "  "): string[] {
  return stripRailsChildrenIndent(children)
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => `${indent}${line.trimEnd()}`);
}

export function looksLikeJsxChildren(children?: string | null): boolean {
  return Boolean(children?.trim().match(/<[A-Z][A-Za-z0-9]*/));
}

export function translateJsxChildrenToRails(children: string, indent = "  "): string[] {
  return parseSegments(children).flatMap((segment) => renderSegmentLines(segment, indent));
}

export function formatFlexItemPropsFromPanel(
  propValues: Record<string, { enabled?: boolean; value?: unknown }>
): string[] {
  const mapping: Record<string, string> = {
    flexItemFixedSize: "fixed_size",
    flexItemGrow: "grow",
    flexItemShrink: "shrink",
    flexItemFlex: "flex",
    flexItemOrder: "order",
    flexItemAlignSelf: "align_self",
    flexItemDisplayFlex: "display_flex",
  };

  const lines: string[] = [];
  Object.entries(mapping).forEach(([panelName, railsName]) => {
    const prop = propValues[panelName];
    if (!prop?.enabled || prop.value === undefined || prop.value === "") return;

    if (typeof prop.value === "boolean") {
      lines.push(`    ${railsName}: ${prop.value}`);
    } else if (typeof prop.value === "number") {
      lines.push(`    ${railsName}: ${prop.value}`);
    } else {
      lines.push(`    ${railsName}: ${rubyString(String(prop.value))}`);
    }
  });

  return lines;
}

// Rails counterpart of `children.propInjection`: merges `key: value` entries into
// the props hash of every `pb_rails("<kit>")` call in ERB children. Keys the child
// already sets are kept, matching the React injection.
export function injectRailsChildProps(children: string, kit: string, entries: string[]): string {
  if (!entries.length || !children) return children;

  const call = new RegExp(
    `pb_rails\\(\\s*"${escapeRegExp(kit)}"(?:\\s*,\\s*props:\\s*\\{([\\s\\S]*?)\\})?\\s*\\)`,
    "g",
  );

  return children.replace(call, (_, existing: string | undefined) => {
    const body = (existing ?? "").trim().replace(/,$/, "");
    const added = entries.filter((entry) => {
      const key = entry.slice(0, entry.indexOf(":"));
      return !new RegExp(`(?:^|[\\s,{])${escapeRegExp(key)}:`).test(body);
    });
    const merged = [body, ...added].filter(Boolean).join(", ");
    return merged ? `pb_rails("${kit}", props: { ${merged} })` : `pb_rails("${kit}")`;
  });
}
