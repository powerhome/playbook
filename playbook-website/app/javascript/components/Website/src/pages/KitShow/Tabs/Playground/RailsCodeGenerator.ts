import {
  PropValue,
  PropDefinition,
} from "./types";
import { resolveSchemaDefaultForPlatform } from "./utils";
import {
  ADVANCED_TABLE_ACTIONS_ERB,
  advancedTableActionsScript,
  advancedTableColumns,
  advancedTableRowStyling,
  hasAdvancedTableActions,
} from "./railsAdvancedTable";
import {
  childrenToBlockLines,
  extractJsxText,
  formatBodyProps,
  looksLikeJsxChildren,
  looksLikeRailsChildren,
  parseJsxBodyChildren,
  rubyString,
  wrapFlexOutput,
} from "./jsxChildrenToRails";
import { isSubcomponentControl } from "./subcomponentControls";

function formatRailsPropName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/-/g, "_")
    .toLowerCase();
}

function getRawJsExpression(value: unknown): string | null {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof (value as Record<string, unknown>).__playgroundCode === "string"
  ) {
    const expression = (value as Record<string, string>).__playgroundCode.trim();
    return expression.length > 0 ? expression : null;
  }

  return null;
}

function shouldSkipEmitWhenMatchesSchemaDefault(
  propDefinitions: Record<string, PropDefinition>,
  name: string,
  propValue: PropValue,
  platform: "react" | "rails"
): boolean {
  const schemaDefault = resolveSchemaDefaultForPlatform(propDefinitions[name], platform);
  if (schemaDefault === undefined) return false;
  if (propValue.value !== schemaDefault) return false;
  const value = propValue.value;
  if (value !== null && typeof value === "object") return false;
  return true;
}

// Props whose hashes go to a JavaScript library as written (Highcharts
// options), so copied ERB keeps keys like xAxis and plotOptions.
// Same map as Playground::RailsPlaygroundKits::VERBATIM_KEY_PROPS.
const VERBATIM_KEY_PROPS: Record<string, string[]> = {
  pb_bar_graph: ["options"],
  pb_circle_chart: ["options"],
  pb_gauge_chart: ["options"],
  pb_line_graph: ["options"],
};

const isVerbatimKeyProp = (kitName: string | undefined, name: string): boolean =>
  Boolean(kitName && VERBATIM_KEY_PROPS[kitName]?.includes(name));

// Keep in sync with BLOCKED_CHART_OPTION_KEYS in Playground::PropFilter: the
// preview drops these, so copied ERB leaves them out too.
const BLOCKED_CHART_OPTION_KEYS = ["__proto__", "constructor", "prototype", "credits", "events", "renderTo", "useHTML"];

const isBlockedChartOptionKey = (key: string): boolean =>
  BLOCKED_CHART_OPTION_KEYS.includes(key) || key.toLowerCase().endsWith("formatter");

// Highcharts maps series `keys` entries such as "dataLabels.useHTML" onto
// point options. Same rule as neutralize_chart_keys in Playground::PropFilter:
// rename unsafe or non-string entries in place so tuple positions stay aligned.
const neutralizeChartKeys = (keys: unknown[]): string[] =>
  keys.map((entry) =>
    typeof entry === "string" && !entry.split(".").some(isBlockedChartOptionKey) ? entry : "pbIgnored"
  );

function formatRubyHashKey(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ? key : rubyString(key);
}

// Nested keys Rails kits read in camelCase (Advanced Table column cellAccessors).
// Keep in sync with CAMEL_CASE_KEYS in Playground::PropFilter.
const RAILS_CAMEL_CASE_KEYS = new Set(["cellAccessors"]);

function formatNestedRailsKey(key: string): string {
  return RAILS_CAMEL_CASE_KEYS.has(key) ? key : formatRailsPropName(key);
}

function formatRubyValue(value: unknown, depth = 0, keepKeys = false): string {
  const rawExpression = getRawJsExpression(value);
  if (rawExpression) {
    return `/* unsupported: ${rawExpression} */ nil`;
  }

  if (value === null) return "nil";
  if (value === undefined) return "nil";
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "string") {
    return rubyString(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatRubyValue(item, depth + 1, keepKeys)).join(", ")}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([key]) => !keepKeys || !isBlockedChartOptionKey(key)
    );
    if (entries.length === 0) return "{}";
    const indent = "  ".repeat(depth + 1);
    const inner = entries
      .map(([key, nested]) => {
        const rubyKey = formatRubyHashKey(keepKeys ? key : formatNestedRailsKey(key));
        const value = keepKeys && key === "keys" && Array.isArray(nested) ? neutralizeChartKeys(nested) : nested;
        return `${indent}${rubyKey}: ${formatRubyValue(value, depth + 1, keepKeys)}`;
      })
      .join(",\n");
    return `{\n${inner}\n${"  ".repeat(depth)}}`;
  }

  return JSON.stringify(value);
}

// Keep in sync with ISO_DATE in Playground::PropFilter.
const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-](\d{2}):?(\d{2}))?)?$/;

const isValidIsoParts = (match: RegExpMatchArray): boolean => {
  const [year, month, day] = [1, 2, 3].map((index) => Number(match[index]));
  const [hour, minute, second, offsetHour, offsetMinute] = match
    .slice(4)
    .map((part) => (part === undefined ? undefined : Number(part)));
  // setUTCFullYear (not Date.UTC) so years 0–99 are not mapped to 1900–1999.
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, day);
  const below = (part: number | undefined, max: number) => part === undefined || part < max;

  return (
    calendarDate.getUTCFullYear() === year &&
    calendarDate.getUTCMonth() === month - 1 &&
    calendarDate.getUTCDate() === day &&
    below(hour, 24) &&
    below(minute, 60) &&
    below(second, 60) &&
    below(offsetHour, 24) &&
    below(offsetMinute, 60)
  );
};

// Keep in sync with NUMERIC_STRING in Playground::PropFilter.
const NUMERIC_STRING_PATTERN = /^-?\d+(\.\d+)?$/;

// Keep in sync with Playground::PropFilter (RICH_TEXT_MARKUP, INPUT_OPTION_KEYS,
// PLAIN_ELEMENT_ID): Rich Text Editor's value is plain text only, and input_options
// keeps only plain form attributes with plain values (id must be a plain element id).
const RICH_TEXT_MARKUP = /[<>]/;
const PLAIN_ELEMENT_ID = /^[A-Za-z][\w-]{0,99}$/;
const INPUT_OPTION_KEYS = new Set([
  "accept", "autocomplete", "checked", "classname", "disabled", "id", "max", "maxlength", "min",
  "minlength", "multiple", "name", "pattern", "placeholder", "readonly", "required", "step", "title", "value",
]);

const safeInputOption = ([key, option]: [string, unknown]): boolean =>
  INPUT_OPTION_KEYS.has(key) &&
  (key === "id"
    ? typeof option === "string" && PLAIN_ELEMENT_ID.test(option)
    : ["string", "number", "boolean"].includes(typeof option));

const filterInputOptions = (value: unknown): Record<string, unknown> | null => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;

  const options = Object.fromEntries(Object.entries(value).filter(safeInputOption));
  return Object.keys(options).length > 0 ? options : null;
};

// PropFilter also filters input_options inside other hash props.
const filterNestedInputOptions = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(filterNestedInputOptions);
  if (typeof value !== "object" || value === null) return value;

  return Object.fromEntries(
    Object.entries(value).flatMap(([key, nested]) => {
      if (formatRailsPropName(key) !== "input_options") return [[key, filterNestedInputOptions(nested)]];

      const options = filterInputOptions(nested);
      return options ? [[key, options]] : [];
    }),
  );
};

// Leaves out what the preview drops, so copied ERB matches it.
const previewPropValues = (
  kitName: string,
  propValues: Record<string, PropValue>,
): Record<string, PropValue> => {
  const { id, value, inputOptions } = propValues;
  const emitted = Object.fromEntries(
    Object.entries(propValues).map(([name, prop]) => [name, { ...prop, value: filterNestedInputOptions(prop.value) }]),
  );

  if (value?.enabled && kitName === "rich_text_editor" && (typeof value.value !== "string" || RICH_TEXT_MARKUP.test(value.value))) {
    emitted.value = { ...value, enabled: false };
  }
  if (id?.enabled && !PLAIN_ELEMENT_ID.test(String(id.value))) {
    emitted.id = { ...id, enabled: false };
  }
  if (inputOptions?.enabled) {
    const options = filterInputOptions(inputOptions.value);
    emitted.inputOptions = options ? { ...inputOptions, value: options } : { ...inputOptions, enabled: false };
  }
  return emitted;
};

const formatRailsPropValue = (
  name: string,
  value: unknown,
  definition: PropDefinition,
  kitName?: string
): string | null => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  // Depth 2 lines the (often long) chart hash up under `props: {`.
  if (isVerbatimKeyProp(kitName, name) && typeof value === "object") {
    return `${formatRailsPropName(name)}: ${formatRubyValue(value, 2, true)}`;
  }

  const propType = String(definition.type ?? "any").toLowerCase();
  const rawExpression = getRawJsExpression(value);
  if (rawExpression) {
    return `${formatRailsPropName(name)}: /* unsupported: ${rawExpression} */ nil`;
  }

  if (Array.isArray(value)) {
    return `${formatRailsPropName(name)}: ${formatRubyValue(value)}`;
  }

  // kit.schema `Date`: Playbook::Props::Date needs a Date object, so parse ISO
  // strings the same way Playground::PropFilter does for the preview. Invalid
  // ISO dates are omitted, matching the preview, which drops them.
  if (/\bdate\b/.test(propType) && typeof value === "string") {
    const trimmed = value.trim();
    const match = trimmed.match(ISO_DATE_PATTERN);
    if (match) {
      if (!isValidIsoParts(match)) return null;

      const parser = match[4] === undefined ? "Date" : "DateTime";
      return `${formatRailsPropName(name)}: ${parser}.parse(${JSON.stringify(trimmed)})`;
    }
  }

  if (propType === "boolean") {
    return `${formatRailsPropName(name)}: ${value === true}`;
  }

  if (
    propType.includes("boolean") &&
    propType.includes("|") &&
    typeof value === "boolean"
  ) {
    return `${formatRailsPropName(name)}: ${value === true}`;
  }

  if (propType.includes("number") && typeof value === "number") {
    return `${formatRailsPropName(name)}: ${value}`;
  }

  // Split-typed props (React string, Rails number) share presets; emit the
  // number unquoted, matching Playground::PropFilter, so copied ERB renders.
  // Leading zeros are stripped (Ruby would read 010 as octal 8), matching
  // Number("010") in NumberControl. Blank and non-numeric values are omitted,
  // matching the preview, which drops them.
  if (definition.clearableNumber && typeof value === "string") {
    const trimmed = value.trim();
    if (!NUMERIC_STRING_PATTERN.test(trimmed)) return null;
    return `${formatRailsPropName(name)}: ${trimmed.replace(/^(-?)0+(?=\d)/, "$1")}`;
  }

  if (
    propType.startsWith("{") ||
    (typeof value === "object" &&
      value !== null &&
      !Array.isArray(value) &&
      !(value instanceof Date))
  ) {
    return `${formatRailsPropName(name)}: ${formatRubyValue(value)}`;
  }

  if (propType === "enum" || definition.values?.length) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return `${formatRailsPropName(name)}: ${value}`;
    }
    if (typeof value === "string" && value.trim()) {
      return `${formatRailsPropName(name)}: ${rubyString(value)}`;
    }
    return null;
  }

  if (propType === "string" || propType.includes("string")) {
    if (typeof value === "string" && value.trim()) {
      return `${formatRailsPropName(name)}: ${rubyString(value)}`;
    }
    return null;
  }

  if (typeof value === "string") {
    return `${formatRailsPropName(name)}: ${rubyString(value)}`;
  }

  if (typeof value === "object" && value !== null) {
    return `${formatRailsPropName(name)}: ${formatRubyValue(value)}`;
  }

  return `${formatRailsPropName(name)}: ${formatRubyValue(value)}`;
};

function buildPropsBlock(lines: string[]): string | null {
  if (lines.length === 0) return null;
  return `props: {\n${lines.join(",\n")}\n  }`;
}

function buildPbRailsBlock(
  kitName: string,
  propsBlock: string | null,
  childLines: string[]
): string {
  const opener = propsBlock
    ? `<%= pb_rails("${kitName}", ${propsBlock}) do %>`
    : `<%= pb_rails("${kitName}") do %>`;
  return [opener, ...childLines, `<% end %>`].join("\n");
}

interface GenerateRailsCodeOptions {
  kitName: string;
  propValues: Record<string, PropValue>;
  propDefinitions: Record<string, PropDefinition>;
  children?: string;
  structureMode?: string | null;
  /** Advanced Table: the docs variable for the active data preset's rows. */
  tableDataVariable?: string;
  /** Advanced Table: the active data preset's columns, used when the edited ones are empty. */
  presetColumnDefinitions?: unknown;
}

/** `key: value` Ruby hash entries for the enabled props, skipping Rails schema defaults. */
export const formatRailsPropEntries = (
  propValues: Record<string, PropValue>,
  propDefinitions: Record<string, PropDefinition>,
  kitName?: string
): string[] => {
  const entries: string[] = [];

  Object.entries(propValues).forEach(([name, propValue]) => {
    // Subcomponent controls (`FlexItem:grow`) never go on the kit itself; see formatSubcomponentRailsProps.
    if (!propValue.enabled || isSubcomponentControl(name)) return;

    const definition = propDefinitions[name] || {
      type: "any",
      platforms: ["rails"] as const,
    };

    if (
      shouldSkipEmitWhenMatchesSchemaDefault(
        propDefinitions,
        name,
        propValue,
        "rails"
      )
    ) {
      return;
    }

    const formatted = formatRailsPropValue(name, propValue.value, definition, kitName);
    if (formatted) {
      entries.push(formatted);
    }
  });

  return entries;
};

/** Props block lines for one subcomponent's Rails controls (`FlexItem:grow` => `grow: true`). */
const formatSubcomponentRailsProps = (
  propValues: Record<string, PropValue>,
  propDefinitions: Record<string, PropDefinition>,
  subcomponent: string
): string[] => {
  const prefix = `${subcomponent}:`;
  const values: Record<string, PropValue> = {};
  const definitions: Record<string, PropDefinition> = {};
  Object.entries(propValues).forEach(([key, value]) => {
    if (!key.startsWith(prefix) || !propDefinitions[key]?.platforms?.includes("rails")) return;
    const name = key.slice(prefix.length);
    values[name] = value;
    definitions[name] = propDefinitions[key];
  });
  return formatRailsPropEntries(values, definitions).map((entry) => `    ${entry}`);
};

// Keep in sync with MAX_PAGINATION_PAGES / bounded_integer in rails_renderer.rb.
export const MAX_PAGINATION_PAGES = 200;

const boundedInteger = (value: unknown, min: number, max: number): number => {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(parsed)) return min;
  return Math.min(Math.max(parsed, min), max);
};

// Rails Pagination takes a will_paginate collection and the view. The preview
// builds WillPaginate::Collection.new(current, 1, total) from the playground's
// page controls, so the copied ERB does the same.
const generatePaginationCode = (
  propValues: Record<string, PropValue>,
  propDefinitions: Record<string, PropDefinition>
): string => {
  const pageValue = (name: string) =>
    propValues[name]?.enabled ? propValues[name].value : undefined;
  const total = boundedInteger(pageValue("total"), 1, MAX_PAGINATION_PAGES);
  const current = boundedInteger(pageValue("current"), 1, total);
  const otherProps = Object.fromEntries(
    Object.entries(propValues).filter(([name]) => !["current", "total", "model", "view"].includes(name))
  );

  const lines = [
    `    model: WillPaginate::Collection.new(${current}, 1, ${total})`,
    "    view: self",
    ...formatRailsPropEntries(otherProps, propDefinitions).map((entry) => `    ${entry}`),
  ];

  return [
    "<%# model is your will_paginate collection, e.g. @users = User.paginate(page: params[:page]) %>",
    `<%= pb_rails("pagination", ${buildPropsBlock(lines)}) %>`,
  ].join("\n");
};

// Keep in sync with ADVANCED_TABLE_ID in rails_renderer.rb.
const ADVANCED_TABLE_ID = "advanced_table_playground";
const RAILS_INSTANCE_VARIABLE = /^@[a-z_][a-z0-9_]*$/;

// The Rails Advanced Table preview renders the data preset's rows on the server,
// so copied ERB passes the docs variable holding the same rows instead of
// inlining them. The action bar and row ids need an id, like the docs examples.
const generateAdvancedTableCode = (
  propValues: Record<string, PropValue>,
  propDefinitions: Record<string, PropDefinition>,
  tableDataVariable = "@table_data",
  presetColumnDefinitions?: unknown
): string => {
  const variable = RAILS_INSTANCE_VARIABLE.test(tableDataVariable) ? tableDataVariable : "@table_data";
  const { tableData: _tableData, columnDefinitions, rowStyling, ...otherProps } = propValues;
  const cleanedProps: Record<string, PropValue> = {
    columnDefinitions: { value: advancedTableColumns(columnDefinitions?.value, presetColumnDefinitions), enabled: true },
    ...otherProps,
    ...(rowStyling && { rowStyling: { ...rowStyling, value: advancedTableRowStyling(rowStyling.value) } }),
  };

  const hasActions = hasAdvancedTableActions(propValues);

  const lines = [
    `    id: ${JSON.stringify(ADVANCED_TABLE_ID)}`,
    `    table_data: ${variable}`,
    ...formatRailsPropEntries(cleanedProps, propDefinitions).map((entry) => `    ${entry}`),
    ...(hasActions ? ["    actions: actions"] : []),
  ];

  return [
    `<%# ${variable} is the docs mock data. Pass your own array of row hashes. %>`,
    ...(hasActions ? [ADVANCED_TABLE_ACTIONS_ERB] : []),
    `<%= pb_rails("advanced_table", ${buildPropsBlock(lines)}) %>`,
    ...(hasActions ? [`\n${advancedTableActionsScript(ADVANCED_TABLE_ID)}`] : []),
  ].join("\n");
};

// Keep in sync with the trigger ids in rails_renderer.rb.
const COPY_BUTTON_ID = "rails-playground-copy-button";
const POPOVER_TRIGGER_ID = "rails-playground-popover-trigger";
const POPOVER_TOOLTIP_ID = "rails-playground-popover";
const TOOLTIP_TRIGGER_ID = "rails-playground-tooltip-trigger";
const TOOLTIP_ID = "rails-playground-tooltip";

export const generateRailsCode = ({
  kitName,
  propValues,
  propDefinitions,
  children,
  structureMode,
  tableDataVariable,
  presetColumnDefinitions,
}: GenerateRailsCodeOptions): string => {
  if (kitName === "pagination") {
    return generatePaginationCode(propValues, propDefinitions);
  }

  if (kitName === "advanced_table") {
    return generateAdvancedTableCode(propValues, propDefinitions, tableDataVariable, presetColumnDefinitions);
  }

  const enabledProps = formatRailsPropEntries(previewPropValues(kitName, propValues), propDefinitions, kitName).map(
    (entry) => `    ${entry}`
  );

  const propsBlock = buildPropsBlock(enabledProps);

  const textPropEnabled =
    propValues.text?.enabled && Boolean(propValues.text?.value);
  const jsxBody = parseJsxBodyChildren(children);
  const cardUsesDarkSurface =
    kitName === "card" &&
    propValues.background?.enabled &&
    propValues.background?.value === "dark";
  // Like the preview, text replaces plain text children only, not nested kits.
  const textReplacesChildren =
    textPropEnabled && !looksLikeRailsChildren(children) && !looksLikeJsxChildren(children);
  const hasPlainChildren = Boolean(
    children && children.trim().length > 0 && !textReplacesChildren && !jsxBody
  );

  const dialogId = "dialog-playground-example";
  const dialogPropsWithIds = () => {
    const props = [...enabledProps];
    if (!props.some((line) => line.includes("id:"))) {
      props.unshift(`    id: ${JSON.stringify(dialogId)}`);
    }
    if (
      propValues.confirmButton?.enabled &&
      propValues.confirmButton?.value &&
      !props.some((line) => line.includes("confirm_button_id:"))
    ) {
      props.push(`    confirm_button_id: ${JSON.stringify(`${dialogId}-confirm`)}`);
    }
    if (
      propValues.cancelButton?.enabled &&
      propValues.cancelButton?.value &&
      !props.some((line) => line.includes("cancel_button_id:"))
    ) {
      props.push(`    cancel_button_id: ${JSON.stringify(`${dialogId}-cancel`)}`);
    }
    return props;
  };

  const dialogTrigger = `<%= pb_rails("button", props: { text: "Open Dialog", data: { "open-dialog": ${JSON.stringify(dialogId)} } }) %>`;
  const dialogPropsBlock = () =>
    buildPropsBlock(dialogPropsWithIds()) ?? `props: { id: ${JSON.stringify(dialogId)} }`;

  const cardPropsWithoutHeader = () =>
    enabledProps.filter(
      (line) =>
        !line.includes("header_color:") &&
        !line.includes("header_color_striped:")
    );

  const formatCardHeaderProps = (): string[] => {
    const headerProps: string[] = ['    padding: "sm"'];

    const headerColor = propValues.headerColor;
    if (headerColor?.enabled && headerColor.value) {
      headerProps.push(
        `    header_color: ${rubyString(String(headerColor.value))}`
      );
    }

    const headerColorStriped = propValues.headerColorStriped;
    if (headerColorStriped?.enabled && headerColorStriped.value === true) {
      headerProps.push("    header_color_striped: true");
    }

    return headerProps;
  };

  if (kitName === "flex" && structureMode === "controlled_flex_item") {
    const flexPropsBlock = buildPropsBlock(enabledProps);
    const flexItemPropsBlock = buildPropsBlock(formatSubcomponentRailsProps(propValues, propDefinitions, "FlexItem"));
    const innerLines = childrenToBlockLines(children?.trim() || "1", "    ");

    const firstFlexItemLines = flexItemPropsBlock
      ? [`  <%= pb_rails("flex/flex_item", ${flexItemPropsBlock}) do %>`, ...innerLines, `  <% end %>`]
      : [`  <%= pb_rails("flex/flex_item") do %>`, ...innerLines, `  <% end %>`];

    return wrapFlexOutput(
      kitName,
      [
        flexPropsBlock
          ? `<%= pb_rails("flex", ${flexPropsBlock}) do %>`
          : `<%= pb_rails("flex") do %>`,
        ...firstFlexItemLines,
        `  <%= pb_rails("flex/flex_item") do %>`,
        `    2`,
        `  <% end %>`,
        `  <%= pb_rails("flex/flex_item") do %>`,
        `    3`,
        `  <% end %>`,
        `<% end %>`,
      ].join("\n")
    );
  }

  if (kitName === "progress_step" && structureMode === "progress_step_item_props") {
    const progressStepPropsBlock = buildPropsBlock(enabledProps);
    const itemKit = "progress_step/progress_step_item";
    const firstItemPropsBlock = buildPropsBlock(formatSubcomponentRailsProps(propValues, propDefinitions, "ProgressStepItem"));
    const firstItemOpener = firstItemPropsBlock
      ? `  <%= pb_rails("${itemKit}", ${firstItemPropsBlock}) do %>`
      : `  <%= pb_rails("${itemKit}") do %>`;

    return [
      progressStepPropsBlock
        ? `<%= pb_rails("progress_step", ${progressStepPropsBlock}) do %>`
        : `<%= pb_rails("progress_step") do %>`,
      firstItemOpener,
      ...childrenToBlockLines(children?.trim() || "Review", "    "),
      `  <% end %>`,
      `  <%= pb_rails("${itemKit}", props: { status: "active" }) do %>`,
      `    Approve`,
      `  <% end %>`,
      `  <%= pb_rails("${itemKit}", props: { status: "inactive" }) do %>`,
      `    Publish`,
      `  <% end %>`,
      `<% end %>`,
    ].join("\n");
  }

  if (
    kitName === "card" &&
    (structureMode === "header_body" || structureMode === "full")
  ) {
    const cardProps = cardPropsWithoutHeader();
    if (!cardProps.some((line) => line.includes("padding:"))) {
      cardProps.unshift('    padding: "none"');
    }
    if (cardUsesDarkSurface && !cardProps.some((line) => line.includes("dark:"))) {
      cardProps.push("    dark: true");
    }

    const cardPropsBlock =
      buildPropsBlock(cardProps) ?? `props: { padding: "none" }`;

    const headerPropsBlock = `props: {\n${formatCardHeaderProps().join(",\n")}\n  }`;
    const bodyContent = children?.trim() || "Body content here";

    const bodyLines = jsxBody
      ? [`  <%= pb_rails("card/card_body", props: { padding: "md" }) do %>`, `    <%= pb_rails("body", props: ${formatBodyProps(jsxBody)}) %>`, `  <% end %>`]
      : [`  <%= pb_rails("card/card_body", props: { padding: "md" }) do %>`, `    ${bodyContent}`, `  <% end %>`];

    const footerLines =
      structureMode === "full"
        ? [
            `  <%= pb_rails("flex", props: { padding: "sm", justify: "end" }) do %>`,
            `    <%= pb_rails("button", props: { text: "Action" }) %>`,
            `  <% end %>`,
          ]
        : [];

    return [
      `<%= pb_rails("card", ${cardPropsBlock}) do %>`,
      `  <%= pb_rails("card/card_header", ${headerPropsBlock}) do %>`,
      `    Header title`,
      `  <% end %>`,
      ...bodyLines,
      ...footerLines,
      `<% end %>`,
    ].join("\n");
  }

  if (kitName === "dialog") {
    const propsBlock = dialogPropsBlock();

    if (structureMode === "subcomponents") {
      const bodyContent = children?.trim() || "Hello Body Text, Nice to meet ya.";

      return [
        dialogTrigger,
        "",
        `<%= pb_rails("dialog", ${propsBlock}) do %>`,
        `  <%= pb_rails("dialog/dialog_header", props: { id: ${JSON.stringify(dialogId)}, title: "Header Title inside Dialog.Header" }) %>`,
        `  <%= pb_rails("dialog/dialog_body") do %>`,
        `    ${bodyContent}`,
        `  <% end %>`,
        `  <%= pb_rails("dialog/dialog_footer", props: {`,
        `    cancel_button: "Cancel Button",`,
        `    confirm_button: "Okay",`,
        `    confirm_button_id: ${JSON.stringify(`${dialogId}-confirm`)},`,
        `    cancel_button_id: ${JSON.stringify(`${dialogId}-cancel`)},`,
        `    id: ${JSON.stringify(dialogId)},`,
        `  }) %>`,
        `<% end %>`,
      ].join("\n");
    }

    return [dialogTrigger, "", `<%= pb_rails("dialog", ${propsBlock}) %>`].join("\n");
  }

  const propsWithout = (names: string[]) =>
    enabledProps.filter((line) => !names.some((name) => line.trimStart().startsWith(`${name}:`)));

  const kitWithChildren = (lines: string[]) => {
    const block = buildPropsBlock(lines);
    if (jsxBody) {
      return buildPbRailsBlock(kitName, block, [`  <%= pb_rails("body", props: ${formatBodyProps(jsxBody)}) %>`]);
    }
    if (hasPlainChildren) {
      return buildPbRailsBlock(kitName, block, childrenToBlockLines((children ?? "").trim(), "  "));
    }
    return block ? `<%= pb_rails("${kitName}", ${block}) %>` : `<%= pb_rails("${kitName}") %>`;
  };

  if (kitName === "copy_button") {
    const copyProps = [`    id: ${JSON.stringify(COPY_BUTTON_ID)}`, ...propsWithout(["from", "id"])];
    return [
      `<%= pb_rails("copy_button", ${buildPropsBlock(copyProps)}) %>`,
      `<%= pb_rails("textarea", props: { margin_top: "xs", placeholder: "Paste the copied text here" }) %>`,
    ].join("\n");
  }

  if (kitName === "popover") {
    const popover = kitWithChildren([
      ...propsWithout(["trigger_element_id", "tooltip_id"]),
      `    trigger_element_id: ${JSON.stringify(POPOVER_TRIGGER_ID)}`,
      `    tooltip_id: ${JSON.stringify(POPOVER_TOOLTIP_ID)}`,
    ]);
    return [
      `<%= pb_rails("flex", props: { justify: "center" }) do %>`,
      `  <%= pb_rails("circle_icon_button", props: { icon: "info", variant: "secondary", id: ${JSON.stringify(POPOVER_TRIGGER_ID)} }) %>`,
      ...popover.split("\n").map((line) => `  ${line}`),
      "<% end %>",
    ].join("\n");
  }

  if (kitName === "tooltip") {
    const opensOnClick =
      (propValues.useClickToOpen?.enabled && propValues.useClickToOpen.value === true) ||
      (propValues.triggerMethod?.enabled && propValues.triggerMethod.value === "click");
    const triggerText = opensOnClick ? "Click here" : "Hover here";
    return [
      `<%= pb_rails("button", props: { text: ${JSON.stringify(triggerText)}, variant: "secondary", id: ${JSON.stringify(TOOLTIP_TRIGGER_ID)} }) %>`,
      kitWithChildren([
        ...propsWithout(["trigger_element_selector", "trigger_element_id", "tooltip_id"]),
        `    trigger_element_selector: ${JSON.stringify(`#${TOOLTIP_TRIGGER_ID}`)}`,
        `    tooltip_id: ${JSON.stringify(TOOLTIP_ID)}`,
      ]),
    ].join("\n");
  }

  if (jsxBody) {
    const blockProps = [...enabledProps];
    if (kitName === "card" && cardUsesDarkSurface && !blockProps.some((line) => line.includes("dark:"))) {
      blockProps.push("    dark: true");
    }

    const blockPropsBlock = buildPropsBlock(blockProps);
    const bodyLine = `  <%= pb_rails("body", props: ${formatBodyProps(jsxBody)}) %>`;

    return wrapFlexOutput(
      kitName,
      buildPbRailsBlock(kitName, blockPropsBlock, [bodyLine])
    );
  }

  if (hasPlainChildren) {
    const childLines = childrenToBlockLines(children!.trim(), "  ");
    const blockPropsBlock = buildPropsBlock(enabledProps);

    return wrapFlexOutput(
      kitName,
      buildPbRailsBlock(kitName, blockPropsBlock, childLines)
    );
  }

  if (propsBlock) {
    return wrapFlexOutput(kitName, `<%= pb_rails("${kitName}", ${propsBlock}) %>`);
  }

  return wrapFlexOutput(kitName, `<%= pb_rails("${kitName}") %>`);
};
