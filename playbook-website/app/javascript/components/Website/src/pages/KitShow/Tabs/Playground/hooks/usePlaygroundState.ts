import { useState, useMemo, useCallback, useEffect } from "react";
import {
  KitSchema,
  GlobalPropsSchema,
  PropValue,
  PropDefinition,
  PlaygroundConfig,
  PlaygroundHint,
  StructureMode,
} from "../types";
import {
  generateCode,
  generateLiveCode,
  generateFromTemplate,
  generateLiveFromTemplate,
  getDefaultChildren,
  needsChildren,
} from "../CodeGenerator";
import {
  buildPlaygroundPropValues,
  buildPropDisabledState,
  buildPropSyncHints,
  checkHintCondition,
  mergeImplicitDefaultPropValues,
  getResolvedColumnAndTableData,
  prepareExampleCode,
  shouldApplyPropSyncOnEnable,
  groupPropDefinitions,
  resolveSchemaDefaultForPlatform,
  resolveSchemaType,
  resolveSchemaValues,
} from "../utils";
import { generateRailsCode } from "../RailsCodeGenerator";
import { formatChildrenForRailsEditor } from "../jsxChildrenToRails";
import { EXCLUDED_PROPS, GLOBAL_PROP_GROUPS } from "../constants";
import { isSubcomponentControlAvailable } from "../subcomponentControls";

interface Example {
  example_key: string;
  title: string;
  source: string;
  description?: string;
}

interface UsePlaygroundStateProps {
  kitSchema: KitSchema | null;
  globalPropsSchema: GlobalPropsSchema | null;
  kitName: string;
  defaultExample?: Example;
  playgroundConfig?: PlaygroundConfig | null;
  platform?: "react" | "rails";
}

export const usePlaygroundState = ({
  kitSchema,
  globalPropsSchema,
  kitName,
  defaultExample,
  playgroundConfig,
  platform = "react",
}: UsePlaygroundStateProps) => {
  // Get required props (always enabled with default values)
  const requiredProps = useMemo(
    () => playgroundConfig?.requiredProps ?? {},
    [playgroundConfig?.requiredProps]
  );
  const requiredPropNames = useMemo(() => new Set(Object.keys(requiredProps)), [requiredProps]);

  const defaultStructureMode = playgroundConfig?.structureModes?.default ?? null;

  // Structure modes tagged with `platforms` only show on those tabs (e.g. React-only
  // templates with hooks).
  const modeFitsPlatform = useCallback(
    (modeKey: string | null | undefined): boolean => {
      if (!modeKey) return true;
      const mode = playgroundConfig?.structureModes?.modes?.[modeKey];
      return !mode?.platforms || mode.platforms.includes(platform);
    },
    [playgroundConfig?.structureModes?.modes, platform]
  );

  const getStructureModeForPreset = useCallback((presetIndex: number | null, fallback: string | null): string | null => {
    const preset =
      presetIndex != null && playgroundConfig?.presets?.[presetIndex]
        ? playgroundConfig.presets[presetIndex]
        : null;
    const modeKey = preset?.structureMode ?? fallback;
    // A mode tagged for another tab (e.g. Filter's React-only default) must not
    // add its props here, or they end up in this tab's code.
    return modeFitsPlatform(modeKey) ? modeKey : null;
  }, [playgroundConfig, modeFitsPlatform]);

  const getDataPresetForPreset = useCallback((presetIndex: number | null, fallback: string | null): string | null => {
    const preset =
      presetIndex != null && playgroundConfig?.presets?.[presetIndex]
        ? playgroundConfig.presets[presetIndex]
        : null;
    return preset?.dataPreset !== undefined ? preset.dataPreset : fallback;
  }, [playgroundConfig]);

  const getChildrenForState = useCallback((presetIndex: number | null, structureModeKey: string | null): string => {
    const preset =
      presetIndex != null && playgroundConfig?.presets?.[presetIndex]
        ? playgroundConfig.presets[presetIndex]
        : null;
    if (preset?.children !== undefined) return preset.children;

    const mode = structureModeKey
      ? playgroundConfig?.structureModes?.modes?.[structureModeKey]
      : null;
    if (mode?.children !== undefined) return mode.children;

    const d = playgroundConfig?.children?.default;
    if (d !== undefined && d !== null && d !== "") return d;
    return getDefaultChildren(kitName);
  }, [kitName, playgroundConfig]);

  const normalizeChildren = useCallback(
    (raw: string) => (platform === "rails" ? formatChildrenForRailsEditor(raw) : raw),
    [platform]
  );

  const resolveChildren = useCallback(
    (presetIndex: number | null, structureModeKey: string | null) =>
      normalizeChildren(getChildrenForState(presetIndex, structureModeKey)),
    [getChildrenForState, normalizeChildren]
  );

  const hiddenPropNames = useMemo(
    () => new Set([
      ...(playgroundConfig?.hiddenProps ?? []),
      ...(playgroundConfig?.hiddenPropsByPlatform?.[platform] ?? []),
    ]),
    [playgroundConfig?.hiddenProps, playgroundConfig?.hiddenPropsByPlatform, platform]
  );

  const emitEmptyStringPropNames = useMemo(
    () => new Set(playgroundConfig?.emitEmptyStringProps ?? []),
    [playgroundConfig?.emitEmptyStringProps]
  );

  const reactProps = useMemo(() => {
    if (!kitSchema?.props) return {};

    const filtered: Record<string, PropDefinition> = {};
    Object.entries(kitSchema.props).forEach(([name, def]) => {
      const isPlatformProp =
        !def.platforms || def.platforms.length === 0 || def.platforms.includes(platform);
      const isExcluded =
        EXCLUDED_PROPS.includes(name) || EXCLUDED_PROPS.includes(name.toLowerCase());

      if (isPlatformProp && !isExcluded && !hiddenPropNames.has(name)) {
        const resolvedType = resolveSchemaType(def, platform);
        const resolvedValues = resolveSchemaValues(def, platform);
        filtered[name] = {
          ...def,
          ...(resolvedType ? { type: resolvedType } : {}),
          ...(def.values !== undefined ? { values: resolvedValues } : {}),
          ...(def.default !== undefined ? { default: resolveSchemaDefaultForPlatform(def, platform) } : {}),
          ...(emitEmptyStringPropNames.has(name) ? { emitEmptyString: true } : {}),
          ...(typeof def.type === "object" && resolvedType?.toLowerCase() === "number"
            ? { clearableNumber: true }
            : {}),
        };
      }
    });
    return filtered;
  }, [kitSchema, hiddenPropNames, emitEmptyStringPropNames, platform]);

  const globalProps = useMemo(() => {
    if (!globalPropsSchema?.props || !kitSchema?.globalProps) return {};
    return globalPropsSchema.props;
  }, [globalPropsSchema, kitSchema]);

  const playgroundProps = useMemo(() => {
    // A custom prop for another platform must not replace this platform's schema
    // definition (e.g. Image's React size has no Rails "none" or Rails default).
    const customProps = Object.fromEntries(
      Object.entries(playgroundConfig?.customProps ?? {}).filter(
        ([name, def]) =>
          !hiddenPropNames.has(name) &&
          !(name in reactProps && def.platforms?.length && !def.platforms.includes(platform)),
      ),
    );
    return { ...reactProps, ...customProps };
  }, [reactProps, playgroundConfig?.customProps, hiddenPropNames, platform]);

  const allPropDefinitions = useMemo(
    () => ({ ...playgroundProps, ...globalProps }),
    [playgroundProps, globalProps]
  );

  // Presets shown on this tab: the platforms tag, plus on Rails only presets
  // whose props the Rails kit supports. The starting preset uses the same rule.
  const presetFitsPlatform = useCallback(
    (preset: NonNullable<PlaygroundConfig["presets"]>[number]) => {
      if (preset.platforms && !preset.platforms.includes(platform)) return false;
      if (!modeFitsPlatform(preset.structureMode)) return false;
      if (platform !== "rails") return true;
      return Object.keys(preset.props ?? {}).every(
        (name) => requiredPropNames.has(name) || name in playgroundProps || name in globalProps,
      );
    },
    [platform, modeFitsPlatform, requiredPropNames, playgroundProps, globalProps],
  );

  const firstPresetMatch = playgroundConfig?.presets?.findIndex(presetFitsPlatform) ?? -1;
  const firstPresetIndex = firstPresetMatch >= 0 ? firstPresetMatch : null;
  const initialStructureMode = getStructureModeForPreset(firstPresetIndex, defaultStructureMode);
  const initialDataPresetKey = getDataPresetForPreset(firstPresetIndex, null);

  const buildFullPropValues = useCallback(
    (
      dataPresetKey: string | null,
      structureModeKey: string | null,
      presetIndex: number | null
    ) =>
      mergeImplicitDefaultPropValues(
        buildPlaygroundPropValues(
          playgroundConfig,
          requiredProps,
          dataPresetKey,
          structureModeKey,
          presetIndex
        ),
        playgroundConfig,
        allPropDefinitions
      ),
    [playgroundConfig, requiredProps, allPropDefinitions]
  );

  const [activeDataPresetKey, setActiveDataPresetKey] = useState<string | null>(initialDataPresetKey);
  const [propValues, setPropValues] = useState<Record<string, PropValue>>(() =>
    buildFullPropValues(initialDataPresetKey, initialStructureMode, firstPresetIndex)
  );
  const [children, setChildren] = useState<string>(() =>
    resolveChildren(firstPresetIndex, initialStructureMode)
  );
  const [activePresetIndex, setActivePresetIndex] = useState<number | null>(
    firstPresetIndex
  );

  const [activeStructureMode, setActiveStructureMode] = useState<string | null>(initialStructureMode);

  // Reset all state when kit changes
  useEffect(() => {
    const nextPresetIndex = firstPresetIndex;
    const nextStructureMode = getStructureModeForPreset(
      nextPresetIndex,
      playgroundConfig?.structureModes?.default ?? null
    );
    const nextDataPresetKey = getDataPresetForPreset(nextPresetIndex, null);

    setActiveDataPresetKey(nextDataPresetKey);
    setPropValues(
      buildFullPropValues(
        nextDataPresetKey,
        nextStructureMode,
        nextPresetIndex
      )
    );
    setChildren(
      resolveChildren(
        nextPresetIndex,
        nextStructureMode
      )
    );
    setActivePresetIndex(nextPresetIndex);
    setActiveStructureMode(nextStructureMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kitName]);
  
  // Get current structure mode config
  const currentStructureMode: StructureMode | null = useMemo(() => {
    if (!activeStructureMode || !playgroundConfig?.structureModes?.modes) return null;
    return playgroundConfig.structureModes.modes[activeStructureMode] ?? null;
  }, [activeStructureMode, playgroundConfig]);
  
  // Get available structure modes for UI
  const availableStructureModes = useMemo(() => {
    if (!playgroundConfig?.structureModes?.modes) return [];
    return Object.entries(playgroundConfig.structureModes.modes)
      .filter(([key]) => modeFitsPlatform(key))
      .map(([key, mode]) => ({
        key,
        label: mode.label,
      }));
  }, [playgroundConfig, modeFitsPlatform]);

  const availableDataPresets = useMemo(() => {
    const presets = playgroundConfig?.dataPresets?.presets;
    if (!presets) return [];
    return Object.entries(presets)
      .filter(([, preset]) => !preset.platforms || preset.platforms.includes(platform))
      .map(([key, preset]) => ({
        key,
        label: preset.label,
      }));
  }, [playgroundConfig, platform]);

  // Handlers
  const handlePropChange = useCallback(
    (name: string, value: PropValue) => {
      if (requiredPropNames.has(name) && !value.enabled) {
        return;
      }
      // The Rails preview and copied ERB take their rows from the data preset, so
      // a column edit there must keep it. An edited value still counts as modified.
      if (
        playgroundConfig?.dataPresets &&
        (name === "tableData" || (name === "columnDefinitions" && platform !== "rails"))
      ) {
        setActiveDataPresetKey(null);
      }

      const syncRule = playgroundConfig?.propSyncOnEnable?.[name];
      let nextDataPreset = activeDataPresetKey;
      let nextStructureMode = activeStructureMode;
      if (syncRule && shouldApplyPropSyncOnEnable(value)) {
        if (syncRule.dataPreset) nextDataPreset = syncRule.dataPreset;
        if (syncRule.structureMode) nextStructureMode = syncRule.structureMode;
      }

      const dataOrStructureChanged =
        nextDataPreset !== activeDataPresetKey ||
        nextStructureMode !== activeStructureMode;

      if (dataOrStructureChanged) {
        if (nextDataPreset !== activeDataPresetKey) {
          setActiveDataPresetKey(nextDataPreset);
        }
        if (nextStructureMode !== activeStructureMode) {
          setActiveStructureMode(nextStructureMode);
          setChildren(resolveChildren(null, nextStructureMode));
        }
      }

      setPropValues((prev) => {
        const merged: Record<string, PropValue> = { ...prev, [name]: value };
        if (dataOrStructureChanged && nextDataPreset !== activeDataPresetKey) {
          const { columnDefinitions, tableData } = getResolvedColumnAndTableData(
            playgroundConfig,
            requiredProps,
            nextDataPreset
          );
          merged.columnDefinitions = { value: columnDefinitions, enabled: true };
          merged.tableData = { value: tableData, enabled: true };
        }
        return merged;
      });
      setActivePresetIndex(null);
    },
    [
      requiredPropNames,
      playgroundConfig,
      requiredProps,
      activeDataPresetKey,
      activeStructureMode,
      getChildrenForState,
      platform,
    ]
  );

  const applyPreset = useCallback(
    (presetIndex: number) => {
      const preset = playgroundConfig?.presets?.[presetIndex];
      if (!preset) return;

      let nextDataPreset =
        preset.dataPreset !== undefined
          ? preset.dataPreset
          : activeDataPresetKey;
      const structureModeForBuild = getStructureModeForPreset(presetIndex, activeStructureMode);
      let nextStructureMode = structureModeForBuild;

      const built = buildFullPropValues(
        nextDataPreset,
        structureModeForBuild,
        presetIndex
      );

      const syncMap = playgroundConfig?.propSyncOnEnable;
      if (syncMap) {
        Object.entries(syncMap).forEach(([prop, rule]) => {
          if (!shouldApplyPropSyncOnEnable(built[prop])) return;
          if (rule.dataPreset) nextDataPreset = rule.dataPreset;
          if (rule.structureMode) nextStructureMode = rule.structureMode;
        });
      }

      const dataOrStructureChanged =
        nextDataPreset !== activeDataPresetKey ||
        nextStructureMode !== activeStructureMode;

      if (dataOrStructureChanged) {
        if (nextDataPreset !== activeDataPresetKey) {
          setActiveDataPresetKey(nextDataPreset);
        }
        if (nextStructureMode !== activeStructureMode) {
          setActiveStructureMode(nextStructureMode);
        }
        setPropValues(
          buildFullPropValues(nextDataPreset, nextStructureMode, presetIndex)
        );
      } else {
        setPropValues(built);
      }

      setActivePresetIndex(presetIndex);
      setChildren(resolveChildren(presetIndex, nextStructureMode));
    },
    [
      buildFullPropValues,
      activeDataPresetKey,
      activeStructureMode,
      getStructureModeForPreset,
      resolveChildren,
      playgroundConfig,
    ]
  );

  const handleDataPresetChange = useCallback(
    (dataPresetKey: string | null) => {
      setActiveDataPresetKey(dataPresetKey);
      setPropValues(
        buildFullPropValues(dataPresetKey, activeStructureMode, activePresetIndex)
      );
    },
    [buildFullPropValues, activeStructureMode, activePresetIndex]
  );

  // Computed state
  const propDisabledState = useMemo(
    () =>
      buildPropDisabledState({
        allPropDefinitions,
        playgroundConfig,
        propValues,
        structureMode: activeStructureMode,
      }),
    [
      playgroundConfig,
      propValues,
      activeStructureMode,
      allPropDefinitions,
    ],
  );

  const propSyncHints = useMemo(
    () => buildPropSyncHints(playgroundConfig),
    [playgroundConfig],
  );

  const platformPresets = useMemo(
    () => (playgroundConfig?.presets ?? []).filter(presetFitsPlatform),
    [playgroundConfig?.presets, presetFitsPlatform],
  );

  const activePlatformPresetIndex = useMemo(() => {
    if (activePresetIndex == null || !playgroundConfig?.presets) return null;

    // Match by object, not name: React and Rails presets can share a name.
    const idx = platformPresets.indexOf(playgroundConfig.presets[activePresetIndex]);
    return idx >= 0 ? idx : null;
  }, [activePresetIndex, playgroundConfig?.presets, platformPresets]);

  const applyPlatformPreset = useCallback(
    (platformIndex: number) => {
      const preset = platformPresets[platformIndex];
      if (!preset || !playgroundConfig?.presets) return;

      const originalIndex = playgroundConfig.presets.indexOf(preset);
      if (originalIndex >= 0) {
        applyPreset(originalIndex);
      }
    },
    [platformPresets, playgroundConfig?.presets, applyPreset],
  );

  useEffect(() => {
    if (platform !== "rails" || activePresetIndex == null) return;

    const activePreset = playgroundConfig?.presets?.[activePresetIndex];
    if (!activePreset || platformPresets.includes(activePreset)) {
      return;
    }

    const fallbackPreset = platformPresets[0];
    if (!fallbackPreset || !playgroundConfig?.presets) return;

    const fallbackIndex = playgroundConfig.presets.indexOf(fallbackPreset);
    if (fallbackIndex >= 0) {
      applyPreset(fallbackIndex);
    }
  }, [
    platform,
    activePresetIndex,
    platformPresets,
    playgroundConfig?.presets,
    applyPreset,
  ]);

  // Props that fail conditionals must not appear in generated code (or live preview)
  const propValuesForCodegen = useMemo(() => {
    const out: Record<string, PropValue> = { ...propValues };
    Object.entries(propDisabledState).forEach(([name, { disabled }]) => {
      if (disabled && out[name]) {
        out[name] = { ...out[name], enabled: false };
      }
    });
    return out;
  }, [propValues, propDisabledState]);

  const displayPropValues = useMemo(
    () =>
      mergeImplicitDefaultPropValues(
        propValues,
        playgroundConfig,
        allPropDefinitions,
      ),
    [propValues, playgroundConfig, allPropDefinitions],
  );

  const activeHints = useMemo(() => {
    const hints: Array<PlaygroundHint & { id: string }> = [];
    const hintConfig = playgroundConfig?.hints ?? {};
    const presets = playgroundConfig?.presets ?? [];

    const hintCtx = {
      playgroundConfig,
      propDefinitions: allPropDefinitions,
    };
    Object.entries(hintConfig).forEach(([id, hint]) => {
      if (hint.platforms && !hint.platforms.includes(platform)) return;
      if (hint.presetName != null) {
        if (activePresetIndex == null || presets[activePresetIndex]?.name !== hint.presetName) {
          return;
        }
      } else if (hint.presetIndex != null) {
        if (activePresetIndex !== hint.presetIndex) {
          return;
        }
      }

      if (checkHintCondition(hint.when ?? {}, propValues, hintCtx)) {
        hints.push({ ...hint, id });
      }
    });

    return hints;
  }, [
    playgroundConfig?.hints,
    playgroundConfig?.presets,
    propValues,
    playgroundConfig,
    allPropDefinitions,
    activePresetIndex,
    platform,
  ]);

  // Baseline children for the active preset/structure — edits must count as
  // modified so Rails (and React) leave defaultExample.source for codegen.
  const baselineChildren = useMemo(
    () => resolveChildren(activePresetIndex, activeStructureMode),
    [resolveChildren, activePresetIndex, activeStructureMode]
  );

  // Required props are always on, so only an edited value (e.g. a column
  // label in columnDefinitions) counts as modified.
  const baselineRequiredValues = useMemo(
    () => buildPlaygroundPropValues(playgroundConfig, requiredProps, activeDataPresetKey, activeStructureMode, activePresetIndex),
    [playgroundConfig, requiredProps, activeDataPresetKey, activeStructureMode, activePresetIndex]
  );

  const hasModifiedProps = useMemo(
    () =>
      Object.entries(propValues).some(([name, p]) =>
        requiredPropNames.has(name)
          ? JSON.stringify(p.value) !== JSON.stringify(baselineRequiredValues[name]?.value)
          : p.enabled
      ) ||
      children !== baselineChildren ||
      // Other sample data no longer matches the default example's source.
      activeDataPresetKey !== initialDataPresetKey ||
      // A children-only Rails preset (e.g. Form Group) enables no props, but it is
      // still not the default example, so it needs the Reset button.
      (platform === "rails" && activePresetIndex !== firstPresetIndex),
    [propValues, requiredPropNames, baselineRequiredValues, children, baselineChildren, activeDataPresetKey, initialDataPresetKey, platform, activePresetIndex, firstPresetIndex]
  );

  const showChildren = useMemo(() => {
    const template = currentStructureMode?.template ?? playgroundConfig?.template;

    if (playgroundConfig?.children) {
      // A tab listed in editablePlatforms opts in on purpose. Filter's Rails tab has
      // no structure mode, so its base template (`<Filter{{props}} />`) has no slot.
      const platformOptIn = Boolean(playgroundConfig.children.editablePlatforms?.includes(platform));
      if (!platformOptIn && template && !template.includes("{{children}}")) return false;

      if (playgroundConfig.children.hideWhenPropSet) {
        const shouldHide = playgroundConfig.children.hideWhenPropSet.some(
          (propName) => propValues[propName]?.enabled && propValues[propName]?.value
        );
        if (shouldHide) return false;
      }
      return playgroundConfig.children.editable || platformOptIn;
    }
    return needsChildren(kitName);
  }, [kitName, playgroundConfig, propValues, currentStructureMode?.template, platform]);

  const groupedGlobalProps = useMemo(
    () => groupPropDefinitions(globalProps, GLOBAL_PROP_GROUPS),
    [globalProps],
  );

  // Resolve template and propTargets - structure mode takes precedence
  const activeTemplate = currentStructureMode?.template ?? playgroundConfig?.template;
  const hasActiveTemplate = platform !== "rails" && Boolean(activeTemplate);
  
  // Merge propTargets: base config + structure mode overrides
  const activePropTargets = useMemo(() => {
    const base = playgroundConfig?.propTargets ?? {};
    const modeTargets = currentStructureMode?.propTargets ?? {};
    return { ...base, ...modeTargets };
  }, [playgroundConfig?.propTargets, currentStructureMode?.propTargets]);

  // Grouped props. Subcomponent controls with nowhere to go in this structure mode are hidden.
  const groupedProps = useMemo(() => {
    const available = Object.fromEntries(
      Object.entries(playgroundProps).filter(([name]) =>
        isSubcomponentControlAvailable(name, {
          template: activeTemplate,
          propTargets: activePropTargets,
          propInjection: playgroundConfig?.children?.propInjection,
          structureMode: activeStructureMode,
          propSyncOnEnable: playgroundConfig?.propSyncOnEnable,
        })
      )
    );
    const groups = playgroundConfig?.groups;
    if (!groups || groups.length === 0) {
      return [{ name: "", props: Object.entries(available) }];
    }
    return groupPropDefinitions(available, groups);
  }, [playgroundProps, playgroundConfig?.groups, playgroundConfig?.children?.propInjection, playgroundConfig?.propSyncOnEnable, activeTemplate, activePropTargets, activeStructureMode]);

  const activePropAliases = useMemo(() => {
    const base = playgroundConfig?.propAliases ?? {};
    const modeAliases = currentStructureMode?.propAliases ?? {};
    return { ...base, ...modeAliases };
  }, [playgroundConfig?.propAliases, currentStructureMode?.propAliases]);

  const activeExternalImports = useMemo(
    () => [
      ...(playgroundConfig?.externalImports ?? []),
      ...(currentStructureMode?.externalImports ?? []),
    ],
    [playgroundConfig?.externalImports, currentStructureMode?.externalImports]
  );

  const activeWrapper = currentStructureMode?.wrapper ?? playgroundConfig?.wrapper;
  const activeStatefulProps = useMemo(
    () => [
      ...(playgroundConfig?.statefulProps ?? []),
      ...(currentStructureMode?.statefulProps ?? []),
    ],
    [playgroundConfig?.statefulProps, currentStructureMode?.statefulProps]
  );

  const generatedRailsCode = useMemo(() => {
    if (platform !== "rails") return "";

    return generateRailsCode({
      kitName,
      propValues: propValuesForCodegen,
      propDefinitions: allPropDefinitions,
      // Match railsPreviewPayload so copied ERB renders what the preview shows.
      children: showChildren ? children : undefined,
      structureMode: activeStructureMode,
      tableDataVariable: activeDataPresetKey
        ? playgroundConfig?.dataPresets?.presets?.[activeDataPresetKey]?.railsTableData
        : undefined,
      presetColumnDefinitions: baselineRequiredValues.columnDefinitions?.value,
    });
  }, [platform, kitName, propValuesForCodegen, allPropDefinitions, children, showChildren, activeStructureMode, activeDataPresetKey, playgroundConfig?.dataPresets, baselineRequiredValues]);

  // Code generation
  const generatedDisplayCode = useMemo(() => {
    if (hasActiveTemplate && playgroundConfig) {
      return generateFromTemplate({
        template: activeTemplate!,
        propValues: propValuesForCodegen,
        propDefinitions: allPropDefinitions,
        codegenDefaultProps: playgroundConfig.codegenDefaultProps,
        propTargets: activePropTargets,
        propAliases: activePropAliases,
        children,
        childrenConfig: playgroundConfig.children,
        includeImport: true,
        customImports: currentStructureMode?.imports,
        externalImports: activeExternalImports,
        wrapper: activeWrapper,
        requiredProps,
        statefulProps: activeStatefulProps,
        structureMode: activeStructureMode,
      });
    }
    return generateCode({
      componentName: kitName,
      propValues: propValuesForCodegen,
      propDefinitions: allPropDefinitions,
      children: needsChildren(kitName) ? children : undefined,
      includeImport: true,
    });
  }, [kitName, propValuesForCodegen, allPropDefinitions, children, hasActiveTemplate, activeTemplate, activePropTargets, activePropAliases, playgroundConfig, currentStructureMode, activeExternalImports, activeWrapper, requiredProps, activeStatefulProps]);

  const generatedLiveCode = useMemo(() => {
    if (hasActiveTemplate && playgroundConfig) {
      return generateLiveFromTemplate({
        template: activeTemplate!,
        propValues: propValuesForCodegen,
        propDefinitions: allPropDefinitions,
        codegenDefaultProps: playgroundConfig.codegenDefaultProps,
        propTargets: activePropTargets,
        propAliases: activePropAliases,
        children,
        childrenConfig: playgroundConfig.children,
        customImports: currentStructureMode?.imports,
        externalImports: activeExternalImports,
        wrapper: activeWrapper,
        requiredProps,
        statefulProps: activeStatefulProps,
        structureMode: activeStructureMode,
      });
    }
    return generateLiveCode({
      componentName: kitName,
      propValues: propValuesForCodegen,
      propDefinitions: allPropDefinitions,
      children: needsChildren(kitName) ? children : undefined,
    });
  }, [kitName, propValuesForCodegen, allPropDefinitions, children, hasActiveTemplate, activeTemplate, activePropTargets, activePropAliases, playgroundConfig, currentStructureMode, activeExternalImports, activeWrapper, requiredProps, activeStatefulProps]);

  const previewCode = useMemo(() => {
    if (hasActiveTemplate) return generatedLiveCode;
    if (!hasModifiedProps && defaultExample?.source) {
      return prepareExampleCode(defaultExample.source);
    }
    return generatedLiveCode;
  }, [hasActiveTemplate, hasModifiedProps, defaultExample, generatedLiveCode]);

  const displayCode = useMemo(() => {
    if (platform === "rails") {
      if (!hasModifiedProps && defaultExample?.source && !playgroundConfig?.generatedRailsDefault) {
        return defaultExample.source;
      }
      return generatedRailsCode;
    }

    if (hasActiveTemplate) return generatedDisplayCode;
    if (!hasModifiedProps && defaultExample?.source) {
      return defaultExample.source;
    }
    return generatedDisplayCode;
  }, [
    platform,
    hasActiveTemplate,
    hasModifiedProps,
    defaultExample,
    playgroundConfig?.generatedRailsDefault,
    generatedDisplayCode,
    generatedRailsCode,
  ]);

  const railsPreviewPayload = useMemo(() => {
    const props: Record<string, unknown> = {};
    const global_props: Record<string, unknown> = {};

    Object.entries(propValuesForCodegen).forEach(([name, propValue]) => {
      if (!propValue.enabled) return;
      // The server renders table data from data_preset, not from sent rows.
      if (name === "tableData" && playgroundConfig?.dataPresets) return;

      if (globalProps[name]) {
        global_props[name] = propValue.value;
      } else {
        props[name] = propValue.value;
      }
    });

    return {
      props,
      global_props,
      children: showChildren && children.trim() ? children : undefined,
      structure_mode: activeStructureMode,
      ...(playgroundConfig?.dataPresets ? { data_preset: activeDataPresetKey } : {}),
    };
  }, [propValuesForCodegen, globalProps, showChildren, children, activeStructureMode, playgroundConfig?.dataPresets, activeDataPresetKey]);

  const handleStructureModeChange = useCallback(
    (modeKey: string) => {
      setActiveStructureMode(modeKey);
      setChildren(resolveChildren(null, modeKey));
      setPropValues((prev) => {
        const preservedEnabledProps: Record<string, PropValue> = {};
        Object.entries(prev).forEach(([name, value]) => {
          if (value.enabled) {
            preservedEnabledProps[name] = value;
          }
        });

        const modePropValues = buildPlaygroundPropValues(
          playgroundConfig,
          requiredProps,
          activeDataPresetKey,
          modeKey,
          null
        );

        return mergeImplicitDefaultPropValues(
          {
            ...preservedEnabledProps,
            ...modePropValues,
          },
          playgroundConfig,
          allPropDefinitions
        );
      });
      setActivePresetIndex(null);
    },
    [
      activeDataPresetKey,
      allPropDefinitions,
      resolveChildren,
      playgroundConfig,
      requiredProps,
    ]
  );

  const handleReset = useCallback(() => {
    const nextStructureMode = getStructureModeForPreset(
      firstPresetIndex,
      playgroundConfig?.structureModes?.default ?? null
    );
    const nextDataPresetKey = getDataPresetForPreset(firstPresetIndex, null);

    setActiveDataPresetKey(nextDataPresetKey);
    setPropValues(
      buildFullPropValues(
        nextDataPresetKey,
        nextStructureMode,
        firstPresetIndex
      )
    );
    setChildren(
      resolveChildren(
        firstPresetIndex,
        nextStructureMode
      )
    );
    setActivePresetIndex(firstPresetIndex);
    setActiveStructureMode(nextStructureMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    buildFullPropValues,
    resolveChildren,
    getDataPresetForPreset,
    getStructureModeForPreset,
    playgroundConfig,
    firstPresetIndex,
  ]);

  return {
    propValues,
    displayPropValues,
    children,
    activePresetIndex,
    activeStructureMode,
    activeDataPresetKey,

    reactProps: playgroundProps,
    globalProps,
    groupedGlobalProps,
    allPropDefinitions,
    groupedProps,
    propDisabledState,
    propSyncHints,
    activeHints,
    hasModifiedProps,
    hasTemplate: hasActiveTemplate,
    showChildren,
    previewCode,
    displayCode,
    railsPreviewPayload,
    availableStructureModes,
    availableDataPresets,
    requiredPropNames,
    platformPresets,
    activePlatformPresetIndex,

    handlePropChange,
    applyPreset,
    applyPlatformPreset,
    setChildren,
    handleStructureModeChange,
    handleDataPresetChange,
    handleReset,
  };
};
