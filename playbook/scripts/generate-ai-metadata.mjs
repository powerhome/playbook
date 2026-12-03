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

    for (const entry of splitTopLevel(destructure)) {
      const m = entry.match(/^(\w+)\s*=\s*([^]+)$/);
      // Only literal defaults; functions, identifiers and expressions are not publishable values.
      if (m && props[m[1]] && isLiteralDefault(m[2].trim())) props[m[1]].default = parseLiteral(m[2].trim());
    }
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

/**
 * Parse all props from a .tsx file.
 * Alias values are resolved only for props where Rails also lists values, since that is the case
 * where the two lists must be compared; other props keep the type string alone.
 */
function parseTypeScript(filePath, railsProps = {}) {
  const content = readFile(filePath);
  if (!content) return {};

  // Extract imports for resolving type aliases
  const imports = extractImports(content, filePath);
  const registry = buildKitTypeRegistry(content, imports);
  const aliasValues = (name, typeStr) => railsProps[name]?.values?.length ? resolveReactValues(typeStr, registry) : null;

  const props = {};
  const typeRegex = /type\s+(\w*(?:Props|PropTypes))\s*=\s*\{/g;
  const matches = [...content.matchAll(typeRegex)];

  // Files with subcomponents (e.g. Layout.Item) declare several props types, and all of them are
  // merged (subcomponent props such as Card.Header `headerColor` are documented on the kit).
  // The root component's props type is applied again at the end so its props win on a name
  // collision (e.g. Layout `size` is not overwritten by Layout.Item `size`) without reordering keys.
  const kitName = path.basename(filePath, '.tsx').replace(/^_/, '');
  const rootType = content.match(
    new RegExp(`(?:const|function)\\s+${snakeToPascal(kitName)}\\s*=?\\s*(?:<[^>]*>)?\\s*\\(\\s*props\\s*:\\s*(\\w+)`)
  )?.[1];
  const ordered = [...matches, ...matches.filter((match) => match[1] === rootType)];

  for (const match of ordered) {
    const block = extractBracedContent(content, match.index + match[0].length);
    Object.assign(props, parseTypeBlock(block, imports, aliasValues));
  }

  extractDefaults(content, props);
  return props;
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
  const reactProps = parseTypeScript(tsxFile, railsProps);
  const props = mergeProps(reactProps, railsProps);

  if (Object.keys(props).length === 0) {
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
    ...(usesGlobalEventProps(tsxFile) && { globalEventProps: true }),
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

  if (errors.length && opts.verbose) {
    console.log('\n🔴 Errors:');
    errors.forEach(({ kit, error }) => console.log(`   • ${kit}: ${error}`));
  }

  console.log('\n✨ Done!\n');
}

// Skip the CLI when imported by tests.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => { console.error('Fatal:', e); process.exit(1); });
}
