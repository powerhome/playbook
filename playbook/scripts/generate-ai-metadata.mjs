#!/usr/bin/env node
/**
 * Generate AI-Friendly Metadata for Playbook Components
 * ======================================================
 * 
 * Generates kit.schema.json files by parsing TypeScript and Ruby source files.
 * 
 * How it works:
 *   1. Parse .tsx files for React prop definitions
 *   2. Parse .rb files for Rails prop definitions  
 *   3. Merge props from both platforms (`type`, `values` and `default` split to `{ react, rails }` when they differ;
 *      `values` is `{ rails }` only when React has no literal values to compare, e.g. a plain `string`)
 *   4. Generate descriptions from component names
 * 
 * Limitations (regex-based parsing):
 *   - Only parses `type XProps = {}` patterns, not interfaces
 *   - May miss composed/extended types
 *   - Imported prop types are not followed (only literal-union aliases, local or imported, are resolved)
 * 
 * Usage:
 *   yarn generate:ai-metadata                    # All components
 *   yarn generate:ai-metadata --kit=button       # Single component
 *   yarn generate:ai-metadata --dry-run          # Preview only
 *   yarn generate:ai-metadata --verbose          # Detailed output
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { TypeRegistry, parseTypeDefinitions, splitUnionType } from './lib/global-props-parser.mjs';

// =============================================================================
// CONFIGURATION
// =============================================================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CONFIG = {
  pbKitsDir: path.resolve(__dirname, '../app/pb_kits/playbook'),
  schemaVersion: 'https://playbook.powerapp.cloud/schemas/kit-schema.json',
  excludedDirs: ['docs', 'utilities'],
};

/**
 * When parsing kit prop definitions (React `type XProps` or Rails `prop :name`),
 * skip only structural globals that should not be duplicated into kit.schema.json.
 * Do **not** skip the full GlobalProps set — kits often redeclare those names with a
 * narrower type (e.g. Flex alignSelf, maxHeight).
 */
const KIT_TYPE_BLOCK_SKIP_PROPS = new Set([
  'aria',
  'data',
  'htmlOptions',
  'id',
  'className',
  'children',
  'key',
  'ref',
]);

// =============================================================================
// HELPERS
// =============================================================================

const snakeToCamel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const camelToSnake = (s) => s.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);
const snakeToPascal = (s) => s.split('_').map(w => w[0].toUpperCase() + w.slice(1)).join('');

const isQuoted = (s) => (s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"));
const stripQuotes = (s) => s.slice(1, -1);

const readFile = (p) => fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;

/**
 * Parse a literal value (JS or Ruby) into native type.
 */
function parseLiteral(val) {
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (val === 'null' || val === 'undefined' || val === 'nil') return null;
  if (isQuoted(val)) return stripQuotes(val);
  if (val !== '' && !isNaN(val)) return Number(val);
  if (val === '{}') return {};
  if (val === '[]') return [];
  return val;
}

/**
 * Extract balanced braces content starting after an opening brace.
 */
function extractBracedContent(content, startIndex) {
  let depth = 1, i = startIndex;
  while (depth > 0 && i < content.length) {
    if (content[i] === '{') depth++;
    if (content[i] === '}') depth--;
    i++;
  }
  return content.slice(startIndex, i - 1);
}

// =============================================================================
// TYPESCRIPT PARSING
// =============================================================================

// Cache for resolved imported types
const importedTypesCache = new Map();

/**
 * Resolve a file path, handling directories (index.ts) and missing extensions.
 */
function resolveFilePath(basePath) {
  // If path exists as-is, return it
  if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) {
    return basePath;
  }
  
  // If it's a directory, look for index file
  if (fs.existsSync(basePath) && fs.statSync(basePath).isDirectory()) {
    for (const indexFile of ['index.tsx', 'index.ts', 'index.js']) {
      const indexPath = path.join(basePath, indexFile);
      if (fs.existsSync(indexPath)) {
        return indexPath;
      }
    }
    return null; // Directory without index file
  }
  
  // Try common extensions
  for (const ext of ['.tsx', '.ts', '.js']) {
    if (fs.existsSync(basePath + ext)) {
      return basePath + ext;
    }
  }
  
  return null;
}

/**
 * Extract imports from a TypeScript file.
 * Returns a map of typeName -> { file, exportName }
 */
function extractImports(content, currentFilePath) {
  const imports = new Map();
  const currentDir = path.dirname(currentFilePath);
  
  // Match: import { TypeName } from "./path", import type { TypeName as Alias } from "./path"
  const importRegex = /import\s+(?:type\s+)?\{([^}]+)\}\s*from\s*["']([^"']+)["']/g;
  
  for (const match of content.matchAll(importRegex)) {
    const importedNames = match[1];
    const importPath = match[2];
    
    // Skip non-relative imports (node_modules, etc.)
    if (!importPath.startsWith('.')) continue;
    
    // Resolve relative path
    const basePath = path.resolve(currentDir, importPath);
    const resolvedPath = resolveFilePath(basePath);
    
    // Skip if we couldn't resolve the path
    if (!resolvedPath) continue;
    
    // Parse individual imports: Type1, Type2 as Alias, Type3
    for (const item of importedNames.split(',')) {
      const trimmed = item.trim().replace(/^type\s+/, '');
      if (!trimmed) continue;
      
      const asMatch = trimmed.match(/(\w+)\s+as\s+(\w+)/);
      if (asMatch) {
        imports.set(asMatch[2], { file: resolvedPath, exportName: asMatch[1] });
      } else {
        imports.set(trimmed, { file: resolvedPath, exportName: trimmed });
      }
    }
  }
  
  return imports;
}

/**
 * Resolve a type alias from an imported file.
 * Returns the parsed type info if found, null otherwise.
 */
function resolveImportedType(typeName, imports) {
  // Check cache first
  if (importedTypesCache.has(typeName)) {
    return importedTypesCache.get(typeName);
  }
  
  const importInfo = imports.get(typeName);
  if (!importInfo || !fs.existsSync(importInfo.file)) {
    return null;
  }
  
  const content = readFile(importInfo.file);
  if (!content) return null;
  
  // Look for: export type TypeName = "value1" | "value2" | ...
  // Match until we hit a line that doesn't start with | or is a new declaration
  const typeRegex = new RegExp(
    `export\\s+type\\s+${importInfo.exportName}\\s*=\\s*`,
    'g'
  );
  
  const match = typeRegex.exec(content);
  if (!match) return null;
  
  // Extract the type definition by collecting lines until we hit something that's not part of the union
  const startIndex = match.index + match[0].length;
  const lines = content.slice(startIndex).split('\n');
  let typeDefinition = '';
  
  for (const line of lines) {
    const trimmed = line.trim();
    // Stop if we hit an empty line followed by non-union content, or a new declaration
    if (!trimmed) break;
    if (/^(export|type|const|let|var|function|class|interface)\s/.test(trimmed)) break;
    
    // Add this line to the type definition
    typeDefinition += ' ' + trimmed;
    
    // If the line doesn't end with | and isn't followed by |, we're done
    if (!trimmed.endsWith('|') && !trimmed.startsWith('|')) {
      // Check if next meaningful line starts with |
      const nextLineIndex = lines.indexOf(line) + 1;
      if (nextLineIndex < lines.length) {
        const nextTrimmed = lines[nextLineIndex].trim();
        if (!nextTrimmed.startsWith('|')) break;
      } else {
        break;
      }
    }
  }
  
  typeDefinition = typeDefinition.trim();
  
  // Clean up the definition - remove trailing semicolons and extra whitespace
  typeDefinition = typeDefinition.replace(/;\s*$/, '').replace(/\s+/g, ' ').trim();
  
  const result = parseTypeString(typeDefinition);
  importedTypesCache.set(typeName, result);
  return result;
}

/**
 * Parse TypeScript type string into schema format.
 * @param {string} typeStr - The type string to parse
 * @param {Map} imports - Map of imported types for resolution
 */
function parseTypeString(typeStr, imports = new Map()) {
  if (!typeStr) return { type: 'any' };
  typeStr = typeStr.replace(/\s+/g, ' ').trim().replace(/;+\s*$/, '');

  // Object / record types (must run before `=>` — object shapes may contain callbacks)
  if (typeStr.startsWith('{') || typeStr.startsWith('Record<')) {
    return { type: 'GenericObject' };
  }

  // Union of literals: "a" | "b" | "c"
  if (typeStr.includes('|')) {
    const parts = typeStr.split('|').map(p => p.trim()).filter(Boolean);
    const isAllLiterals = parts.every(p => 
      isQuoted(p) || p === 'null' || p === 'undefined' || !isNaN(Number(p)) || p === '""'
    );
    
    if (isAllLiterals) {
      const values = parts
        .filter(p => p !== 'null' && p !== 'undefined' && p !== '""')
        .map(p => isQuoted(p) ? stripQuotes(p) : Number(p));
      return { type: 'enum', values };
    }
    return { type: typeStr };
  }

  // Single string/number literal: → enum with one value
  if (isQuoted(typeStr)) {
    return { type: 'enum', values: [stripQuotes(typeStr)] };
  }
  if (typeStr !== '' && !isNaN(Number(typeStr))) {
    return { type: 'enum', values: [Number(typeStr)] };
  }

  // Primitives
  if (['string', 'number', 'boolean'].includes(typeStr)) return { type: typeStr };

  // Functions (before React types — callbacks often use React.FormEvent, etc.)
  if (
    typeStr.includes('=>') ||
    typeStr.startsWith('(') ||
    typeStr.includes('Handler') ||
    typeStr.includes('Callback')
  ) {
    return { type: 'function' };
  }

  // React types
  if (/React|Node|Element/.test(typeStr)) return { type: 'ReactNode' };
  
  // Arrays
  if (typeStr.endsWith('[]') || typeStr.startsWith('Array')) return { type: 'array' };

  // Check if this is an imported type that we can resolve
  if (imports.size > 0 && /^[A-Z]\w*$/.test(typeStr)) {
    const resolved = resolveImportedType(typeStr, imports);
    if (resolved) {
      return resolved;
    }
  }

  return { type: typeStr };
}

// `ResponsiveProp<X>` adds breakpoint objects around X; a bare `SizeResponsiveType` is such a breakpoint map.
// Object types are never registered as aliases, so the name check only applies to names that are not aliases.
const RESPONSIVE_WRAPPER = /^\w*Responsive\w*<(.+)>$/;
const RESPONSIVE_MAP = /^\w*Responsive\w*$/;

/**
 * Literal values of a union whose members are literals, `boolean` or aliases (local or imported),
 * unwrapping responsive wrappers. Returns null as soon as any member is not a literal union
 * (`string`, unknown alias, object, ...), so a partial list is never published.
 */
function collectLiteralValues(typeStr, registry, seen = new Set()) {
  const values = [];
  for (const part of splitUnionType(typeStr)) {
    const wrapped = part.match(RESPONSIVE_WRAPPER)?.[1];
    const alias = registry.types.get(part);
    if (wrapped) {
      const inner = collectLiteralValues(wrapped, registry, seen);
      if (!inner) return null;
      values.push(...inner);
    } else if (isQuoted(part)) {
      if (stripQuotes(part)) values.push(stripQuotes(part));
    } else if (/^-?\d+(\.\d+)?$/.test(part)) {
      values.push(Number(part));
    } else if (part === 'boolean') {
      values.push(false, true);
    } else if (alias && !seen.has(part)) {
      const inner = typeof alias === 'string' ? collectLiteralValues(alias, registry, new Set(seen).add(part)) : alias.values;
      if (!inner) return null;
      values.push(...inner);
    } else if (part === 'null' || part === 'undefined' || RESPONSIVE_MAP.test(part)) {
      continue;
    } else {
      return null;
    }
  }
  return values;
}

/** React literal values behind aliases and responsive wrappers, or null when the type is open or unresolved. */
function resolveReactValues(typeStr, registry) {
  const values = collectLiteralValues(typeStr, registry);
  return values?.some((value) => typeof value !== 'boolean') ? [...new Set(values)] : null;
}

const typeFileRegistries = new Map();

/**
 * Type aliases declared in a shared type file, following `export * from './other'` barrels.
 * Each alias is resolved against the file that declares it, so its own references keep working.
 */
function loadTypeFileRegistry(filePath) {
  if (typeFileRegistries.has(filePath)) return typeFileRegistries.get(filePath);

  const registry = new TypeRegistry();
  typeFileRegistries.set(filePath, registry);
  const content = readFile(filePath) || '';
  parseTypeDefinitions(content, registry);

  for (const [, reexportPath] of content.matchAll(/export\s*\*\s*from\s*["'](\.[^"']*)["']/g)) {
    const reexportFile = resolveFilePath(path.resolve(path.dirname(filePath), reexportPath));
    if (!reexportFile) continue;
    for (const [name, definition] of loadTypeFileRegistry(reexportFile).types) {
      if (!registry.types.has(name)) registry.register(name, definition);
    }
  }
  return registry;
}

/** Aliases a kit file can use: imported ones resolved to their literals, then its own (which win on a name clash). */
function buildKitTypeRegistry(content, imports) {
  const registry = new TypeRegistry();
  for (const [name, { file, exportName }] of imports) {
    const values = collectLiteralValues(exportName, loadTypeFileRegistry(file));
    if (values?.length) registry.register(name, { type: 'enum', values });
  }
  parseTypeDefinitions(content, registry);
  return registry;
}

/** `{ type, platforms, values? }` for one React prop. */
function buildReactProp(name, typeStr, imports, aliasValues) {
  const typeInfo = parseTypeString(typeStr, imports);
  const values = typeInfo.values || aliasValues(name, typeStr);
  return { type: typeInfo.type, platforms: ['react'], ...values && { values } };
}

/**
 * Parse props from a TypeScript type block.
 * @param {string} block - The type block content
 * @param {Map} imports - Map of imported types for resolution
 * @param {Function} aliasValues - (propName, typeStr) => literal values behind aliases, or null
 */
function parseTypeBlock(block, imports = new Map(), aliasValues = () => null) {
  const props = {};
  let currentProp = null;
  let currentType = '';
  let depth = 0;
  // A comment containing `@schemaOmit` drops the next prop from kit.schema.json.
  // The prop stays in the component. Use this for deprecated React-only props
  // that should not appear in the props tab or playground.
  let omitNextProp = false;

  for (const line of block.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
      if (trimmed.includes('@schemaOmit')) omitNextProp = true;
      continue;
    }

    // Check for new prop BEFORE updating depth (so opening braces on same line don't block it)
    const match = trimmed.match(/^(\w+)\??:\s*(.*)$/);
    if (match && depth === 0) {
      if (currentProp && currentType && !KIT_TYPE_BLOCK_SKIP_PROPS.has(currentProp)) {
        props[currentProp] = buildReactProp(currentProp, currentType.replace(/,\s*$/, '').trim(), imports, aliasValues);
      }
      if (omitNextProp) {
        // Keep brace depth so a multiline object is skipped as a whole.
        // Resetting to 0 would treat the first nested field as a new prop.
        currentProp = null;
        currentType = '';
        omitNextProp = false;
        const typeStart = match[2];
        depth = (typeStart.match(/\{/g) || []).length - (typeStart.match(/\}/g) || []).length;
        continue;
      }
      omitNextProp = false;
      currentProp = match[1];
      currentType = match[2].replace(/,\s*$/, '');
      // Reset depth tracking for this prop's type
      depth = (currentType.match(/\{/g) || []).length - (currentType.match(/\}/g) || []).length;
    } else {
      // Update depth for continuation lines
      depth += (trimmed.match(/\{/g) || []).length - (trimmed.match(/\}/g) || []).length;
      // Continue object types (depth > 0) and multiline unions (lines starting with |)
      if (currentProp && (depth > 0 || trimmed.startsWith('|'))) {
        currentType += ' ' + trimmed.replace(/,\s*$/, '');
      }
    }
  }

  if (currentProp && currentType && !KIT_TYPE_BLOCK_SKIP_PROPS.has(currentProp)) {
    props[currentProp] = buildReactProp(currentProp, currentType.replace(/,\s*$/, '').trim(), imports, aliasValues);
  }

  return props;
}

/**
 * Extract default values from destructuring: const { x = "default" } = props
 */
function extractDefaults(content, props) {
  // Balanced braces so nested defaults like `aria = {}` don't end the destructure early.
  for (const match of content.matchAll(/(?:const|let)\s*\{/g)) {
    const start = match.index + match[0].length;
    const destructure = extractBracedContent(content, start);
    const rest = content.slice(start + destructure.length + 1);
    if (!/^\s*=\s*(?:props|this\.props)\b/.test(rest)) continue;
    applyDefaults(destructure, props);
  }
}

/** Literal defaults from the inside of a destructure, e.g. `size = "md", label`. */
function applyDefaults(destructure, props) {
  for (const entry of splitTopLevel(destructure)) {
    const m = entry.match(/^(\w+)\s*=\s*([^]+)$/);
    // Only literal defaults; functions, identifiers and expressions are not publishable values.
    if (m && props[m[1]] && isLiteralDefault(m[2].trim())) props[m[1]].default = parseLiteral(m[2].trim());
  }
}

const isLiteralDefault = (val) =>
  isQuoted(val) || ['true', 'false', 'null', '{}', '[]'].includes(val) || (val !== '' && !isNaN(val));

/** Split on commas that are not nested inside (), [] or {}. */
function splitTopLevel(str) {
  const parts = [];
  let depth = 0, current = '';
  for (const ch of str) {
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** Text between `content[openIndex]` and its matching closer, e.g. the inside of `( ... )`. */
function extractBalanced(content, openIndex, open, close) {
  let depth = 0;
  for (let i = openIndex; i < content.length; i++) {
    if (content[i] === open) depth++;
    if (content[i] === close && --depth === 0) return content.slice(openIndex + 1, i);
  }
  return null;
}

/** Index of the declaration `const Name` / `function Name`, or -1. */
const findDeclaration = (content, name) =>
  content.search(new RegExp(`(?:^|\\n)[ \\t]*(?:export\\s+)?(?:const|let|function)\\s+${name}\\b`));

/**
 * Source of one component: from its declaration to the next top-level declaration.
 * Defaults are read from here so a sibling component in the same file can't supply them.
 */
function componentSource(content, name) {
  const start = findDeclaration(content, name);
  if (start === -1) return null;
  const firstLine = content.indexOf('\n', start + 1);
  const next = content.slice(firstLine).search(/\n(?:export\s+)?(?:default\s+)?(?:const|let|function|type|class)\s/);
  return content.slice(start, next === -1 ? undefined : firstLine + next);
}

/**
 * Name of the props type a component declares, or null when it takes no typed props.
 * Handles `(props: T)`, `({ a, b }: T)`, `React.FC<T>` and `forwardRef<El, T>`.
 * Returns `undefined` when the component has a props parameter whose type can't be read.
 */
function findPropsTypeName(content, name) {
  const start = findDeclaration(content, name);
  if (start === -1) return undefined;
  const rest = content.slice(content.indexOf(name, start) + name.length);

  const generic = rest.match(/^\s*:\s*(?:React\.)?(?:FC|FunctionComponent)<\s*(\w+)\s*>/) ||
    rest.match(/^\s*=\s*(?:React\.)?forwardRef<[^,>]+,\s*(\w+)\s*>/);
  if (generic) return generic[1];

  const params = componentParams(content, name);
  if (params === undefined) return undefined;
  if (!params) return null;

  if (params.startsWith('{')) {
    const destructure = extractBalanced(params, 0, '{', '}');
    const typed = params.slice(destructure.length + 2).match(/^\s*:\s*(\w+)/);
    return typed ? typed[1] : undefined;
  }
  const typed = params.match(/^\w+\s*:\s*(\w+)/);
  return typed ? typed[1] : undefined;
}

/**
 * The first parameter list of a component, after `=`, an optional type annotation, generics and an
 * optional forwardRef/memo wrapper. `undefined` when there is none.
 */
function componentParams(content, name) {
  const start = findDeclaration(content, name);
  if (start === -1) return undefined;
  const rest = content.slice(content.indexOf(name, start) + name.length);
  const head = rest.match(/^\s*(?::[^=]*)?=?\s*(?:<[^>]*>\s*)?(?:(?:React\.)?(?:forwardRef|memo)\s*\(\s*(?:function\s*\w*\s*)?)?/);
  const open = head[0].length;
  if (rest[open] !== '(') return undefined;
  return extractBalanced(rest, open, '(', ')')?.trim() ?? undefined;
}

/**
 * The `type Name = ...` statement in a file: its first `{ ... }` block (the props) and whether the
 * statement intersects `GlobalProps` / `GlobalEventProps`. Follows one import when the type is
 * declared in another file. Returns null when there is no such type or it has no literal block.
 */
function findTypeDeclaration(content, filePath, typeName) {
  const match = new RegExp(`type\\s+${typeName}\\s*=`).exec(content);
  if (!match) {
    const imported = extractImports(content, filePath).get(typeName);
    const importedContent = imported && readFile(imported.file);
    return importedContent ? findTypeDeclaration(importedContent, imported.file, imported.exportName) : null;
  }

  // The statement ends at the first newline outside brackets whose next line doesn't continue it.
  const start = match.index + match[0].length;
  let depth = 0, end = start;
  for (; end < content.length; end++) {
    const ch = content[end];
    if ('({['.includes(ch)) depth++;
    if (')}]'.includes(ch)) depth--;
    if (ch === ';' && depth === 0) break;
    if (ch === '\n' && depth === 0 && end > start && !/^\s*[&|]/.test(content.slice(end + 1)) && /\S/.test(content.slice(start, end))) break;
  }
  const statement = content.slice(start, end);
  const blockStart = statement.indexOf('{');
  if (blockStart === -1) return null;
  const block = extractBalanced(statement, blockStart, '{', '}');
  const outside = statement.slice(0, blockStart) + statement.slice(blockStart + block.length + 2);
  return {
    block,
    content,
    filePath,
    globalProps: /\bGlobalProps\b/.test(outside),
    globalEventProps: /\bGlobalEventProps\b/.test(outside),
  };
}

/**
 * Parse all props from a .tsx file.
 * Alias values are resolved only for props where Rails also lists values, since that is the case
 * where the two lists must be compared; other props keep the type string alone.
 *
 * Only the root component's props type is read. Subcomponent props types in the same file
 * (e.g. Card.Header) are documented under `subcomponents` instead. When the root type can't be
 * found, every `*Props` type in the file is merged as a fallback.
 */
function parseTypeScript(filePath, railsProps = {}) {
  const content = readFile(filePath);
  if (!content) return { props: {}, globalEventProps: false };

  // Extract imports for resolving type aliases
  const imports = extractImports(content, filePath);
  const registry = buildKitTypeRegistry(content, imports);
  const aliasValues = (name, typeStr) => railsProps[name]?.values?.length ? resolveReactValues(typeStr, registry) : null;

  const kitName = path.basename(filePath, '.tsx').replace(/^_/, '');
  // The exported component (e.g. Popover exports `PbReactPopover`), else the one named after the kit.
  const exported = content.match(/export\s+default\s+(?:function\s+)?(\w+)/)?.[1];
  const rootName = exported && findDeclaration(content, exported) !== -1 ? exported : snakeToPascal(kitName);
  const rootTypeName = findPropsTypeName(content, rootName);
  const root = rootTypeName && findTypeDeclaration(content, filePath, rootTypeName);

  if (root) {
    const props = parseTypeBlock(root.block, extractImports(root.content, root.filePath), aliasValues);
    extractDefaults(componentSource(content, rootName) || content, props);
    return { props, globalEventProps: root.globalEventProps };
  }

  const props = {};
  for (const match of content.matchAll(/type\s+(\w*(?:Props|PropTypes))\s*=\s*\{/g)) {
    const block = extractBracedContent(content, match.index + match[0].length);
    Object.assign(props, parseTypeBlock(block, imports, aliasValues));
  }
  extractDefaults(content, props);
  return { props, globalEventProps: usesGlobalEventProps(filePath) };
}

// =============================================================================
// SUBCOMPONENTS
// =============================================================================

// Subcomponents that usually repeat inside their parent (Timeline.Item, Dropdown.Option, Table.Row, ...).
// Override per kit in docs/_subcomponents.json.
const REPEATING_SUBCOMPONENT = /(?:Item|Option|Row|Cell)$/;
// `shared` lists props of a "many" subcomponent that make sense as one value for every item
// (Timeline.Item iconColor). Only the playground reads it; generate-playground-configs.js checks the names.
const SUBCOMPONENT_OVERRIDE_KEYS = new Set(['count', 'hidden', 'shared']);

/**
 * Where a component identifier is defined: `{ file, name }`. Follows default imports, named
 * imports and `export { default as X } from` barrels. Returns null when it can't be found.
 */
function resolveComponent(filePath, name, seen = new Set()) {
  const key = `${filePath}#${name}`;
  if (seen.has(key)) return null;
  seen.add(key);
  const content = readFile(filePath);
  if (!content) return null;
  if (findDeclaration(content, name) !== -1) return { file: filePath, name };

  const resolveFrom = (from) => resolveFilePath(path.resolve(path.dirname(filePath), from));
  const defaultImport = content.match(new RegExp(`import\\s+${name}\\s*(?:,\\s*\\{[^}]*\\})?\\s*from\\s*["'](\\.[^"']*)["']`));
  if (defaultImport) {
    const file = resolveFrom(defaultImport[1]);
    return file && resolveDefaultExport(file, seen);
  }

  for (const [, names, from] of content.matchAll(/(?:import|export)\s+(?:type\s+)?\{([^}]+)\}\s*from\s*["'](\.[^"']*)["']/g)) {
    for (const item of names.split(',')) {
      const [exported, local = exported] = item.trim().split(/\s+as\s+/);
      if (local !== name) continue;
      const file = resolveFrom(from);
      if (!file) return null;
      return exported === 'default' ? resolveDefaultExport(file, seen) : resolveComponent(file, exported, seen);
    }
  }
  return null;
}

function resolveDefaultExport(filePath, seen = new Set()) {
  const content = readFile(filePath);
  const name = content?.match(/export\s+default\s+(?:function\s+)?(\w+)/)?.[1];
  if (name) return resolveComponent(filePath, name, seen);
  // `export { default } from './Filter'`
  const from = content?.match(/export\s*\{\s*default\s*\}\s*from\s*["'](\.[^"']*)["']/)?.[1];
  const file = from && resolveFilePath(path.resolve(path.dirname(filePath), from));
  return file ? resolveDefaultExport(file, seen) : null;
}

/**
 * Subcomponents of a kit, as `[{ name, file, component, aliases }]`:
 *   - `Kit.Sub = X` and `(Kit as T).Sub = X` assignments in the root file
 *   - `Object.assign(Kit, { Sub: X })` in the root file
 *   - standalone exports from this kit's folder in kits.js (ListItem, NavItem, ...)
 */
function discoverSubcomponents(kitName, kitDir, tsxFile, kitsJsFile) {
  const content = readFile(tsxFile);
  if (!content) return [];
  const pascal = snakeToPascal(kitName);
  const found = [];
  const add = (name, file, component) => {
    const resolved = file && resolveComponent(file, component);
    if (!resolved) throw new Error(`${name}: can't find component \`${component}\``);
    // The same component under a second public name (Table.Row and the TableRow export) is an alias.
    const existing = found.find((sub) => sub.file === resolved.file && sub.component === resolved.name);
    if (existing) {
      if (existing.name !== name && !existing.aliases.includes(name)) existing.aliases.push(name);
    } else {
      found.push({ name, file: resolved.file, component: resolved.name, aliases: [] });
    }
  };

  // Scan the root file and, when it re-exports (`export { default } from './Filter'`), the implementation file.
  const rootFile = resolveDefaultExport(tsxFile)?.file;
  const assignment = new RegExp(`^\\s*\\(?${pascal}(?:\\s+as\\s+\\w+)?\\)?\\.([A-Z]\\w*)\\s*=\\s*(\\w+)`, 'gm');
  const objectAssign = new RegExp(`Object\\.assign\\(\\s*${pascal}\\s*,\\s*\\{([^}]*)\\}`);
  for (const file of new Set([tsxFile, rootFile].filter(Boolean))) {
    const source = readFile(file);
    for (const [, sub, component] of source.matchAll(assignment)) add(`${pascal}.${sub}`, file, component);
    for (const entry of source.match(objectAssign)?.[1].split(',') ?? []) {
      const [sub, component = sub] = entry.split(':').map((s) => s.trim());
      if (/^[A-Z]/.test(sub)) add(`${pascal}.${sub}`, file, component);
    }
  }

  const kitsJs = readFile(kitsJsFile) || '';
  const standalone = new RegExp(`export\\s*\\{\\s*default\\s+as\\s+(\\w+)\\s*\\}\\s*from\\s*["'][^"']*/pb_${kitName}/([^"']+)["']`, 'g');
  for (const [, name, relative] of kitsJs.matchAll(standalone)) {
    const file = resolveFilePath(path.join(kitDir, relative));
    if (file === tsxFile) continue;
    const component = file && readFile(file).match(/export\s+default\s+(?:function\s+)?(\w+)/)?.[1];
    add(name, file, component || name);
  }
  return found;
}

/** Props, count and global prop opt-ins for one subcomponent, or null when it has no own props. */
function parseSubcomponent({ name, file, component, aliases }) {
  const content = readFile(file);
  const typeName = findPropsTypeName(content, component);
  if (typeName === null) return null;
  const declaration = typeName && findTypeDeclaration(content, file, typeName);
  if (!declaration) {
    throw new Error(`${name}: can't parse props${typeName ? ` type \`${typeName}\`` : ''} in ${path.basename(file)}`);
  }

  const props = parseTypeBlock(declaration.block, extractImports(declaration.content, declaration.filePath));
  const source = componentSource(content, component);
  extractDefaults(source, props);
  // Subcomponents often destructure in the parameter list: `({ size = "md" }: Props) =>`.
  const params = componentParams(content, component);
  if (params?.startsWith('{')) applyDefaults(extractBalanced(params, 0, '{', '}'), props);
  const globalProps = declaration.globalProps || /\bglobalProps\(/.test(source);
  if (!Object.keys(props).length && !declaration.globalEventProps) return null;

  return {
    ...(aliases.length && { aliases }),
    count: REPEATING_SUBCOMPONENT.test(name) ? 'many' : 'one',
    props,
    globalProps,
    ...(declaration.globalEventProps && { globalEventProps: true }),
  };
}

/**
 * `subcomponents` for kit.schema.json, keyed by the name developers write (`Timeline.Item`, `ListItem`).
 * docs/_subcomponents.json can set `count` ("one" | "many") or `hidden: true` per subcomponent.
 */
function generateSubcomponents(kitName, kitDir, tsxFile, kitsJsFile) {
  const overridesFile = path.join(kitDir, 'docs', '_subcomponents.json');
  const overrides = fs.existsSync(overridesFile) ? JSON.parse(readFile(overridesFile)) : {};
  const discovered = discoverSubcomponents(kitName, kitDir, tsxFile, kitsJsFile);

  for (const [name, override] of Object.entries(overrides)) {
    if (!discovered.some((sub) => sub.name === name)) throw new Error(`_subcomponents.json: unknown subcomponent "${name}"`);
    const unknown = Object.keys(override).filter((key) => !SUBCOMPONENT_OVERRIDE_KEYS.has(key));
    if (unknown.length) throw new Error(`_subcomponents.json: unknown key "${unknown[0]}" on "${name}"`);
    if (override.count && !['one', 'many'].includes(override.count)) {
      throw new Error(`_subcomponents.json: count for "${name}" must be "one" or "many"`);
    }
    if (override.shared && !(Array.isArray(override.shared) && override.shared.every((prop) => typeof prop === 'string'))) {
      throw new Error(`_subcomponents.json: shared for "${name}" must be an array of prop names`);
    }
  }

  const subcomponents = {};
  for (const sub of discovered) {
    if (overrides[sub.name]?.hidden) continue;
    const parsed = parseSubcomponent(sub);
    if (!parsed) continue;
    if (overrides[sub.name]?.count) parsed.count = overrides[sub.name].count;
    subcomponents[sub.name] = parsed;
  }
  return subcomponents;
}

// =============================================================================
// RUBY PARSING
// =============================================================================

const RUBY_TYPE_MAP = {
  Boolean: 'boolean', Number: 'number', String: 'string',
  Numeric: 'number', Percentage: 'number', Date: 'Date',
  Enum: 'enum', Hash: 'object', HashProp: 'GenericObject', Array: 'array', HashArray: 'array', NumberArray: 'array',
};

function parseRubyArray(str) {
  if (str.startsWith('%w[')) {
    return str.slice(3, -1).split(/\s+/).filter(v => v && v !== 'nil');
  }
  try {
    return JSON.parse(str.replace(/'/g, '"').replace(/nil/g, 'null')).filter(v => v !== null);
  } catch {
    return str.slice(1, -1).split(',').map(v => v.trim().replace(/["']/g, '')).filter(v => v && v !== 'nil');
  }
}

/**
 * `# schema_values: submit, reset, button` on the comment lines directly above a
 * Rails prop documents playground and props-tab choices. It does not add runtime
 * validation; the Ruby prop stays whatever type it already is.
 */
function readSchemaValuesComment(content, propIndex) {
  const lines = content.slice(0, propIndex).split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    if (!trimmed.startsWith('#')) break;
    const match = trimmed.match(/^#\s*schema_values:\s*(.+)$/);
    if (match) {
      return match[1].split(/[,\s]+/).map((value) => value.trim()).filter(Boolean);
    }
  }
  return null;
}

function parseRuby(filePath) {
  const content = readFile(filePath);
  if (!content) return {};

  const props = {};
  const propRegex = /prop\s+:(\w+)([^]*?)(?=\n\s*(?:prop\s+:|def\s+|private|protected|end\s*$))/gm;

  for (const match of content.matchAll(propRegex)) {
    const [, name, body] = match;
    const camelName = snakeToCamel(name);
    if (KIT_TYPE_BLOCK_SKIP_PROPS.has(camelName)) continue;

    const prop = { platforms: ['rails'] };

    const typeMatch = body.match(/type:\s*Playbook::Props::(\w+)/);
    if (typeMatch) prop.type = RUBY_TYPE_MAP[typeMatch[1]] || 'string';

    const valuesMatch = body.match(/values:\s*(%w\[[^\]]+\]|\[[^\]]+\])/);
    if (valuesMatch) {
      prop.values = parseRubyArray(valuesMatch[1]);
      prop.type = 'enum';
    }

    const schemaValues = readSchemaValuesComment(content, match.index);
    if (schemaValues) {
      prop.type = 'enum';
      prop.values = schemaValues;
    }

    const defaultMatch = body.match(/default:\s*("[^"]*"|'[^']*'|true|false|nil|\d+(?:\.\d+)?)/);
    if (defaultMatch) prop.default = parseLiteral(defaultMatch[1].trim());

    props[camelName] = prop;
  }

  return props;
}

// =============================================================================
// SCHEMA GENERATION
// =============================================================================

/**
 * When React and Rails disagree, store `{ react, rails }`.
 * When they agree or only one side has a value, store that single value.
 */
function mergePlatformValue(reactVal, railsVal) {
  if (
    reactVal !== undefined &&
    railsVal !== undefined &&
    JSON.stringify(reactVal) !== JSON.stringify(railsVal)
  ) {
    return { react: reactVal, rails: railsVal };
  }
  return reactVal !== undefined ? reactVal : railsVal;
}

/**
 * Enum values follow the same rule as `type` and `default`: one list when the
 * platforms agree (ignoring order, duplicates and blanks), `{ react, rails }` when not.
 * When React has no literal values (a plain `string`, an unresolved type), only Rails is
 * recorded as `{ rails }`; the Rails list is never presented as React's.
 */
function mergePlatformValues(rValues, rbValues) {
  const clean = (values) => [...new Set(values.filter((v) => v !== '' && v !== null))];
  const r = clean(rValues), rb = clean(rbValues);
  if (!r.length) return { rails: rbValues };
  if (!rb.length) return rValues;
  const sameSet = r.length === rb.length && r.every((v) => rb.includes(v));
  return sameSet ? rValues : { react: r, rails: rb };
}

/** Enum values for one platform, whether stored as a list or split `{ react, rails }`. */
function valuesForPlatform(values, platform) {
  if (Array.isArray(values)) return values;
  return values?.[platform] || [];
}

/**
 * Merge React and Rails props into unified schema.
 */
function mergeProps(react, rails) {
  const merged = {};
  const allNames = new Set([...Object.keys(react), ...Object.keys(rails)]);

  for (const name of allNames) {
    const r = react[name];
    const rb = rails[name];

    if (r && rb) {
      merged[name] = {
        type: mergePlatformValue(r.type, rb.type),
        platforms: ['react', 'rails'],
      };

      const rValues = r.values || [];
      const rbValues = rb.values || [];
      if (rValues.length || rbValues.length) {
        merged[name].values = mergePlatformValues(rValues, rbValues);
        // Promote to enum only when type was not already split by platform.
        if (typeof merged[name].type === 'string' && (r.type === 'enum' || rb.type === 'enum')) {
          merged[name].type = 'enum';
        }
      }

      const rd = r.default, rbd = rb.default;
      if (rd !== undefined || rbd !== undefined) {
        merged[name].default = mergePlatformValue(rd, rbd);
        // A one-sided default the other platform's enum does not accept (e.g. Rails-only "none")
        // is stored for its own platform only, instead of being published as a shared default.
        const values = merged[name].values;
        if (values && !Array.isArray(values)) {
          const reactValues = valuesForPlatform(values, 'react');
          if (rd === undefined && typeof rbd === 'string' && reactValues.length && !reactValues.includes(rbd)) merged[name].default = { rails: rbd };
          if (rbd === undefined && typeof rd === 'string' && !valuesForPlatform(values, 'rails').includes(rd)) merged[name].default = { react: rd };
        }
      }
    } else {
      merged[name] = { ...(r || rb) };
    }
  }

  return merged;
}

/**
 * Generate usage examples for React and Rails.
 */
function generateUsage(kitName, props, platforms, hasPlayground) {
  const pascal = snakeToPascal(kitName);
  const examples = Object.entries(props)
    .filter(([, p]) => valuesForPlatform(p.values, 'react').length || valuesForPlatform(p.values, 'rails').length)
    .slice(0, 2);

  const reactProps = examples
    .filter(([, p]) => valuesForPlatform(p.values, 'react').length)
    .map(([n, p]) => `${n}="${valuesForPlatform(p.values, 'react')[0]}"`).join(' ');
  const railsProps = examples
    .filter(([, p]) => valuesForPlatform(p.values, 'rails').length)
    .map(([n, p]) => `${camelToSnake(n)}: "${valuesForPlatform(p.values, 'rails')[0]}"`).join(', ');
  const reactImportPath = kitName === 'advanced_table' ? 'playbook-ui/advanced-table' : 'playbook-ui';

  // Only emit usage for platforms the kit exists on (e.g. no Rails example for React-only Lightbox).
  // Examples are placeholders that build-ai-dist replaces with the kit's first playground preset, so
  // kits without a playground configured get the import only, never a guessed example that may crash.
  return {
    ...(platforms.includes('react') && {
      react: {
        import: `import { ${pascal} } from '${reactImportPath}'`,
        ...(hasPlayground && { example: `<${pascal}${reactProps ? ' ' + reactProps : ''}></${pascal}>` }),
      },
    }),
    ...(platforms.includes('rails') && {
      rails: {
        import: null,
        ...(hasPlayground && { example: `<%= pb_rails("${kitName}", props: { ${railsProps || 'text: "Example"'} }) %>` }),
      },
    }),
  };
}

/**
 * Generate complete kit.schema.json for a component.
 */
function usesGlobalEventProps(filePath) {
  const content = readFile(filePath);
  if (!content) return false;
  // Opt-in is explicit: kits intersect GlobalEventProps on their props type.
  return /&\s*GlobalEventProps\b/.test(content) || /\bGlobalEventProps\s*&/.test(content);
}

export function generateSchema(kitName, options = {}) {
  const kitDir = path.join(options.kitsDir || CONFIG.pbKitsDir, `pb_${kitName}`);
  if (!fs.existsSync(kitDir)) return null;

  const tsxFile = path.join(kitDir, `_${kitName}.tsx`);
  const rbFile = path.join(kitDir, `${kitName}.rb`);

  const railsProps = parseRuby(rbFile);
  const react = parseTypeScript(tsxFile, railsProps);
  const props = mergeProps(react.props, railsProps);
  const kitsJsFile = options.kitsJsFile || path.resolve(kitDir, '../../../javascript/kits.js');
  const subcomponents = generateSubcomponents(kitName, kitDir, tsxFile, kitsJsFile);

  // A kit whose props all live on subcomponents (BreadCrumbs → BreadCrumbItem) is still documented.
  if (Object.keys(props).length === 0 && Object.keys(subcomponents).length === 0) {
    if (options.verbose) console.log(`  ⏭️  ${kitName}: no props found`);
    return null;
  }

  const hasPlayground = fs.existsSync(path.join(kitDir, 'docs', '_playground.overrides.json'));
  const platforms = [];
  if (fs.existsSync(tsxFile)) platforms.push('react');
  if (fs.existsSync(rbFile)) platforms.push('rails');

  const schema = {
    $schema: CONFIG.schemaVersion,
    name: snakeToPascal(kitName),
    description: `${snakeToPascal(kitName)} component`,
    platforms,
    props,
    globalProps: true,
    ...(react.globalEventProps && { globalEventProps: true }),
    ...(Object.keys(subcomponents).length && { subcomponents }),
    usage: generateUsage(kitName, props, platforms, hasPlayground),
  };

  return schema;
}

// =============================================================================
// KIT DISCOVERY
// =============================================================================

function getAllKitNames() {
  return fs.readdirSync(CONFIG.pbKitsDir)
    .filter(entry => 
      entry.startsWith('pb_') &&
      fs.statSync(path.join(CONFIG.pbKitsDir, entry)).isDirectory()
    )
    .map(dir => dir.replace(/^pb_/, ''))  // Remove only the leading pb_ prefix
    .filter(name => !CONFIG.excludedDirs.includes(name))
    .sort();
}

// =============================================================================
// CLI
// =============================================================================

function parseArgs() {
  const opts = { kit: null, outputDir: null, dryRun: false, verbose: false };
  
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith('--kit=')) opts.kit = arg.slice(6);
    else if (arg.startsWith('--output-dir=')) opts.outputDir = arg.slice(13);
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--verbose') opts.verbose = true;
    else if (arg === '--help' || arg === '-h') {
      console.log(`
Usage: yarn generate:ai-metadata [options]

Options:
  --kit=<name>       Single component (e.g., --kit=button)
  --output-dir=<dir> Custom output directory
  --dry-run          Preview without writing
  --verbose          Detailed output
  --help             Show this message
`);
      process.exit(0);
    }
  }
  return opts;
}

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  const opts = parseArgs();

  console.log('\n🔧 Generating AI Metadata for Playbook Components');
  console.log('═'.repeat(50) + '\n');

  const kitNames = opts.kit ? [opts.kit] : getAllKitNames();
  if (opts.verbose) console.log(`📦 Found ${kitNames.length} kits to process\n`);

  let success = 0, skipped = 0;
  const errors = [];

  for (const kitName of kitNames) {
    try {
      const schema = generateSchema(kitName, { verbose: opts.verbose });
      if (!schema) { skipped++; continue; }

      const outputPath = opts.outputDir
        ? path.join(opts.outputDir, `${kitName}.schema.json`)
        : path.join(CONFIG.pbKitsDir, `pb_${kitName}`, 'kit.schema.json');

      if (opts.dryRun) {
        console.log(`📝 [DRY RUN] ${outputPath}`);
        if (opts.verbose) console.log(JSON.stringify(schema, null, 2).slice(0, 400) + '...\n');
      } else {
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, JSON.stringify(schema, null, 2) + '\n');
        console.log(`✅ ${kitName}`);
      }
      success++;
    } catch (e) {
      errors.push({ kit: kitName, error: e.message });
      if (opts.verbose) console.error(`❌ ${kitName}: ${e.message}`);
    }
  }

  console.log('\n' + '─'.repeat(50));
  console.log('📊 Summary');
  console.log('─'.repeat(50));
  console.log(`   ✅ Generated: ${success}`);
  console.log(`   ⏭️  Skipped:   ${skipped}`);
  console.log(`   ❌ Errors:    ${errors.length}`);

  // A kit that can't be parsed (e.g. an exported subcomponent whose props type can't be read)
  // fails the run, so the pre-commit and CI metadata checks catch it.
  if (errors.length) {
    // stderr, so the pre-commit hook (which discards stdout) still shows which kit failed.
    console.error('\n🔴 Errors:');
    errors.forEach(({ kit, error }) => console.error(`   • ${kit}: ${error}`));
    process.exitCode = 1;
  }

  console.log('\n✨ Done!\n');
}

// Skip the CLI when imported by tests.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => { console.error('Fatal:', e); process.exit(1); });
}
