#!/usr/bin/env node

/**
 * Generates _playground.json files for all kits.
 * 
 * Two-layer approach:
 *   1. Base config: derived from kit.schema.json (structural, safe to infer)
 *   2. Overrides: per-kit customization via docs/_playground.overrides.json
 * 
 * Usage:
 *   cd playbook
 *   yarn generate:playground-configs [options]
 * 
 * Options:
 *   --kit=name     Generate only for a specific kit (e.g., --kit=button)
 *   --overwrite    Overwrite existing _playground.json files
 *   --base-only    Skip override loading (useful for debugging base output)
 */

const fs = require('fs');
const path = require('path');

const KITS_DIR = path.join(__dirname, '../app/pb_kits/playbook');

// ============================================================================
// Utilities
// ============================================================================

/**
 * Deep merge two objects. Arrays are replaced, not concatenated.
 */
function deepMerge(base, override) {
  if (override === undefined) return base;
  if (base === undefined) return override;
  if (override === null || base === null) return override;
  
  if (Array.isArray(override)) {
    return override;
  }
  
  if (typeof override !== 'object' || typeof base !== 'object') {
    return override;
  }
  
  const result = { ...base };
  for (const key of Object.keys(override)) {
    if (override[key] === undefined) continue;
    result[key] = deepMerge(base[key], override[key]);
  }
  return result;
}

function getKitName(dirName) {
  return dirName.replace(/^pb_/, '');
}

function formatComponentName(kitName) {
  return kitName
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
}

// ============================================================================
// Base Config Generator (schema-derived only)
// ============================================================================

// Props to always exclude from playground controls
const EXCLUDED_PROPS = [
  'children', 'className', 'id', 'data', 'aria', 'htmlOptions', 'wrapperClass'
];

// Kits that have a kit.schema.json but intentionally no playground
const NO_PLAYGROUND_KITS = new Set(['lightbox']);

// Components that commonly accept children content
const CHILDREN_COMPONENTS = new Set([
  'button', 'card', 'body', 'title', 'caption', 'detail', 'badge', 'pill',
  'link', 'dialog', 'popover', 'tooltip', 'flex', 'background', 'collapsible',
  'nav', 'nav_item', 'list', 'list_item', 'overlay', 'message'
]);

/**
 * Generate base playground config from kit.schema.json
 * Only includes things that are safe to infer from schema.
 */
function generateBaseConfig(schema, kitName) {
  const componentName = formatComponentName(kitName);
  const props = schema.props || {};
  
  // Filter to React-only props
  const reactProps = {};
  for (const [name, prop] of Object.entries(props)) {
    if (EXCLUDED_PROPS.includes(name)) continue;
    if (prop.platforms && !prop.platforms.includes('react')) continue;
    reactProps[name] = prop;
  }
  
  // Determine if component uses children
  const hasChildren = CHILDREN_COMPONENTS.has(kitName);
  
  // Build template
  const template = hasChildren
    ? `<${componentName}{{props}}>{{children}}</${componentName}>`
    : `<${componentName}{{props}} />`;
  
  // Seed only defaults shared by both platforms. One `_playground.json` serves the React and
  // Rails tabs, so a `{ react, rails }` split default is left unset (controls fall back to the
  // schema default); set it in `_playground.overrides.json` if a kit needs a starting value.
  const defaults = {};
  for (const [name, prop] of Object.entries(reactProps)) {
    const schemaDefault = prop.default;
    const isPlatformSplit =
      schemaDefault !== null &&
      typeof schemaDefault === 'object' &&
      !Array.isArray(schemaDefault) &&
      (Object.prototype.hasOwnProperty.call(schemaDefault, 'react') ||
        Object.prototype.hasOwnProperty.call(schemaDefault, 'rails'));
    if (!isPlatformSplit && schemaDefault !== undefined && schemaDefault !== null) defaults[name] = schemaDefault;
  }
  
  // Build base config
  const config = {
    template,
    propTargets: {},
    defaults,
  };
  
  // Add children config if applicable
  if (hasChildren) {
    config.children = {
      editable: true,
      default: `${componentName} content`,
    };
    // If text prop exists, children are typically hidden when text is set
    if (reactProps.text) {
      config.children.hideWhenPropSet = ['text'];
    }
  }
  
  // Generate minimal fallback groups (all props in one group)
  const propNames = Object.keys(reactProps);
  if (propNames.length > 0) {
    config.groups = [{ name: 'Props', props: propNames }];
  }
  
  // Single minimal preset
  config.presets = [{
    name: 'Default',
    props: {},
    ...(hasChildren ? { children: `${componentName} content` } : {}),
  }];
  
  // Empty placeholders for kit-specific authoring
  config.conditionals = {};
  config.hints = {};
  
  return config;
}

/**
 * A prop that `propTargets` routes to a subcomponent (Card `headerColor` → `Card.Header.props`)
 * is documented under the schema's `subcomponents`, not the root `props`. Copy its definition
 * into `customProps` (and its default into `defaults`) so the control keeps working, and hide it
 * on the Rails tab since subcomponent props are React-only. Kit-authored `customProps` win.
 */
function addSubcomponentTargetProps(config, schema) {
  const subcomponents = schema.subcomponents || {};
  const added = {};
  for (const [name, target] of Object.entries(config?.propTargets || {})) {
    if (schema.props?.[name] || config.customProps?.[name] || typeof target !== 'string') continue;
    const sub = target.replace(/\.props$/, '');
    const definition = (subcomponents[sub] || subcomponents[`${schema.name}.${sub}`])?.props?.[name];
    if (definition) added[name] = definition;
  }
  if (!Object.keys(added).length) return;

  config.customProps = { ...added, ...config.customProps };
  for (const [name, definition] of Object.entries(added)) {
    if (definition.default !== undefined && config.defaults?.[name] === undefined) {
      config.defaults = { ...config.defaults, [name]: definition.default };
    }
  }
  const hiddenOnRails = config.hiddenPropsByPlatform?.rails || [];
  config.hiddenPropsByPlatform = {
    ...config.hiddenPropsByPlatform,
    rails: [...hiddenOnRails, ...Object.keys(added).filter((name) => !hiddenOnRails.includes(name))],
  };
}

// ============================================================================
// Subcomponent Controls (`subcomponentProps`)
// ============================================================================

const UTILITIES_DIR = path.join(KITS_DIR, 'utilities');
const SUBCOMPONENT_PROPS_KEYS = new Set(['target', 'include', 'structureModes', 'note', 'rails']);
const PROP_INJECTION_TARGET = 'propInjection';

function readJson(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

let globalSchemas;
/** Global props and global event props a subcomponent can opt into, read once. */
function loadGlobalSchemas() {
  globalSchemas ??= {
    globalProps: readJson(path.join(UTILITIES_DIR, 'global-props.schema.json'))?.props || {},
    globalEventProps: readJson(path.join(UTILITIES_DIR, 'global-event-props.schema.json'))?.props || {},
  };
  return globalSchemas;
}

/** Key for a subcomponent control: `Timeline.Item:iconColor`. The website emits the part after the colon. */
function subcomponentControlKey(subcomponent, prop) {
  return `${subcomponent}:${prop}`;
}

/** The schema entry `name` refers to, by key (`Table.Row`) or alias (`TableRow`). */
function findSubcomponent(schema, name) {
  const subcomponents = schema.subcomponents || {};
  if (subcomponents[name]) return subcomponents[name];
  return Object.values(subcomponents).find((sub) => (sub.aliases || []).includes(name)) || null;
}

/** Definitions a subcomponent accepts: its own props, plus global and global event props it opts into. */
function subcomponentDefinitions(sub, globals) {
  return {
    ...(sub.globalProps ? globals.globalProps : {}),
    ...(sub.globalEventProps ? globals.globalEventProps : {}),
    ...sub.props,
  };
}

function templatesOf(config) {
  return [config.template, ...Object.values(config.structureModes?.modes || {}).map((mode) => mode.template)]
    .filter(Boolean);
}

/**
 * Generate controls for subcomponent props from `schema.subcomponents`. Overrides only say where
 * each subcomponent's props go:
 *
 *   "subcomponentProps": {
 *     "Card.Header": { "target": "Card.Header.props" },
 *     "Timeline.Item": { "target": "propInjection", "structureModes": ["standard"] }
 *   }
 *
 * `target` is a template marker (`<Card.Header{{Card.Header.props}}>`) or `propInjection` (merged
 * into every matching tag in children). `include` limits which props become controls. Injected into a
 * subcomponent that repeats (`count: "many"`), only props listed as `shared` in
 * docs/_subcomponents.json get controls, because one value is applied to every item; per-item props
 * stay in children, and the control group gets a note naming them (`note` replaces it, `false` drops
 * it). A marker sits on one tag, so any prop can be a control there. Controls are React-only
 * (hidden on the Rails tab) unless listed in `rails`, for the few kits whose Rails playground
 * renders that subcomponent's props.
 * Controls are keyed `Sub:prop` so they never clash with the parent kit's props.
 */
function applySubcomponentProps(config, schema, subcomponentOverrides = {}, globals = loadGlobalSchemas()) {
  const entries = Object.entries(config?.subcomponentProps || {});
  if (config) delete config.subcomponentProps;
  if (!entries.length) return;

  const templates = templatesOf(config);
  const authoredGroupProps = new Set((config.groups || []).flatMap((group) => group.props));
  const injections = [].concat(config.children?.propInjection || []);
  const customProps = {};
  const reactOnlyKeys = [];

  for (const [name, spec] of entries) {
    const sub = findSubcomponent(schema, name);
    if (!sub) throw new Error(`subcomponentProps: "${name}" is not in kit.schema.json subcomponents`);
    const unknown = Object.keys(spec).filter((key) => !SUBCOMPONENT_PROPS_KEYS.has(key));
    if (unknown.length) throw new Error(`subcomponentProps: unknown key "${unknown[0]}" on "${name}"`);
    if (!spec.target) throw new Error(`subcomponentProps: "${name}" needs a target`);

    const definitions = subcomponentDefinitions(sub, globals);
    const shared = subcomponentOverrides[name]?.shared || [];
    const badShared = shared.find((prop) => !definitions[prop]);
    if (badShared) throw new Error(`_subcomponents.json: "${name}" has no prop "${badShared}" to share`);

    const injected = spec.target === PROP_INJECTION_TARGET;
    const sharedOnly = injected && sub.count === 'many';
    const include = spec.include || (sharedOnly ? shared : Object.keys(sub.props));
    for (const prop of include) {
      if (!definitions[prop]) throw new Error(`subcomponentProps: "${name}" has no prop "${prop}"`);
      if (sharedOnly && !shared.includes(prop)) {
        throw new Error(`subcomponentProps: "${name}" repeats, so "${prop}" must be listed as shared in docs/_subcomponents.json to be injected`);
      }
    }

    const rails = spec.rails || [];
    const notIncluded = rails.find((prop) => !include.includes(prop));
    if (notIncluded) throw new Error(`subcomponentProps: "${name}" lists "${notIncluded}" in rails, but it is not one of its controls`);

    const marker = injected ? `${name}.props` : spec.target.replace(/^\{\{|\}\}$/g, '');
    if (injected) {
      if (!templates.some((template) => template.includes('{{children}}'))) {
        throw new Error(`subcomponentProps: "${name}" uses propInjection, but no template has {{children}}`);
      }
      if (!injections.some((injection) => injection.propTarget === marker)) {
        injections.push({ component: name, propTarget: marker, ...(spec.structureModes && { structureModes: spec.structureModes }) });
      }
    } else if (!templates.some((template) => template.includes(`{{${marker}}}`))) {
      throw new Error(`subcomponentProps: no template has the {{${marker}}} marker for "${name}"`);
    }

    const subKeys = include.map((prop) => subcomponentControlKey(name, prop));
    include.forEach((prop, index) => {
      const key = subKeys[index];
      customProps[key] = { ...definitions[prop], platforms: rails.includes(prop) ? ['react', 'rails'] : ['react'] };
      config.propTargets = { ...config.propTargets, [key]: marker };
      if (definitions[prop].default !== undefined && config.defaults?.[key] === undefined) {
        config.defaults = { ...config.defaults, [key]: definitions[prop].default };
      }
    });
    reactOnlyKeys.push(...subKeys.filter((key, index) => !rails.includes(include[index])));

    if (subKeys.length && !subKeys.some((key) => authoredGroupProps.has(key))) {
      const perItem = sharedOnly ? Object.keys(sub.props).filter((prop) => !include.includes(prop)) : [];
      const note = spec.note ?? (perItem.length ? `Set ${perItem.join(', ')} on each ${name} in Children.` : false);
      config.groups = [...(config.groups || []), { name: `${name} props`, props: subKeys, ...(note && { note }) }];
    }
  }

  // Authored customProps fields win, so a kit can adjust one control (a description, a value list).
  for (const [key, authored] of Object.entries(config.customProps || {})) {
    if (customProps[key]) customProps[key] = { ...customProps[key], ...authored };
  }
  config.customProps = { ...config.customProps, ...customProps };
  if (injections.length) config.children = { ...config.children, propInjection: injections };
  const hiddenOnRails = config.hiddenPropsByPlatform?.rails || [];
  config.hiddenPropsByPlatform = {
    ...config.hiddenPropsByPlatform,
    rails: [...hiddenOnRails, ...reactOnlyKeys.filter((key) => !hiddenOnRails.includes(key))],
  };
}

// ============================================================================
// Override Loading
// ============================================================================

/**
 * Load override file for a kit if it exists.
 * Supports: docs/_playground.overrides.json
 */
function loadOverrides(kitDir) {
  const overridePath = path.join(kitDir, 'docs', '_playground.overrides.json');
  
  if (fs.existsSync(overridePath)) {
    try {
      const content = fs.readFileSync(overridePath, 'utf8');
      return JSON.parse(content);
    } catch (err) {
      console.warn(`    Warning: Failed to parse override file: ${err.message}`);
      return null;
    }
  }
  
  return null;
}

const PLAYGROUND_FILE_REF_KEYS = ['columnDefinitionsFile', 'tableDataFile'];

function assertFileWithinDocs(docsDir, relativePath) {
  const resolved = path.resolve(docsDir, relativePath);
  const base = path.resolve(docsDir);
  if (!resolved.startsWith(base + path.sep) && resolved !== base) {
    throw new Error(`Playground file ref escapes docs directory: ${relativePath}`);
  }
}

function loadJsonFromDocs(docsDir, relativePath) {
  assertFileWithinDocs(docsDir, relativePath);
  const fullPath = path.join(docsDir, relativePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Playground referenced file not found: ${relativePath}`);
  }
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

/**
 * Inline `columnDefinitionsFile` / `tableDataFile` into requiredProps for generated output.
 */
function resolveRequiredPropsFileRefs(requiredProps, docsDir) {
  if (!requiredProps || typeof requiredProps !== 'object') return requiredProps;
  const out = { ...requiredProps };
  for (const key of PLAYGROUND_FILE_REF_KEYS) {
    if (out[key] != null) {
      const rel = out[key];
      if (typeof rel !== 'string') {
        throw new Error(`requiredProps.${key} must be a string path`);
      }
      const targetKey = key === 'columnDefinitionsFile' ? 'columnDefinitions' : 'tableData';
      out[targetKey] = loadJsonFromDocs(docsDir, rel);
      delete out[key];
    }
  }
  return out;
}

/**
 * Resolve file refs inside each data preset (generator output is always inlined JSON).
 */
function resolveDataPresetsFileRefs(dataPresets, docsDir) {
  if (!dataPresets?.presets || typeof dataPresets.presets !== 'object') {
    return dataPresets;
  }
  const presets = {};
  for (const [presetKey, preset] of Object.entries(dataPresets.presets)) {
    if (!preset || typeof preset !== 'object') {
      presets[presetKey] = preset;
      continue;
    }
    const next = { label: preset.label };
    if (preset.platforms) next.platforms = preset.platforms;
    if (preset.railsTableData) next.railsTableData = preset.railsTableData;
    if (preset.columnDefinitionsFile) {
      next.columnDefinitions = loadJsonFromDocs(docsDir, preset.columnDefinitionsFile);
    } else if (preset.columnDefinitions !== undefined) {
      next.columnDefinitions = preset.columnDefinitions;
    }
    if (preset.tableDataFile) {
      next.tableData = loadJsonFromDocs(docsDir, preset.tableDataFile);
    } else if (preset.tableData !== undefined) {
      next.tableData = preset.tableData;
    }
    presets[presetKey] = next;
  }
  return { ...dataPresets, presets };
}

// ============================================================================
// Main Generator
// ============================================================================

function processKit(kitDir, options = {}) {
  const kitName = getKitName(path.basename(kitDir));
  const schemaPath = path.join(kitDir, 'kit.schema.json');
  const docsDir = path.join(kitDir, 'docs');
  const playgroundPath = path.join(docsDir, '_playground.json');
  
  // Check if schema exists
  if (!fs.existsSync(schemaPath)) {
    console.log(`  Skip ${kitName}: no kit.schema.json`);
    return 'skipped';
  }

  if (NO_PLAYGROUND_KITS.has(kitName)) {
    console.log(`  Skip ${kitName}: no playground for this kit`);
    return 'skipped';
  }

  // Check if output exists and overwrite not enabled
  if (fs.existsSync(playgroundPath) && !options.overwrite) {
    console.log(`  Skip ${kitName}: _playground.json exists (use --overwrite)`);
    return 'skipped';
  }
  
  // Ensure docs directory exists
  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }
  
  try {
    // 1. Generate base config from schema
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    const baseConfig = generateBaseConfig(schema, kitName);
    
    // 2. Load overrides if present (and not disabled)
    let overrides = null;
    if (!options.baseOnly) {
      overrides = loadOverrides(kitDir);
      if (overrides) {
        if (overrides.requiredProps) {
          overrides.requiredProps = resolveRequiredPropsFileRefs(overrides.requiredProps, docsDir);
        }
        if (overrides.dataPresets) {
          overrides.dataPresets = resolveDataPresetsFileRefs(overrides.dataPresets, docsDir);
        }
      }
    }
    
    // 3. Merge overrides on top of base
    const finalConfig = deepMerge(baseConfig, overrides);
    applySubcomponentProps(finalConfig, schema, readJson(path.join(docsDir, '_subcomponents.json')) || {});
    addSubcomponentTargetProps(finalConfig, schema);

    // 4. Write output
    fs.writeFileSync(playgroundPath, JSON.stringify(finalConfig, null, 2) + '\n');
    
    const hasOverrides = overrides !== null;
    console.log(`  Generated: ${kitName}${hasOverrides ? ' (with overrides)' : ''}`);
    return 'generated';
    
  } catch (err) {
    console.error(`  Error: ${kitName}: ${err.message}`);
    return 'error';
  }
}

function main() {
  const args = process.argv.slice(2);
  const options = {
    overwrite: args.includes('--overwrite'),
    baseOnly: args.includes('--base-only'),
    kit: args.find(a => a.startsWith('--kit='))?.split('=')[1],
  };
  
  console.log('Generating playground configs...\n');
  
  if (options.kit) console.log(`  Filter: ${options.kit}`);
  if (options.overwrite) console.log(`  Mode: overwrite`);
  if (options.baseOnly) console.log(`  Mode: base-only (no overrides)`);
  console.log('');
  
  const stats = { generated: 0, skipped: 0, errors: 0 };
  
  const kitDirs = fs.readdirSync(KITS_DIR)
    .filter(name => name.startsWith('pb_'))
    .map(name => path.join(KITS_DIR, name))
    .filter(p => fs.statSync(p).isDirectory());
  
  for (const kitDir of kitDirs) {
    const kitName = getKitName(path.basename(kitDir));
    
    if (options.kit && kitName !== options.kit) continue;
    
    const result = processKit(kitDir, options);
    if (result === 'generated') stats.generated++;
    else if (result === 'skipped') stats.skipped++;
    else stats.errors++;
  }
  
  console.log('');
  console.log(`Done. Generated: ${stats.generated}, Skipped: ${stats.skipped}, Errors: ${stats.errors}`);
  if (stats.errors) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { applySubcomponentProps, subcomponentControlKey };
