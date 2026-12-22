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
}

main();
