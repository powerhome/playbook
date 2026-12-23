import type { PlaygroundChildrenPropInjection, PropSyncOnEnable } from "./types";

/**
 * Subcomponent controls generated from kit metadata are keyed `Sub:prop`
 * (`Timeline.Item:iconColor`), so they never clash with the parent kit's props.
 * Code and labels use the real prop name after the colon.
 */
export const emittedPropName = (name: string): string => name.slice(name.lastIndexOf(":") + 1);

export const isSubcomponentControl = (name: string): boolean => name.includes(":");

/** `children.propInjection` may be one rule (hand-written) or a list (generated per subcomponent). */
export const propInjectionList = (
  propInjection: PlaygroundChildrenPropInjection | PlaygroundChildrenPropInjection[] | undefined
): PlaygroundChildrenPropInjection[] =>
  ([] as PlaygroundChildrenPropInjection[]).concat(propInjection ?? []);

export const injectionRunsInMode = (
  injection: PlaygroundChildrenPropInjection,
  structureMode: string | null | undefined
): boolean =>
  !injection.structureModes?.length ||
  Boolean(structureMode && injection.structureModes.includes(structureMode));

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type JsxAttribute = { name: string; source: string };

/**
 * Read the attributes of an opening tag from `start` (just after the tag name). Quotes and `{...}`
 * are skipped whole, so `onClick={() => x}` does not end the tag. Returns null on anything else.
 */
const readJsxAttributes = (
  source: string,
  start: number
): { attributes: JsxAttribute[]; end: number; selfClosing: boolean } | null => {
  const attributes: JsxAttribute[] = [];
  let index = start;
  const skipSpace = () => {
    while (/\s/.test(source[index] ?? "")) index += 1;
  };
  const skipValue = () => {
    const open = source[index];
    if (open === '"' || open === "'") {
      index = source.indexOf(open, index + 1) + 1;
      return index > 0;
    }
    if (open !== "{") return false;
    let depth = 0;
    let quote: string | null = null;
    for (; index < source.length; index += 1) {
      const char = source[index];
      if (quote) {
        if (char === "\\") index += 1;
        else if (char === quote) quote = null;
      } else if (char === '"' || char === "'" || char === "`") quote = char;
      else if (char === "{") depth += 1;
      else if (char === "}" && (depth -= 1) === 0) {
        index += 1;
        return true;
      }
    }
    return false;
  };

  for (;;) {
    skipSpace();
    if (source.startsWith("/>", index)) return { attributes, end: index + 2, selfClosing: true };
    if (source[index] === ">") return { attributes, end: index + 1, selfClosing: false };
    const attributeStart = index;
    if (source[index] === "{") {
      if (!skipValue()) return null; // {...spread}
      attributes.push({ name: "", source: source.slice(attributeStart, index) });
      continue;
    }
    const name = source.slice(index).match(/^[A-Za-z_][\w:-]*/)?.[0];
    if (!name) return null;
    index += name.length;
    const nameEnd = index;
    skipSpace();
    if (source[index] === "=") {
      index += 1;
      skipSpace();
      if (!skipValue()) return null;
    } else {
      index = nameEnd; // a boolean attribute such as `active`
    }
    attributes.push({ name, source: source.slice(attributeStart, index) });
  }
};

/**
 * Add `propsString` (formatted JSX props, `a={1} b`) to every `<componentName ...>` tag in
 * `children`. Dotted names (`Timeline.Item`) match literally. An injected prop replaces a child's
 * attribute of the same name, because one shared value applies to every item.
 */
export const injectPropsIntoComponentTags = (
  children: string,
  componentName: string,
  propsString: string
): string => {
  const trimmedProps = propsString.trim();
  if (!children || !trimmedProps) return children;

  const parsedInjected = readJsxAttributes(`${trimmedProps}>`, 0);
  const injected = parsedInjected?.attributes ?? [{ name: "", source: trimmedProps }];
  const injectedNames = new Set(injected.map((attribute) => attribute.name).filter(Boolean));
  const tagStart = new RegExp(`<${escapeRegExp(componentName)}(?![\\w.])`, "g");

  let result = "";
  let copied = 0;
  for (const match of children.matchAll(tagStart)) {
    const nameEnd = match.index + match[0].length;
    if (nameEnd < copied) continue;
    const tag = readJsxAttributes(children, nameEnd);
    if (!tag) continue;
    const kept = tag.attributes.filter((attribute) => !injectedNames.has(attribute.name));
    const attributes = [...kept, ...injected].map((attribute) => attribute.source).join(" ");
    result += `${children.slice(copied, match.index)}${match[0]} ${attributes}${tag.selfClosing ? " />" : ">"}`;
    copied = tag.end;
  }
  return result + children.slice(copied);
};

/**
 * A subcomponent control only shows when the active structure mode has somewhere to put it: its
 * marker in the template, or a propInjection that runs in this mode into `{{children}}`. Otherwise
 * it is hidden instead of being emitted on the parent, unless turning it on switches to a structure
 * mode (`propSyncOnEnable`). Other controls are always available.
 */
export const isSubcomponentControlAvailable = (
  name: string,
  {
    template,
    propTargets,
    propInjection,
    structureMode,
    propSyncOnEnable,
  }: {
    template: string | undefined;
    propTargets: Record<string, string>;
    propInjection?: PlaygroundChildrenPropInjection | PlaygroundChildrenPropInjection[];
    structureMode?: string | null;
    propSyncOnEnable?: PropSyncOnEnable;
  }
): boolean => {
  if (!isSubcomponentControl(name) || propSyncOnEnable?.[name]?.structureMode) return true;
  const target = propTargets[name];
  if (!target || !template) return false;
  if (template.includes(`{{${target}}}`)) return true;
  return (
    template.includes("{{children}}") &&
    propInjectionList(propInjection).some(
      (injection) => injection.propTarget === target && injectionRunsInMode(injection, structureMode)
    )
  );
};
