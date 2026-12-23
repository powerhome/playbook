# Playground Configs

Playground configs power the kit Playground tab on the docs site.

Do not hand-edit `docs/_playground.json` for normal kit work. That file is generated and will be overwritten. After regeneration, `yarn build:ai` (also run by `yarn generate:docs-metadata`) exports a slim copy into `playbook/dist/ai/playgrounds/` for Nitro and other consuming apps — the website continues to read the full `_playground.json` files.

Put kit-specific choices in:

```text
playbook/app/pb_kits/playbook/<kit>/docs/_playground.overrides.json
```

For kits that need host-app packages (Highcharts, TipTap, MapLibre, …), add an `externalDependencies` object in that overrides file. It is exported into `dist/ai` for consuming-app agents (they should **warn**, not install packages).

Then regenerate from the repo root (preferred):

```bash
yarn generate:docs-metadata
```

Or for a single kit:

```bash
cd playbook
yarn generate:playground-configs --kit=<kit_name> --overwrite
```

Example:

```bash
cd playbook
yarn generate:playground-configs --kit=button --overwrite
```

## Quick Start

Copy this into `docs/_playground.overrides.json` and edit from there:

```json
{
  "template": "<KitName{{props}}>\n  {{children}}\n</KitName>",
  "children": {
    "editable": true,
    "default": "Kit content"
  },
  "defaults": {},
  "groups": [
    {
      "name": "Content",
      "props": []
    },
    {
      "name": "Appearance",
      "props": []
    },
    {
      "name": "State",
      "props": []
    }
  ],
  "presets": [
    {
      "name": "Default",
      "props": {},
      "children": "Kit content"
    }
  ],
  "conditionals": {},
  "hints": {
    "usage": {
      "when": {},
      "message": "Add one short note that helps someone use this kit correctly.",
      "type": "info"
    }
  }
}
```

For a kit without children:

```json
{
  "template": "<KitName{{props}} />",
  "children": {
    "editable": false,
    "default": ""
  },
  "groups": [
    { "name": "Props", "props": [] }
  ],
  "presets": [
    { "name": "Default", "props": {} }
  ],
  "conditionals": {},
  "hints": {}
}
```

Replace `KitName` with the React component name, such as `Button`, `Overlay`, or `MultiLevelSelect`.

## Normal Workflow

1. Create or edit `docs/_playground.overrides.json`.
2. From the repo root, run `yarn generate:docs-metadata` (or regenerate one kit with `yarn generate:playground-configs --kit=<kit_name> --overwrite` from `playbook/`).
3. Check both files:
   - `docs/_playground.overrides.json` is the source you maintain.
   - `docs/_playground.json` is the generated file the website reads.
4. Add the kit to the Playground allowlist if it is not already enabled:
   - Add the kit name to `PLAYGROUND_ENABLED_KITS` in `playbook-website/app/javascript/components/Website/src/pages/KitShow/playgroundEnabledKits.ts`
   - (`KitShow/index.tsx` only checks that list; do not edit the allowlist there.)
5. Validate generated examples when you add templates, wrappers, or complex children.

Pre-commit also regenerates docs metadata when schema or override files change, but running the command locally makes failures easier to understand.

## How Generation Works

The generator uses two layers:

1. Base config from `kit.schema.json`
2. Kit override from `docs/_playground.overrides.json`

The base layer can infer simple things like component name, schema defaults, and props. The override layer defines the actual playground experience: useful presets, prop groupings, children, subcomponent structures, hints, wrappers, and sample data.

Every kit with a `kit.schema.json` gets a `_playground.json` unless it is listed in `NO_PLAYGROUND_KITS` in `playbook/scripts/generate-playground-configs.js` (for example, `lightbox`). Add a kit there when it should have props metadata but no playground.

## Common Fields

| Field | Purpose |
| --- | --- |
| `template` | JSX template. Use `{{props}}` where enabled props should be inserted and `{{children}}` where editable children should appear. |
| `children` | Controls the Children editor. Use multiline JSX for kits like `Nav`, `Flex`, or `List`. Optional `propInjection` can merge targeted props into every matching child tag. |
| `defaults` | Baseline values for controls. Defaults seed the UI but are not emitted until the prop is enabled, selected by a preset, required, or part of a structure mode. |
| `codegenDefaultProps` | Runtime defaults used only to decide whether generated JSX can omit an enabled prop. Use this when schema/playground defaults differ from the React kit runtime default. |
| `groups` | Sections in the props panel. Use camelCase prop names. Props not listed still appear under `Other` unless hidden. |
| `presets` | Feature pills. Each preset can set `props`, `children`, `structureMode`, or `dataPreset`. |
| `conditionals` | Disable controls until requirements are met. |
| `editableFunctionProps` | Render selected function props as editable code fields instead of handler preset dropdowns. |
| `hints` | Info/warning/error banners above the preview. |
| `hiddenProps` | Props to omit from the props panel. |
| `generatedRailsDefault` | Rails tab only. When `true`, the unmodified code panel shows the generated ERB for the starting preset instead of the first Rails docs example's source. Use it when that docs example is much longer than a starting playground example. Pair it with a Rails-first preset. |
| `emitEmptyStringProps` | Prop names for which an explicitly empty string is a meaningful value. Emits `prop=""` instead of omitting the prop when enabled and cleared. |
| `requiredProps` | Props that should always be present and non-disableable. Useful for required arrays/data like `treeData`. |
| `subcomponentProps` | Generates controls for subcomponent props from the kit schema. Says where each subcomponent's props go. See [Subcomponent Props](#subcomponent-props). |
| `customProps` | Playground-only controls not in the schema. Use `subcomponentProps` for subcomponent props that the schema documents. |
| `propTargets` | Routes a prop into a template marker other than `{{props}}`. |
| `propAliases` | Renames a playground prop when emitted. Not needed for controls generated by `subcomponentProps`. |
| `structureModes` | Alternate templates for the same kit, such as default vs subcomponent usage. |
| `propSyncOnEnable` | Switches structure/data automatically when a prop is enabled. |
| `wrapper` | Wraps generated JSX with a function component or setup code. Can be top-level or per structure mode. |
| `externalImports` | Imports from packages outside `playbook-ui`, such as `maplibre-gl`. |
| `dataPresets` | Named sample datasets, usually for table-like kits. |

## Presets

Presets should demonstrate real kit usage, not every possible prop.

```json
"presets": [
  {
    "name": "Primary",
    "props": {
      "variant": "primary"
    },
    "children": "Submit"
  },
  {
    "name": "Disabled",
    "props": {
      "disabled": true,
      "variant": "secondary"
    },
    "children": "Unavailable"
  }
]
```

Preset values are emitted in generated code because they represent the selected example.

### Platform-specific presets

The React and Rails tabs share one config. The Rails tab already hides presets that set props the Rails kit does not have. Add `platforms` when a preset only makes sense on one tab, for example JSX children, a value the Rails kit cannot accept (a date string), or a Rails-only prop:

```json
{
  "name": "Icon children",
  "platforms": ["rails"],
  "props": { "variant": "warning" },
  "children": "<%= pb_rails(\"icon\", props: { icon: \"exclamation-triangle\", size: \"sm\" }) %>"
}
```

Keep a preset with no `platforms` (or one for React) first, because the standalone Playground page and the AI usage examples start from the first preset. Preset names must be unique across platforms.

Structure modes and hints take the same `platforms` field. A preset whose `structureMode` is not on a tab is hidden there too. See [Structure Modes](#structure-modes) and [Hints](#hints).

## Children

Use `children.editable` when the user should be able to edit nested JSX.

```json
"children": {
  "editable": true,
  "default": "<NavItem link=\"#\" text=\"Photos\" />\n<NavItem active link=\"#\" text=\"Video\" />"
}
```

Any template that includes `{{children}}` will show the Children editor. If a structure mode does not include `{{children}}`, the editor is hidden for that mode.

To make children editable on only one kit page tab, keep `editable: false` and list the tab in `editablePlatforms`. A listed tab shows the editor even when its template has no `{{children}}` slot. Filter does this so its Rails presets can send ERB form children while its React tab keeps the structure mode children:

```json
"children": {
  "editable": false,
  "editablePlatforms": ["rails"],
  "default": ""
}
```

This is useful for kits where child rows/items matter, such as `Nav`, `Flex`, `List`, `Overlay`, and subcomponent examples.

### Injecting props into every child (`propInjection`)

Use `children.propInjection` when playground controls should apply to **all** matching child tags inside `{{children}}`, not just a single hard-coded child in the template.

This is opt-in. Kits without `propInjection` are unchanged. Injection only runs when the config sets it, and only for the structure modes listed in `structureModes` (if provided).

```json
"children": {
  "editable": true,
  "default": "<NavItem link=\"#\" text=\"Photos\" />\n<NavItem link=\"#\" text=\"Music\" />\n<NavItem active link=\"#\" text=\"Video\" />",
  "propInjection": {
    "component": "NavItem",
    "propTarget": "NavItem.props",
    "structureModes": ["standard"]
  }
}
```

| Field | Purpose |
| --- | --- |
| `component` | Tag name to update, such as `NavItem`, `FlexItem` or `Timeline.Item`. |
| `propTarget` | Marker key whose enabled props are injected, usually the same string used in `propTargets` (for example `NavItem.props`). |
| `structureModes` | Optional allowlist of structure mode keys. When set, injection runs only in those modes. |

How it works:

1. Enabled props routed to `propTarget` are formatted as JSX attributes.
2. Those attributes are merged onto every `<component ...>` tag in the `{{children}}` string.
3. Existing child attributes are kept, except one with the same name as an injected prop, which the injected value replaces.

`propInjection` can also be a list of these objects. `subcomponentProps` adds one per subcomponent with `"target": "propInjection"`.

Prefer this over a structure mode that wraps a single `<NavItem{{NavItem.props}} />` when the goal is to demo shared child props across a list.

Example (Nav): controls like `marginY`, `fontSize`, and `iconLeft` use the real NavItem prop names, target `NavItem.props`, and inject into every NavItem in standard mode.

`propInjection` is React-only. On the Rails tab, hide the injected props with `hiddenPropsByPlatform` so they are not emitted on the root kit.

### Children on the Rails tab

The Rails tab converts JSX children from presets and structure modes to ERB. Each JSX tag needs a Rails kit in `COMPONENT_KITS`, which is kept in two places that must match:

- `playbook-website/.../Tabs/Playground/jsxChildrenToRails.ts` (children editor and copied ERB)
- `playbook-website/app/services/playground/jsx_children_renderer.rb` (preview)

Dotted subcomponents map to Rails sub-kits, for example `Table.Row` → `table/table_row` and `Layout.Side` → `layout/sidebar`. When a React child prop has a different Rails name, add it to `RAILS_PROP_RENAMES` in both files (for example `BreadCrumbItem` `href` → `link`). `new Date("2026-04-09")` becomes `Date.parse("2026-04-09")`.

The preview renders only child kits listed in `ALLOWED_CHILD_KITS` (`playbook-website/app/services/playground/rails_playground_kits.rb`). It reads `props:` hashes as plain literals and never runs them: strings, numbers, booleans, `nil`, arrays, hashes, and `Date.parse("YYYY-MM-DD")`. A Rails-only preset can set ERB children directly when JSX cannot express the structure.

`Playground::PropFilter` checks props that kit JS or markup uses as more than text, on the root kit and on children:

- `id`, `from`, `tooltip_id` and `trigger_element_id` must be plain ids.
- `trigger_element_selector` must be one `#id` or `.class` selector. `append_to` takes the same, or `body` or `parent`.
- `tag` must be a known HTML element.
- The selector and `tag` checks also apply inside hash and array props. Nested ids are left alone, because there they are data (such as tree `id: "1"`), not element references.
- Size props such as `width`, `max_height` and `z_index` cannot end their inline CSS declaration.
- Overlay `layout` must be one known direction and size.

Copy Button, Popover and Tooltip find their trigger by id, so the Rails preview sets those ids itself (`rails_renderer.rb`, matched in `RailsCodeGenerator.ts`). Hide the matching props on the Rails tab with `hiddenPropsByPlatform`.

### Hash props passed to a JavaScript library

The Rails tab snake_cases nested hash keys (`fontSize` → `font_size`) and drops nested `data` / `style` keys. Chart `options` go to Highcharts as JSON, so they need `xAxis`, `plotOptions`, and `series[].data` as written. List such props in `VERBATIM_KEY_PROPS`, kept in two places that must match:

- `playbook-website/.../Tabs/Playground/RailsCodeGenerator.ts` (copied ERB)
- `playbook-website/app/services/playground/rails_playground_kits.rb` (preview)

Both drop `events`, `useHTML`, `renderTo`, `credits`, prototype keys, and any key ending in `formatter` from these hashes, so the preview and copied ERB match.

## Defaults

Use `defaults` to make controls start with useful values.

```json
"defaults": {
  "size": "md",
  "showCheckedChildren": true,
  "inputProps": {
    "name": "passphrase"
  }
}
```

The generated base config only seeds schema defaults that both platforms share. A `{ react, rails }` split default is left out because the same `_playground.json` serves the React and Rails tabs. Each tab's controls fall back to that platform's schema default, so set the prop here only if the playground needs a different starting value.

Defaults are not the same thing as emitted props. They seed the UI as implicit values. If you need a prop to always appear in generated code, use `requiredProps`, a preset, or structure mode `props`.

Object and array defaults prefill the JSON/JS-literal textareas when the prop is enabled.

Use `codegenDefaultProps` when the kit schema default and React runtime default intentionally differ, and generated code should omit only the actual runtime default. This does not change the props panel value; it only changes the "can this enabled prop be left out of JSX?" decision.

```json
"defaults": {
  "size": "md"
},
"codegenDefaultProps": {
  "size": "sm"
}
```

In this example, the control can still start from `md`, but selecting `md` emits `size="md"` because codegen knows the React kit would otherwise fall back to `sm`.

## Emitting Explicit Empty Strings

By default, an enabled string/enum prop control that is cleared to `""` is omitted from generated code entirely — the codegen treats "empty" the same as "unset." This is correct for most props (`href`, `text`, and the like), where an empty value has no meaning of its own.

Some props are the opposite: an explicit empty string is itself a meaningful value the kit distinguishes from "not passed." For example, `Link`'s `rel` prop defaults to `rel="noreferrer"` for any non-`child` `target`; passing `rel=""` is how a consumer opts out of that default. If the playground just omits `rel` when the field is cleared, there's no way to demonstrate that value in generated code.

Use `emitEmptyStringProps` to opt specific props into emitting `prop=""` instead of being dropped:

```json
"emitEmptyStringProps": ["rel"]
```

This is opt-in and scoped to the listed prop names only — every other prop, on every other kit, keeps the default "empty means omitted" behavior. Do not reach for this unless clearing the field is meant to represent a real, distinct value; if a prop just doesn't apply when empty, leave it out of `emitEmptyStringProps`.

## Required Props

Use `requiredProps` for props that the kit cannot render without.

```json
"requiredProps": {
  "treeData": [
    {
      "id": "people",
      "label": "People",
      "value": "people",
      "children": [
        { "id": "talent", "label": "Talent", "value": "talent" }
      ]
    }
  ]
}
```

Required props:

- are always enabled
- cannot be toggled off
- are injected into the live preview scope
- are emitted in display code as variable definitions

Templates should reference required data directly:

```json
"template": "<MultiLevelSelect\n  treeData={treeData}{{props}}\n/>"
```

## Groups

Groups organize the props panel.

```json
"groups": [
  { "name": "Content", "props": ["label", "placeholder"] },
  { "name": "State", "props": ["disabled", "error", "required"] },
  { "name": "Appearance", "props": ["size", "variant"] }
]
```

Use camelCase prop names from `kit.schema.json`.

For playground-only props from `customProps`, also use the custom prop key in groups.

## Conditionals

Conditionals disable controls that do not apply yet.

```json
"conditionals": {
  "requiredIndicator": {
    "requires": "label"
  },
  "extendedUnderline": {
    "requires": {
      "orientation": "horizontal",
      "variant": "normal"
    }
  },
  "sortIcon": {
    "structureMode": "explicit"
  }
}
```

Supported fields:

| Field | Purpose |
| --- | --- |
| `requires` | A prop must be truthy or match a value. Use a string or object. |
| `showWhen` | Extra gate with the same shapes as `requires`. |
| `structureMode` | The control is enabled only in this structure mode. |

Conditionals compare effective values, including schema defaults and override `defaults`.

## Hints

Hints show above the preview.

```json
"hints": {
  "controlled": {
    "presetName": "Controlled",
    "message": "Keep current in state and update it from onChange.",
    "type": "info"
  },
  "link_mode": {
    "when": { "link": true },
    "message": "Button renders as an anchor when link is set.",
    "type": "info"
  }
}
```

Use `presetName` for preset-specific help. Use `when` for prop-specific help. You can combine them.

Add `"platforms": ["react"]` or `["rails"]` when the message uses one platform's syntax (for example `highlight={false}` vs `highlight: false`).

`type` can be `info`, `warning`, or `error`.

## Structure Modes

Use `structureModes` when one kit has multiple JSX shapes.

```json
"structureModes": {
  "default": "simple",
  "modes": {
    "simple": {
      "label": "Simple",
      "template": "<Card{{props}}>\n  {{children}}\n</Card>",
      "children": "Card content"
    },
    "header_body": {
      "label": "Header + Body",
      "template": "<Card{{props}}>\n  <Card.Header{{Card.Header.props}}>Header</Card.Header>\n  <Card.Body>{{children}}</Card.Body>\n</Card>",
      "children": "Body content",
      "props": {
        "padding": "none"
      },
      "propTargets": {
        "headerColor": "Card.Header.props"
      }
    }
  }
}
```

Each mode can define:

| Field | Purpose |
| --- | --- |
| `label` | Label in the Structure selector. |
| `template` | JSX template for this structure. |
| `children` | Mode-specific default children. |
| `props` | Mode-specific props that are enabled by default. |
| `imports` | Additional imports from `playbook-ui`. |
| `externalImports` | Imports outside `playbook-ui`. |
| `wrapper` | Mode-specific wrapper. |
| `propTargets` | Mode-specific target routing. |
| `propAliases` | Mode-specific aliases. |
| `platforms` | Limit the mode (and presets that select it) to these tabs, such as `["react"]` for a template that needs hooks or JSX props. |

## Subcomponent Props

Subcomponent props documented in the kit schema's `subcomponents` (see [AI metadata](./AI_METADATA.md#subcomponents)) get generated controls. Say where each subcomponent's props go with `subcomponentProps`:

```json
"subcomponentProps": {
  "Card.Header": { "target": "Card.Header.props" },
  "Timeline.Item": { "target": "propInjection", "structureModes": ["standard"] }
}
```

| Field | Purpose |
| --- | --- |
| `target` | A template marker (`"Card.Header.props"` for `<Card.Header{{Card.Header.props}}>`), or `"propInjection"` to merge the props into every matching tag in `{{children}}`. |
| `include` | Optional. Which props become controls. Own props, plus global props or `onClick` when the subcomponent accepts them. |
| `structureModes` | Optional, `propInjection` only. The structure modes the injection runs in. |
| `note` | Optional. Replaces the generated note under the control group, or `false` to drop it. |
| `rails` | Optional. Props whose controls also show on the Rails tab. Only for kits whose Rails playground renders that subcomponent (Flex's `flex/flex_item`, Progress Step's `progress_step/progress_step_item`). |

The generator types each control from the schema (values, defaults), groups them as "Card.Header props", and hides them on the Rails tab unless they are listed in `rails`. The key is the subcomponent and prop name, `Card.Header:headerColor`, so it never clashes with a parent prop; generated code and labels use the real name, `headerColor`. Use that key in presets, structure mode `props`, `defaults`, `conditionals` and `hints`:

```json
{ "name": "Item Props", "structureMode": "standard", "props": { "Timeline.Item:iconColor": "royal" } }
```

Which props can be controls depends on the target:

- **A marker** (`Card.Header`, or Table's single `<Table.Header{{Table.Header.props}}>`) sits on one tag, so every own prop is a control unless `include` narrows it.
- **`propInjection` into a repeating subcomponent** (`count: "many"`, such as `Timeline.Item` or `ListItem`): only props listed as `shared` in the kit's `docs/_subcomponents.json` can be controls, because one value is applied to every item. Per-item props (`active`, `status`, `dragId`, …) stay in the children JSX, and the control group gets a note pointing there.

```json
// docs/_subcomponents.json
{ "Timeline.Item": { "shared": ["iconColor", "lineStyle", "showCurrentYear", "onClick"] } }
```

When the current structure mode has no target for a subcomponent (no marker in its template, or a `propInjection` that doesn't run in it), its controls are hidden, unless `propSyncOnEnable` switches to a structure mode that has one. Function props such as `onClick` use the handler presets.

To adjust one generated control, add only the fields to change under its key in `customProps`, such as a `description`; the rest still comes from the schema.

Unknown subcomponents, props or keys, a missing marker, a non-shared prop injected into a repeating subcomponent, and a `rails` prop that isn't a control fail generation.

### Props that are not in the schema

When a subcomponent prop isn't in the schema, create playground-only controls with `customProps` and route them with `propTargets`. A prop routed to a subcomponent that the schema does document (`"headerColor": "Card.Header.props"`) gets its definition and default copied from the schema into `customProps`, and is hidden on the Rails tab. An authored `customProps` entry wins.

**Prefer the real prop names developers pass** (`text`, `active`, `marginY`, `iconLeft`) so the props panel matches generated code. Avoid inventing prefixed names like `navItemText` unless the real name collides with a parent kit prop (for example Nav’s own `link` vs NavItem `link`).

### Apply props to every child (preferred for lists)

Use `children.propInjection` so enabled child props merge into every matching tag in `{{children}}`. See [Injecting props into every child](#injecting-props-into-every-child-propinjection).

```json
{
  "children": {
    "editable": true,
    "default": "<NavItem link=\"#\" text=\"Photos\" />\n<NavItem link=\"#\" text=\"Music\" />",
    "propInjection": {
      "component": "NavItem",
      "propTarget": "NavItem.props",
      "structureModes": ["standard"]
    }
  },
  "customProps": {
    "text": { "type": "string", "platforms": ["react"] },
    "active": { "type": "boolean", "platforms": ["react"], "default": false },
    "marginY": {
      "type": "enum",
      "platforms": ["react"],
      "values": ["none", "xxs", "xs", "sm", "md", "lg", "xl"]
    }
  },
  "propTargets": {
    "text": "NavItem.props",
    "active": "NavItem.props",
    "marginY": "NavItem.props"
  },
  "groups": [
    {
      "name": "NavItem Props",
      "props": ["text", "active", "marginY"]
    }
  ]
}
```

No `propAliases` are needed when the playground control name already matches the emitted prop.

### Single hard-coded child in the template

When you need one controlled child (or a parent/child structure like collapsible Nav), put a marker on that tag instead of injecting into all children:

```json
{
  "structureModes": {
    "default": "collapsible",
    "modes": {
      "collapsible": {
        "label": "Collapsible NavItem",
        "template": "<Nav{{props}}>\n  <NavItem{{NavItem.props}}>\n    {{children}}\n  </NavItem>\n</Nav>",
        "children": "<NavItem link=\"#\" text=\"City\" />",
        "props": {
          "collapsible": true,
          "text": "Overview"
        }
      }
    }
  },
  "customProps": {
    "text": { "type": "string", "platforms": ["react"] },
    "collapsible": { "type": "boolean", "platforms": ["react"], "default": false }
  },
  "propTargets": {
    "text": "NavItem.props",
    "collapsible": "NavItem.props"
  }
}
```

Use `propSyncOnEnable` if turning on a prop should switch to that structure:

```json
"propSyncOnEnable": {
  "collapsible": { "structureMode": "collapsible" }
}
```

### When names collide with the parent kit

If a child prop shares a name with the parent (for example both have `link`), either:

- keep the parent prop on `{{props}}` and set the child value in children JSX / structure mode `props`, or
- use a mode-specific `propTargets` override so `link` routes to `NavItem.props` only in that mode, or
- as a last resort, use a prefixed `customProps` key plus `propAliases` (older FlexItem-style pattern).

This same targeting pattern works for `FlexItem`, `Map.Controls`, `AdvancedTable.Header`, or any child/subcomponent surface.

## Wrappers And State

Use `wrapper` when the example needs state, callbacks, refs, effects, or a provider.

```json
{
  "template": "<Passphrase\n  onChange={(event) => setInput(event.target.value)}\n  value={input}{{props}}\n/>",
  "wrapper": "const PassphrasePlayground = () => {\n  const [input, setInput] = useState('')\n\n  return {{component}}\n}\n\n<PassphrasePlayground />",
  "externalImports": [
    "import React, { useState } from 'react'"
  ],
  "hiddenProps": ["onChange", "value"]
}
```

Wrappers can be top-level, like above, or inside a structure mode.

The wrapper must include `{{component}}`; the generator replaces it with the generated JSX.

Use wrapper examples for:

- controlled inputs
- stateful pagination
- fullscreen open/close demos
- provider requirements
- third-party setup such as maps
- refs/effects

## Imports

Use `imports` for extra exports from `playbook-ui`:

```json
"imports": ["mapTheme"]
```

Use `externalImports` for packages outside `playbook-ui`:

```json
"externalImports": [
  "import React, { useEffect, useRef, useState } from 'react'",
  "import * as maplibregl from 'maplibre-gl'"
]
```

For live preview, the package must also be available in the Playground scope. If a kit needs a new third-party runtime in preview, update `PlaygroundPreview.tsx` or another shared scope path as needed.

## Data Presets

Use `dataPresets` for large sample data, especially tables.

```json
"dataPresets": {
  "presets": {
    "default": {
      "label": "Default",
      "columnDefinitionsFile": "advanced_table_column_definitions_standard.json",
      "tableDataFile": "advanced_table_mock_data.json"
    },
    "with_ids": {
      "label": "Data with row IDs",
      "columnDefinitionsFile": "advanced_table_column_definitions_standard.json",
      "tableDataFile": "advanced_table_mock_data_with_id.json"
    }
  }
}
```

Files are relative to the kit `docs/` folder and cannot escape that folder. The generator inlines file contents into `_playground.json`.

Use `propSyncOnEnable` to switch sample data when a prop needs it:

```json
"propSyncOnEnable": {
  "selectableRows": { "dataPreset": "with_ids" },
  "enableSorting": { "structureMode": "explicit" }
}
```

Presets can also select data:

```json
{
  "name": "Selectable Rows",
  "dataPreset": "with_ids",
  "props": {
    "selectableRows": true
  }
}
```

### Data presets on the Rails tab

Data presets take the same `platforms` field as presets. Advanced Table's `column_sort` is React-only, and its Rails tab gets `column_styling_rails`, because Rails column colors are Background tokens, not hex values.

The Rails preview never renders rows sent by the browser. It sends the active preset key as `data_preset`, and the server reads that preset's `tableData` from `_playground.json` (or `requiredProps.tableData` when the key is unknown). Columns stay editable and go through `Playground::PropFilter`. Add `railsTableData` to name the docs variable that holds the same rows, so the copied ERB passes it instead of inlining the rows. It defaults to `@table_data`:

```json
"with_ids": {
  "label": "Data with row IDs",
  "columnDefinitionsFile": "advanced_table_column_definitions_standard.json",
  "tableDataFile": "advanced_table_mock_data_with_id.json",
  "railsTableData": "@table_data_with_id"
}
```

Nested prop keys are snake_cased for Rails, except `cellAccessors`, which the Rails Advanced Table reads in camelCase (`CAMEL_CASE_KEYS` in `Playground::PropFilter` and `RAILS_CAMEL_CASE_KEYS` in `RailsCodeGenerator.ts`).

## Hiding Props

Use `hiddenProps` for props that should not be user-editable in the props panel.

```json
"hiddenProps": ["onChange", "value", "htmlOptions"]
```

Good reasons to hide props:

- the playground wrapper owns the prop
- the prop cannot be usefully edited in JSON
- the prop is internal/noisy
- the prop is represented by a custom playground control instead

Use `hiddenPropsByPlatform` to hide a prop on only one tab. For example, Image's Rails `on_error` is an inline JavaScript string the Rails preview never renders, so it is hidden on Rails but kept on React:

```json
"hiddenPropsByPlatform": { "rails": ["onError"] }
```

Use `defaultsByPlatform` when one tab needs a different starting value than `defaults`, usually because the prop has a different shape there. It is merged over `defaults` on that tab only. Filter's React `filters` is an object of names to values, while Rails takes an array of `name`/`value` hashes:

```json
"defaultsByPlatform": {
  "rails": { "filters": [{ "name": "Full Name", "value": "John Wick" }] }
}
```

A structure mode tagged with `platforms` is also skipped as a default on other tabs, so its props (for example Filter's React-only `double`) never reach that tab's code.

The standalone Playground page renders React only, so it also hides `hiddenPropsByPlatform.react`.

The Rails preview limits two props that reach raw markup. Kits write `input_options` onto their `<input>` as attributes, so `Playground::PropFilter` keeps only plain form attributes (`name`, `value`, `required`, `accept` and similar) with plain values, and drops the rest, such as `on*` handlers. An `id` must be a plain element id. Rich Text Editor loads `value` into the editor as HTML, so the preview takes it as plain text only and leaves out values with `<` or `>`. `RailsCodeGenerator.ts` applies both rules, so copied ERB matches the preview.

Props that Rails writes as inline JavaScript or free-form attributes are never rendered in the preview: `on_error`, `onchange` (Select), `onkeyup` (Textarea) and `attributes` (Select). Hide them on the Rails tab with `hiddenPropsByPlatform`, and add a new one to `BLOCKED_PROP_NAMES` in `Playground::PropFilter`. `id` works on every Rails kit, but only as a plain element id. To show an `id` control on the Rails tab, add it under `customProps`.

Previews also remove inline `<script>` tags. If a Rails kit's behavior lives in an inline script (Date Picker, Selectable Card `display_input`, Selectable List), `LiveExampleRails.tsx` has to start it inside the preview.

## Gotchas

### Do not edit `_playground.json`

Edit `_playground.overrides.json`, then regenerate. Generated files are overwritten by the script and pre-commit hook.

### Use valid JSX in templates and children

The generator parses strings as JSX. If a snippet is complex, validate the generated output before shipping.

### Avoid raw JSX object literals in templates

The generator uses `{{...}}` markers. Inline JSX like this inside `template` can be mistaken for a marker:

```jsx
<div style={{ position: 'relative' }} />
```

Prefer a wrapper variable:

```json
{
  "template": "<div style={containerStyle}>{{children}}</div>",
  "wrapper": "const containerStyle = { position: 'relative' }\n\n{{component}}"
}
```

Object props generated from actual prop values are fine; this gotcha is only about raw `{{ ... }}` in template strings.

### If live preview says a variable is undefined, check wrappers

If the template uses `setInput`, `mapContainerRef`, `mapInstance`, or similar, the active wrapper must define it. A wrapper can live at the root config or inside a structure mode.

### If a prop belongs to a child component, use `subcomponentProps`

Do not add fake props to `kit.schema.json` just for the playground. If the schema's `subcomponents` documents the prop, use `subcomponentProps`. Otherwise add it under `customProps` and target it with `propTargets`. Prefer real prop names so the panel matches what developers write. Use `propAliases` only when a prefix is required to avoid colliding with the parent kit. To apply the same props to every child in `{{children}}`, use `children.propInjection` (opt-in; other kits are unaffected).

### If a kit needs required data, use `requiredProps`

Do not put required data only in `defaults`. Defaults seed controls but may not emit required props. Put required render data in `requiredProps` and reference it from the template.

### If the schema default differs from the React kit default, use `codegenDefaultProps`

Do not change a kit default just to make the playground emit a prop. Add the real React runtime default to `codegenDefaultProps` in `docs/_playground.overrides.json`, then regenerate `_playground.json`.

### If a prop's empty string is a real value, use `emitEmptyStringProps`

Clearing an enabled string/enum control normally drops the prop from generated code. If the kit gives `""` its own meaning (for example `Link`'s `rel=""`), add the prop name to `emitEmptyStringProps` so the playground can demonstrate it instead of silently omitting it.

## Manual Commands

```bash
# Preferred: regenerate schemas + global props values + all playgrounds
yarn generate:docs-metadata

# Generate one kit playground only
cd playbook
yarn generate:playground-configs --kit=<kit_name> --overwrite

# Generate all kit playgrounds only
cd playbook
yarn generate:playground-configs --overwrite

# Debug base config without overrides
cd playbook
yarn generate:playground-configs --kit=<kit_name> --overwrite --base-only
```

## Review Checklist

Before handing off a playground override:

- The kit is in `PLAYGROUND_ENABLED_KITS` (`playgroundEnabledKits.ts`) if it should be visible.
- `docs/_playground.overrides.json` is valid JSON.
- `docs/_playground.json` was regenerated.
- Presets demonstrate real usage patterns.
- Required data is in `requiredProps`, not just `defaults`.
- Subcomponent props from the schema use `subcomponentProps`; repeating subcomponents list their `shared` props in `docs/_subcomponents.json`.
- Other child props use `customProps` and `propTargets` with real prop names; use `propAliases` only for name collisions.
- Shared list-item props use `children.propInjection` when they should apply to every matching child tag.
- Wrappers define every variable used by the template.
- Complex children/templates parse as JSX.
- `git diff --check` is clean.
