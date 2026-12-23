import React, { useEffect, useMemo, useState } from "react";
import {
  Body,
  Checkbox,
  Icon,
  colors,
  Detail,
  Dropdown,
  Flex,
  FlexItem,
  PbReactPopover,
  TextInput,
  Tooltip,
} from "playbook-ui";
import {
  PropControlProps,
  FUNCTION_PRESETS,
  PropValue,
  PropDefinition,
  PlaygroundConfig,
} from "./types";
import { panelDropdownClassName } from "./playgroundPanelControls";
import {
  getPlaygroundPropExampleValue,
  playgroundObjectToEditableLiteral,
  resolveSchemaDefault,
  resolveSchemaType,
} from "./utils";
import { PropsPanelTextarea } from "./components/PropsPanelTextarea";
import { emittedPropName } from "./subcomponentControls";

export interface ExtendedPropControlProps extends PropControlProps {
  disabled?: boolean;
  disabledReason?: string;
  isRequired?: boolean;
  info?: string;
  playgroundConfig?: PlaygroundConfig | null;
}

const PropControlInfoPopover: React.FC<{ text: string }> = ({ text }) => {
  const [showPopover, setShowPopover] = useState(false);

  const togglePopover = () => setShowPopover((open) => !open);
  const handleShouldClosePopover = (shouldClose: boolean) => {
    setShowPopover(!shouldClose);
  };

  return (
    <PbReactPopover
      className="props-panel-info-popover"
      closeOnClick="any"
      maxWidth="240px"
      offset
      placement="top-end"
      reference={
        <Icon
          aria={{ label: "More information" }}
          icon="info-circle"
          htmlOptions={{ onClick: togglePopover }}
          size="xs"
          cursor="pointer"
        />
      }
      shouldClosePopover={handleShouldClosePopover}
      show={showPopover}
      zIndex={10}
    >
      <Body
        className="props-panel-info-popover__text"
        color="light"
        padding="xs"
        text={text}
      />
    </PbReactPopover>
  );
};

const mergeInfoText = (
  ...parts: Array<string | undefined>
): string | undefined => {
  const merged = parts.filter(Boolean).join("\n\n");
  return merged || undefined;
};

// Subcomponent controls are keyed `Timeline.Item:iconColor`; the label is the real prop name.
const formatPropName = (name: string): string => emittedPropName(name);

const PropControlLabel: React.FC<{ name: string; required?: boolean }> = ({
  name,
  required = false,
}) => {
  const detail = <Detail text={formatPropName(name)} truncate={1} />;

  if (!required) return detail;

  return (
    <Flex align="center" gap="xxs" width="100%">
      <FlexItem>{detail}</FlexItem>
      <span aria-hidden="true" style={{ color: colors.error, flexShrink: 0 }}>
        *
      </span>
    </Flex>
  );
};

type PropControlRowProps = {
  label: React.ReactNode;
  children: React.ReactNode;
  alignItems?: "center" | "start";
  filled?: boolean;
  info?: string;
};

export const PropControlRow: React.FC<PropControlRowProps> = ({
  label,
  children,
  alignItems = "center",
  filled = false,
  info,
}) => (
  <Flex
    alignItems={alignItems}
    flexDirection="row"
    gap="xs"
    paddingX="xs"
    paddingBottom="sm"
    width="100%"
  >
    <FlexItem className="props-panel-control-label" fixedSize="40%">
      {label}
    </FlexItem>
    <FlexItem
      className={filled ? "props-panel-control--filled" : undefined}
      fixedSize="60%"
    >
      {info ? (
        <Flex alignItems="center" gap="xxs" width="100%">
          <FlexItem>{children}</FlexItem>
          <FlexItem>
            <PropControlInfoPopover text={info} />
          </FlexItem>
        </Flex>
      ) : (
        children
      )}
    </FlexItem>
  </Flex>
);

export type PropListSharedProps = {
  propValues: Record<string, PropValue>;
  propDisabledState: Record<string, { disabled: boolean; reason: string }>;
  onPropChange: (name: string, value: PropValue) => void;
  requiredPropNames?: Set<string>;
  propSyncHints?: Record<string, string>;
  playgroundConfig?: PlaygroundConfig | null;
};

export type PropControlFieldProps = ExtendedPropControlProps & {
  syncHint?: string;
};

const propValueOnDropdownClear = (
  definition: PropDefinition,
  enumValues?: string[],
): PropValue => {
  const schemaDefault = resolveSchemaDefault(definition);

  if (enumValues) {
    return { value: "", enabled: false };
  }

  if (schemaDefault !== undefined) {
    return { value: schemaDefault, enabled: false };
  }

  return { value: "", enabled: false };
};

const getEffectiveBoolean = (
  value: PropValue | undefined,
  schemaDefault: boolean | undefined,
): boolean => {
  if (value?.enabled) return value.value === true;
  const raw = value?.value;
  if (typeof raw === "boolean") return raw;
  return schemaDefault === true;
};

const getEffectiveDisplayValue = (
  value: PropValue | undefined,
  definition: PropDefinition,
  fallback?: unknown,
): unknown => {
  if (value?.enabled) {
    return value.value ?? fallback;
  }
  if (
    value?.value !== undefined &&
    value.value !== null &&
    value.value !== ""
  ) {
    return value.value;
  }
  const schemaDefault = resolveSchemaDefault(definition);
  if (schemaDefault !== undefined) return schemaDefault;
  return fallback;
};

const isFilledDisplayValue = (displayValue: unknown): boolean => {
  if (
    displayValue === undefined ||
    displayValue === null ||
    displayValue === ""
  ) {
    return false;
  }
  if (typeof displayValue === "object") {
    if (Array.isArray(displayValue)) return displayValue.length > 0;
    return Object.keys(displayValue as Record<string, unknown>).length > 0;
  }
  return true;
};

function objectSyncFingerprint(value: PropValue | undefined): string {
  const v = value?.value;
  if (
    v !== null &&
    v !== undefined &&
    typeof v === "object" &&
    !Array.isArray(v)
  ) {
    return JSON.stringify(v);
  }
  return "";
}

/**
 * Strict JSON first, then a parenthesized JS object literal so `{ default: true }`
 * works without JSON double-quoted keys (avoids codegen staying at `{}` when JSON.parse failed).
 */
function tryParseObjectLiteralInput(
  raw: string,
): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    // fall through
  }
  try {
    const result = new Function(`return (${trimmed})`)();
    if (
      result !== null &&
      typeof result === "object" &&
      !Array.isArray(result)
    ) {
      return result as Record<string, unknown>;
    }
    return null;
  } catch {
    if (/^\{[\s\S]*\}$/.test(trimmed) && /[A-Za-z_$][\w$]*/.test(trimmed)) {
      return { __playgroundCode: trimmed };
    }
    return null;
  }
}

/**
 * Strict JSON first, then a parenthesized JS expression so `[{ rowId: "1" }]` works
 * (JSON.parse requires quoted keys on nested objects).
 */
function tryParseArrayLiteralInput(raw: string): unknown[] | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }
  try {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    // fall through
  }
  try {
    const result = new Function(`return (${trimmed})`)();
    return Array.isArray(result) ? result : null;
  } catch {
    return null;
  }
}

const STRING_OR_ARRAY_INFO = "Comma-separated for array (e.g., plus, times)";
const OBJECT_INFO =
  'JSON or object literal, e.g. {"default": true} or { default: true }';
const ARRAY_INFO = "JSON or JS array literal";
const REQUIRED_ARRAY_INFO = "JSON or JS array literal.";
const REQUIRED_OBJECT_INFO =
  'Object: JSON or JS literal, e.g. {"default": true} or { default: true }';

const OBJECT_EXAMPLE_FALLBACK = "{ default: true }";
const ARRAY_EXAMPLE_FALLBACK = "[]";

const formatObjectExampleFormat = (
  name: string,
  definition: PropDefinition,
  value: PropValue | undefined,
  playgroundConfig?: PlaygroundConfig | null,
): string => {
  const exampleValue = getPlaygroundPropExampleValue(
    name,
    definition,
    value,
    playgroundConfig,
  );
  if (
    exampleValue !== undefined &&
    typeof exampleValue === "object" &&
    exampleValue !== null &&
    !Array.isArray(exampleValue) &&
    Object.keys(exampleValue as Record<string, unknown>).length > 0
  ) {
    return playgroundObjectToEditableLiteral(exampleValue);
  }
  return OBJECT_EXAMPLE_FALLBACK;
};

const formatArrayExampleFormat = (
  name: string,
  definition: PropDefinition,
  value: PropValue | undefined,
  playgroundConfig?: PlaygroundConfig | null,
): string => {
  const exampleValue = getPlaygroundPropExampleValue(
    name,
    definition,
    value,
    playgroundConfig,
  );
  if (Array.isArray(exampleValue) && exampleValue.length > 0) {
    return JSON.stringify(exampleValue, null, 2);
  }
  return ARRAY_EXAMPLE_FALLBACK;
};

const formatObjectInputValue = (
  value: PropValue | undefined,
  displayValue: unknown,
): string => {
  if (!value?.enabled) return "";
  if (
    displayValue !== undefined &&
    displayValue !== null &&
    typeof displayValue === "object" &&
    !Array.isArray(displayValue)
  ) {
    return playgroundObjectToEditableLiteral(displayValue);
  }
  return "";
};

const formatArrayInputValue = (
  value: PropValue | undefined,
  displayValue: unknown,
): string => {
  if (!value?.enabled) return "";
  if (Array.isArray(displayValue)) {
    return JSON.stringify(displayValue, null, 2);
  }
  return "";
};

const BooleanControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  definition,
  info,
}) => {
  const schemaDefault =
    typeof definition.default === "boolean" ? definition.default : undefined;
  const isChecked = getEffectiveBoolean(value, schemaDefault);

  return (
    <PropControlRow info={info} label={<PropControlLabel name={name} />}>
      <Checkbox
        checked={isChecked}
        onChange={() => {
          onChange(name, {
            value: !isChecked,
            enabled: true,
          });
        }}
        text=""
      />
    </PropControlRow>
  );
};

const EnumControl: React.FC<ExtendedPropControlProps> = ({
  name,
  definition,
  value,
  onChange,
  info,
}) => {
  const values = definition.values || [];
  const enumOptions = values.map((val) => {
    const optionValue = String(val);
    return {
      id: optionValue,
      label: optionValue,
      value: optionValue,
    };
  });
  const schemaDefault = resolveSchemaDefault(definition);
  const schemaDefaultValue =
    typeof schemaDefault === "string" && values.includes(schemaDefault)
      ? schemaDefault
      : undefined;
  const isExplicitlyCleared =
    value !== undefined && value.value === "" && !value.enabled;
  const displayValue = (() => {
    if (value?.enabled) {
      return value.value != null && value.value !== ""
        ? String(value.value)
        : null;
    }
    if (value?.value != null && value.value !== "") {
      return String(value.value);
    }
    if (isExplicitlyCleared) {
      return null;
    }
    return schemaDefaultValue ?? null;
  })();
  const activeOption = displayValue
    ? enumOptions.find((option) => option.value === displayValue)
    : undefined;
  const isDropdownFilled = activeOption != null;

  if (values.length === 0) return null;

  return (
    <PropControlRow
      filled={isDropdownFilled}
      info={info}
      label={<PropControlLabel name={name} />}
    >
      <Dropdown
        className={panelDropdownClassName("props-panel", isDropdownFilled)}
        constrainHeight
        defaultValue={activeOption}
        id={`prop-${name}-enum-dropdown`}
        key={`${value?.enabled}-${String(displayValue ?? "")}`}
        onSelect={(option: { value: string } | null): null => {
          if (option?.value) {
            const matched = values.find(
              (enumValue) => String(enumValue) === option.value
            );
            onChange(name, {
              value: matched !== undefined ? matched : option.value,
              enabled: true,
            });
          } else {
            onChange(name, propValueOnDropdownClear(definition, values));
          }
          return null;
        }}
        options={enumOptions}
        width="100%"
      />
    </PropControlRow>
  );
};

const StringControl: React.FC<ExtendedPropControlProps> = ({
  name,
  definition,
  value,
  onChange,
  info,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, "");
  const currentValue = String(displayValue ?? "");

  return (
    <PropControlRow
      filled={isFilledDisplayValue(displayValue)}
      info={info}
      label={<PropControlLabel name={name} />}
    >
      <TextInput
        placeholder={`Enter ${formatPropName(name)}...`}
        value={currentValue}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          onChange(name, { value: e.target.value, enabled: true });
        }}
        width="100%"
        marginBottom="none"
      />
    </PropControlRow>
  );
};

const NumberControl: React.FC<ExtendedPropControlProps> = ({
  name,
  definition,
  value,
  onChange,
  info,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, 0);
  const currentValue = displayValue ?? 0;

  return (
    <PropControlRow
      filled={isFilledDisplayValue(displayValue)}
      info={info}
      label={<PropControlLabel name={name} />}
    >
      <TextInput
        type="number"
        placeholder={`Enter ${formatPropName(name)}...`}
        value={String(currentValue)}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const raw = e.target.value;
          const cleared = raw === "" && definition.clearableNumber;
          onChange(name, { value: cleared ? "" : Number(raw), enabled: true });
        }}
        width="100%"
        marginBottom="none"
      />
    </PropControlRow>
  );
};

const FunctionControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  definition,
  info,
  playgroundConfig,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, "");
  const currentValue = String(displayValue ?? "");

  if (playgroundConfig?.editableFunctionProps?.includes(name)) {
    const exampleFunction = playgroundConfig.presets?.find(
      (preset) => preset.props?.[name],
    )?.props?.[name];

    return (
      <PropControlRow
        alignItems="start"
        filled={isFilledDisplayValue(currentValue)}
        info={info}
        label={<PropControlLabel name={name} />}
      >
        <PropsPanelTextarea
          dialogTitle={formatPropName(name)}
          exampleFormat={String(exampleFunction ?? currentValue)}
          exampleLanguage="jsx"
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
            onChange(name, { value: e.target.value, enabled: true });
          }}
          placeholder={`Enter ${formatPropName(name)} function...`}
          value={currentValue}
        />
      </PropControlRow>
    );
  }

  const functionOptions = FUNCTION_PRESETS.map((preset) => ({
    id: preset.value || "none",
    label: preset.label,
    value: preset.value,
  }));
  const activeOption =
    functionOptions.find(
      (option) =>
        FUNCTION_PRESETS.find((preset) => preset.value === option.value)
          ?.code === currentValue,
    ) ?? functionOptions[0];

  return (
    <PropControlRow
      filled={isFilledDisplayValue(currentValue)}
      info={info}
      label={<PropControlLabel name={name} />}
    >
      <Dropdown
        className={panelDropdownClassName(
          "props-panel",
          isFilledDisplayValue(currentValue),
        )}
        clearable={false}
        constrainHeight
        defaultValue={activeOption}
        id={`prop-${name}-function-dropdown`}
        key={currentValue}
        onSelect={(option: { value: string } | null): null => {
          const preset = FUNCTION_PRESETS.find(
            (p) => p.value === option?.value,
          );
          onChange(name, {
            value: preset?.code ?? currentValue,
            enabled: true,
          });
          return null;
        }}
        options={functionOptions}
        width="100%"
      />
    </PropControlRow>
  );
};

const ReactNodeControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  definition,
  info,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, "");
  const currentValue = String(displayValue ?? "");

  return (
    <PropControlRow
      filled={isFilledDisplayValue(displayValue)}
      info={info}
      label={<PropControlLabel name={name} />}
    >
      <TextInput
        placeholder={`Enter content for ${formatPropName(name)}...`}
        value={currentValue}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          onChange(name, { value: e.target.value, enabled: true });
        }}
        width="100%"
        marginBottom="none"
      />
    </PropControlRow>
  );
};

const StringOrArrayControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  definition,
  info,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, "plus");
  const isArray = Array.isArray(displayValue);

  const [inputValue, setInputValue] = useState(() => {
    if (isArray) return displayValue.join(", ");
    return String(displayValue);
  });

  useEffect(() => {
    if (isArray) {
      setInputValue(displayValue.join(", "));
    } else {
      setInputValue(String(displayValue));
    }
  }, [displayValue, isArray]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setInputValue(text);

    // If contains comma, treat as array
    if (text.includes(",")) {
      const arr = text
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s);
      onChange(name, { value: arr, enabled: true });
    } else {
      onChange(name, { value: text, enabled: true });
    }
  };

  return (
    <PropControlRow
      filled={isFilledDisplayValue(displayValue)}
      info={mergeInfoText(STRING_OR_ARRAY_INFO, info)}
      label={<PropControlLabel name={name} />}
    >
      <TextInput
        value={inputValue}
        onChange={handleInputChange}
        width="100%"
        marginBottom="none"
      />
    </PropControlRow>
  );
};

const ObjectControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  definition,
  info,
  playgroundConfig,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, {});
  const exampleFormat = useMemo(
    () =>
      formatObjectExampleFormat(name, definition, value, playgroundConfig),
    [name, definition, value, playgroundConfig],
  );
  const [inputValue, setInputValue] = useState(() =>
    formatObjectInputValue(value, value?.enabled ? value.value : undefined),
  );

  const objectSyncKey = useMemo(
    () =>
      objectSyncFingerprint({
        value: value?.enabled ? value.value : undefined,
        enabled: value?.enabled ?? false,
      }),
    [value?.enabled, value?.value],
  );

  useEffect(() => {
    if (!value?.enabled) {
      setInputValue("");
      return;
    }

    const activeValue = value.value ?? displayValue;
    if (
      activeValue !== undefined &&
      activeValue !== null &&
      typeof activeValue === "object" &&
      !Array.isArray(activeValue)
    ) {
      setInputValue(playgroundObjectToEditableLiteral(activeValue));
    }
  }, [objectSyncKey, value?.enabled, value?.value, displayValue]);

  return (
    <PropControlRow
      alignItems="start"
      filled={Boolean(value?.enabled && isFilledDisplayValue(value.value))}
      info={mergeInfoText(OBJECT_INFO, info)}
      label={<PropControlLabel name={name} />}
    >
      <PropsPanelTextarea
        dialogTitle={formatPropName(name)}
        exampleFormat={exampleFormat}
        exampleLanguage="jsx"
        placeholder="{}"
        value={inputValue}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          const text = e.target.value;
          setInputValue(text);

          if (!text.trim()) {
            onChange(name, { value: {}, enabled: false });
            return;
          }

          const parsed = tryParseObjectLiteralInput(text);
          if (parsed !== null) {
            onChange(name, { value: parsed, enabled: true });
          }
        }}
      />
    </PropControlRow>
  );
};

const ArrayControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  definition,
  info,
  playgroundConfig,
}) => {
  const displayValue = getEffectiveDisplayValue(value, definition, []);
  const exampleFormat = useMemo(
    () =>
      formatArrayExampleFormat(name, definition, value, playgroundConfig),
    [name, definition, value, playgroundConfig],
  );
  const [inputValue, setInputValue] = useState(() =>
    formatArrayInputValue(value, value?.enabled ? value.value : undefined),
  );

  const arraySyncKey = useMemo(
    () =>
      value?.enabled && Array.isArray(value.value)
        ? JSON.stringify(value.value)
        : "",
    [value?.enabled, value?.value],
  );

  useEffect(() => {
    if (!value?.enabled) {
      setInputValue("");
      return;
    }

    const activeValue = value.value ?? displayValue;
    if (Array.isArray(activeValue)) {
      setInputValue(JSON.stringify(activeValue, null, 2));
    }
  }, [arraySyncKey, value?.enabled, value?.value, displayValue]);

  return (
    <PropControlRow
      alignItems="start"
      filled={Boolean(value?.enabled && isFilledDisplayValue(value.value))}
      info={mergeInfoText(ARRAY_INFO, info)}
      label={<PropControlLabel name={name} />}
    >
      <PropsPanelTextarea
        dialogTitle={formatPropName(name)}
        exampleFormat={exampleFormat}
        placeholder="[]"
        value={inputValue}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          const text = e.target.value;
          setInputValue(text);

          if (!text.trim()) {
            onChange(name, { value: [], enabled: false });
            return;
          }

          const parsed = tryParseArrayLiteralInput(text);
          if (parsed !== null) {
            onChange(name, { value: parsed, enabled: true });
          }
        }}
      />
    </PropControlRow>
  );
};

const RequiredArrayControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  info,
}) => {
  const [inputValue, setInputValue] = useState(
    value?.value ? JSON.stringify(value.value, null, 2) : "[]",
  );

  const arraySyncKey = useMemo(() => {
    const v = value?.value;
    return Array.isArray(v) ? JSON.stringify(v) : "";
  }, [value?.value]);

  useEffect(() => {
    const v = value?.value;
    if (Array.isArray(v)) {
      setInputValue(JSON.stringify(v, null, 2));
    } else {
      setInputValue("[]");
    }
  }, [arraySyncKey]);

  return (
    <PropControlRow
      alignItems="start"
      filled={isFilledDisplayValue(value?.value ?? [])}
      info={mergeInfoText(REQUIRED_ARRAY_INFO, info)}
      label={<PropControlLabel name={name} required />}
    >
      <PropsPanelTextarea
        dialogTitle={formatPropName(name)}
        placeholder="[]"
        value={inputValue}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          const text = e.target.value;
          setInputValue(text);
          const parsed = tryParseArrayLiteralInput(text);
          if (parsed !== null) {
            onChange(name, { value: parsed, enabled: true });
          }
        }}
      />
    </PropControlRow>
  );
};

const RequiredObjectControl: React.FC<ExtendedPropControlProps> = ({
  name,
  value,
  onChange,
  info,
}) => {
  const [inputValue, setInputValue] = useState(
    value?.value ? playgroundObjectToEditableLiteral(value.value) : "{}",
  );

  const objectSyncKey = useMemo(() => objectSyncFingerprint(value), [value]);

  useEffect(() => {
    const v = value?.value;
    if (
      v !== undefined &&
      v !== null &&
      typeof v === "object" &&
      !Array.isArray(v)
    ) {
      setInputValue(playgroundObjectToEditableLiteral(v));
    }
  }, [objectSyncKey]);

  return (
    <PropControlRow
      alignItems="start"
      filled={isFilledDisplayValue(value?.value ?? {})}
      info={mergeInfoText(REQUIRED_OBJECT_INFO, info)}
      label={<PropControlLabel name={name} required />}
    >
      <PropsPanelTextarea
        dialogTitle={formatPropName(name)}
        placeholder="{}"
        value={inputValue}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          const text = e.target.value;
          setInputValue(text);
          const parsed = tryParseObjectLiteralInput(text);
          if (parsed !== null) {
            onChange(name, { value: parsed, enabled: true });
          }
        }}
      />
    </PropControlRow>
  );
};

const normalizeType = (type: string): string => {
  return type.toLowerCase().replace(/;/g, "").trim();
};

const getControlForType = (
  props: ExtendedPropControlProps,
  isRequired?: boolean,
) => {
  const { definition } = props;
  const rawType = resolveSchemaType(definition) || "";
  /** Lowercase so `GenericObject` matches object controls (schema uses PascalCase). */
  const propType = normalizeType(rawType);

  // For required props, use special controls that don't allow toggling off
  if (isRequired) {
    // Array check for required props
    if (
      propType === "array" ||
      propType.endsWith("[]") ||
      propType.startsWith("array")
    ) {
      return <RequiredArrayControl {...props} />;
    }
    // Default to required object control for complex types
    if (propType.includes("object") || propType.includes("genericobject")) {
      return <RequiredObjectControl {...props} />;
    }
  }

  // If it has enum values, treat as enum
  if (definition.values && definition.values.length > 0) {
    return <EnumControl {...props} />;
  }

  // Boolean check (handles "boolean", "boolean;", etc.)
  if (propType === "boolean" || propType.startsWith("boolean")) {
    return <BooleanControl {...props} />;
  }

  // Number check
  if (propType === "number" || propType.startsWith("number")) {
    return <NumberControl {...props} />;
  }

  // String or array check (for props that accept string | string[])
  if (
    propType.includes("string[]") ||
    (propType.includes("string |") && propType.includes("[]"))
  ) {
    return <StringOrArrayControl {...props} />;
  }

  // Function check
  if (
    propType === "function" ||
    propType.includes("=>") ||
    propType.includes("function")
  ) {
    return <FunctionControl {...props} />;
  }

  // ReactNode check (schema may use "ReactNode")
  if (
    propType.includes("reactnode") ||
    propType.includes("node") ||
    propType.includes("element")
  ) {
    return <ReactNodeControl {...props} />;
  }

  // Array check (for props like columnDefinitions, tableData)
  if (
    propType === "array" ||
    propType.endsWith("[]") ||
    propType.startsWith("array")
  ) {
    return <ArrayControl {...props} />;
  }

  // Object/GenericObject check
  if (propType.includes("object") || propType.includes("genericobject")) {
    return <ObjectControl {...props} />;
  }

  // String is the fallback for simple types
  if (propType === "string" || propType.startsWith("string")) {
    return <StringControl {...props} />;
  }

  // Default to string control for unknown types
  return <StringControl {...props} />;
};

const PropControl: React.FC<ExtendedPropControlProps> = (props) => {
  const { disabled, disabledReason, isRequired } = props;

  const control = getControlForType(props, isRequired);

  if (disabled) {
    return (
      <Tooltip
        placement="left"
        text={disabledReason || "This prop is not available"}
        zIndex={10}
      >
        <Flex className="props-panel-control--disabled" width="100%">
          {control}
        </Flex>
      </Tooltip>
    );
  }

  return control;
};

export const PropControlField: React.FC<PropControlFieldProps> = ({
  syncHint,
  playgroundConfig,
  ...propControlProps
}) => (
  <PropControl
    {...propControlProps}
    info={syncHint}
    playgroundConfig={playgroundConfig}
  />
);

export default PropControl;
