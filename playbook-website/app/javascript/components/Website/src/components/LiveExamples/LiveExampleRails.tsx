import React, { useLayoutEffect, useRef } from "react";
import { Card } from "playbook-ui";
import PbKitRegistry from "kits/pb_kit_registry";
import { mountComponents } from "../../../../../utilities/mountComponent";
import ComponentRegistry from "../../../../../utilities/componentRegistry";
import { useDarkMode } from "../../contexts/DarkModeContext";
import { handleAdvancedTableAction } from "../../pages/KitShow/Tabs/Playground/railsAdvancedTable";

type LiveExampleRailsProps = {
  html: string;
  /** When false, skip re-executing inline scripts (safer for user-driven playground HTML). */
  executeScripts?: boolean;
};

type ScriptSnapshot = {
  attributes: { name: string; value: string }[];
  content: string;
  element: HTMLScriptElement;
};

const RAILS_EXAMPLE_CARD_HTML_OPTIONS = {
  style: {
    border: "none",
    boxSizing: "border-box",
    maxWidth: "100%",
    minWidth: 0,
  },
};

const RAILS_EXAMPLE_WRAPPER_STYLE: React.CSSProperties = {
  boxSizing: "border-box",
  maxWidth: "100%",
  minWidth: 0,
  overflowX: "visible",
  width: "100%",
};

const DEFERRED_SCRIPT_FOLLOWUP_MS = 50;

const transformScriptForLiveExecution = (scriptContent: string): string => {
  // Rails examples are injected after the page has already loaded, so
  // DOMContentLoaded/load callbacks need to run on a short timer instead.
  const usesDeferredInit =
    /DOMContentLoaded|addEventListener\s*\(\s*["']load["']/.test(scriptContent);

  if (usesDeferredInit) {
    let transformed = scriptContent;

    transformed = transformed.replace(
      /(window|document)\.addEventListener\s*\(\s*["'](?:DOMContentLoaded|load)["']\s*,\s*/g,
      "setTimeout(",
    );

    transformed = transformed.replace(
      /\}\s*\)\s*;?\s*$/,
      "}, 50);",
    );

    return transformed;
  }

  return scriptContent;
};

const applyDarkModeToRenderedRoots = (
  container: HTMLDivElement,
  darkMode: boolean,
): void => {
  const renderedRoots = Array.from(container.children) as HTMLElement[];

  renderedRoots.forEach((element) => {
    element.dataset.darkMode = String(darkMode);
    element.dataset.dark = String(darkMode);

    if (darkMode) {
      element.classList.add("dark");
    } else {
      element.classList.remove("dark");
    }
  });
};

const resetExampleOverflow = (element: HTMLElement): void => {
  element.style.overflowX = "auto";
  element.style.removeProperty("overflow-y");
};

const showExampleOverflow = (
  event: React.SyntheticEvent<HTMLDivElement>,
): void => {
  event.currentTarget.style.overflowX = "visible";
  event.currentTarget.style.overflowY = "visible";
};

// Flatpickr stores its instance on the input and owns calendar DOM outside
// React. Destroying it first keeps tab switches from leaving hidden calendars.
const destroyFlatpickrInstances = (element: HTMLElement): void => {
  const flatpickrInputs = Array.from(
    element.querySelectorAll<HTMLInputElement>("input"),
  );

  flatpickrInputs.forEach((input) => {
    const flatpickrInstance = (input as HTMLInputElement & {
      _flatpickr?: { destroy?: () => void };
    })._flatpickr;

    if (typeof flatpickrInstance?.destroy === "function") {
      flatpickrInstance.destroy();
    }
  });
};

// Rails Popover moves its tooltip into body. Capture the ids while the popover
// wrappers are still inside the live example so cleanup can find them later.
const collectPopoverTooltipIds = (container: HTMLElement): string[] => {
  const popoverElements = Array.from(
    container.querySelectorAll<HTMLElement>("[data-pb-popover-tooltip-id]"),
  );

  return popoverElements
    .map((element) => element.dataset.pbPopoverTooltipId)
    .filter((id): id is string => Boolean(id));
};

const removePortaledPopovers = (
  container: HTMLElement,
  tooltipIds: string[],
): void => {
  if (!tooltipIds.length) return;

  const tooltipIdSet = new Set(tooltipIds);
  const matchingTooltips = Array.from(
    document.body.querySelectorAll<HTMLElement>("[id]"),
  ).filter((element) => tooltipIdSet.has(element.id));

  matchingTooltips.forEach((tooltip) => {
    if (container.contains(tooltip)) return;

    destroyFlatpickrInstances(tooltip);
    tooltip.remove();
  });
};

const closeOpenDialogs = (container: HTMLElement): void => {
  container.querySelectorAll("dialog[open]").forEach((dialog) => {
    if (typeof dialog.close === "function") {
      dialog.close();
    }
  });
};

const scriptUsesDeferredInit = (scriptContent: string): boolean =>
  /DOMContentLoaded|addEventListener\s*\(\s*["']load["']/.test(scriptContent);

const executeInlineScripts = (
  container: HTMLElement,
  scripts: ScriptSnapshot[],
): boolean => {
  let needsDeferredFollowUp = false;

  scripts.forEach(({ attributes, content, element }) => {
    const newScript = document.createElement("script");
    attributes.forEach((attr) => {
      newScript.setAttribute(attr.name, attr.value);
    });

    // Do not wrap in an IIFE — docs examples often define top-level functions
    // (e.g. handleReset) referenced by html_options/onclick. Playground previews
    // already skip script execution via executeScripts={false}.
    newScript.textContent = transformScriptForLiveExecution(content);

    if (element.parentNode) {
      element.parentNode.replaceChild(newScript, element);
    } else {
      container.appendChild(newScript);
    }

    if (scriptUsesDeferredInit(content)) {
      needsDeferredFollowUp = true;
    }
  });

  return needsDeferredFollowUp;
};

const reinitializeRailsKits = (container: HTMLElement): void => {
  PbKitRegistry.rescan(container);
  mountComponents(container);
};

type DatePickerHelper = (config: Record<string, unknown>, scrollContainer: string) => void;

// Same rule as Playground::RailsRenderer::PLAIN_ELEMENT_ID.
const PLAIN_ELEMENT_ID = /^[A-Za-z][\w-]{0,99}$/;

// Same keys as Playground::RailsRenderer::DATE_PICKER_CONFIG_KEYS. Never pass
// customQuickPickDates (labels become HTML) or the selector/id options.
const DATE_PICKER_CONFIG_KEYS = [
  "allowInput", "closeOnSelect", "defaultDate", "disableDate", "disableRange", "disableWeekdays",
  "enableTime", "format", "hideIcon", "inline", "maxDate", "minDate", "mode", "pickerId", "plugins",
  "position", "required", "requiredIndicator", "selectionType", "showTimezone", "staticPosition",
  "thisRangesEndToday", "yearAscending", "yearRange",
];

const pickDatePickerConfig = (raw: unknown): Record<string, unknown> | null => {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  const config: Record<string, unknown> = {};
  DATE_PICKER_CONFIG_KEYS.forEach((key) => {
    if (key in source) config[key] = source[key];
  });
  // The helper writes the year list as HTML, so only two integers get through.
  const { yearRange } = config;
  const validYears = Array.isArray(yearRange) && yearRange.length === 2 && yearRange.every(Number.isInteger);
  if (!validYears || typeof config.pickerId !== "string" || !PLAIN_ELEMENT_ID.test(config.pickerId)) return null;
  return config;
};

// Playground previews strip inline scripts, so the Rails Date Picker's own
// flatpickr setup never runs. The preview endpoint sends the same config as
// JSON data; start it with the global helper. The helper looks the input up by
// pickerId across the document, so only start it when that resolves to the
// input inside this preview (never to another element on the docs page).
const initPlaygroundDatePickers = (container: HTMLElement): void => {
  const datePickerHelper = (window as Window & { datePickerHelper?: DatePickerHelper }).datePickerHelper;
  if (typeof datePickerHelper !== "function") return;

  container
    .querySelectorAll<HTMLElement>("[data-rails-playground-date-picker]")
    .forEach((wrapper) => {
      try {
        // The helper builds selectors and HTML from pickerId; accept plain ids only.
        const config = pickDatePickerConfig(JSON.parse(wrapper.dataset.railsPlaygroundDatePicker ?? ""));
        const input = config ? document.getElementById(config.pickerId as string) : null;
        if (!config || !input || !wrapper.contains(input) || "_flatpickr" in input) return;

        datePickerHelper(config, "");
      } catch {
        // Leave the plain input when the config cannot start flatpickr.
      }
    });
};

// Playground previews also strip the inline scripts of Selectable Card (display_input)
// and Selectable List. Do the same work here, inside this preview only: keep the
// card's visible input in step with its hidden one, and mark the list's checked rows.
const initPlaygroundSelectionKits = (container: HTMLElement): void => {
  container
    .querySelectorAll<HTMLElement>('.display_input[class*="pb_selectable_card_kit"]')
    .forEach((card) => {
      const cardInput = card.querySelector<HTMLInputElement>(":scope > input");
      const visibleInput = card.querySelector<HTMLInputElement>("input#checkbox-styled");
      if (!cardInput || !visibleInput) return;

      cardInput.addEventListener("change", () => { visibleInput.checked = cardInput.checked; });
      visibleInput.addEventListener("change", () => { cardInput.checked = visibleInput.checked; });
    });

  container.querySelectorAll<HTMLElement>(".pb_selectable_list_kit").forEach((list) => {
    list.addEventListener("change", () => {
      list.querySelectorAll("li").forEach((item) => {
        const input = item.querySelector<HTMLInputElement>("input[type=checkbox], input[type=radio]");
        if (input) item.classList.toggle("checked_item", input.checked);
      });
    });
  });
};

// The Advanced Table's example action buttons, which the copied ERB wires with a script.
const initPlaygroundAdvancedTableActions = (container: HTMLElement): void => {
  container
    .querySelectorAll<HTMLElement>(".pb_advanced_table")
    .forEach((table) => table.addEventListener("click", handleAdvancedTableAction));
};

const LiveExampleRails: React.FC<LiveExampleRailsProps> = ({
  html,
  executeScripts = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { darkMode } = useDarkMode();

  const handleBlurCapture = (event: React.FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget as Node | null;

    if (nextTarget && event.currentTarget.contains(nextTarget)) {
      return;
    }

    const wrapper = event.currentTarget;
    setTimeout(() => {
      const hasOpenPopup = wrapper.querySelector(
        ".pb_dropdown_container.open, .pb_multi_level_select .dropdown_menu.open, .pb_time_picker .pb_time_picker_container, .flatpickr-calendar.open",
      );
      if (hasOpenPopup) return;
      resetExampleOverflow(wrapper);
    }, 0);
  };

  useLayoutEffect(() => {
    if (!containerRef.current || !html) return;

    applyDarkModeToRenderedRoots(containerRef.current, darkMode);
  }, [html, darkMode]);

  useLayoutEffect(() => {
    if (!containerRef.current || !html) return;

    const container = containerRef.current;
    const portaledTooltipIds = collectPopoverTooltipIds(container);

    // Keep a copy of inline scripts before Playbook popovers move their
    // tooltip content out of this live example and into document.body.
    // Playground previews intentionally skip script execution — HTML there is
    // user-driven and must not run arbitrary JS in the docs origin.
    const scriptsToExecute: ScriptSnapshot[] = executeScripts
      ? Array.from(container.querySelectorAll("script")).map((script) => ({
          attributes: Array.from(script.attributes).map((attr) => ({
            name: attr.name,
            value: attr.value,
          })),
          content: script.textContent || "",
          element: script,
        }))
      : [];

    if (!executeScripts) {
      container.querySelectorAll("script").forEach((script) => script.remove());
    }

    // Returning from React to Rails can leave an older Rails tooltip in body.
    // Removing it prevents duplicate ids like filter-form... / filter-default.
    removePortaledPopovers(container, portaledTooltipIds);
    closeOpenDialogs(container);

    // React-rendered Rails kits (charts) mount their own roots. Keep the mount
    // points now: React swaps the HTML before this effect's cleanup runs.
    const reactMountPoints = Array.from(
      container.querySelectorAll<HTMLElement>("[data-pb-react-component]"),
    );

    // Playground previews never navigate: their links point at user-typed URLs
    // (or the preview endpoint, for Pagination) and leaving the page drops the playground.
    const anchorSelector = executeScripts ? 'a[href="#"]' : "a[href]";
    const preventHashNavigation = (e: Event) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest(anchorSelector);
      if (anchor) {
        e.preventDefault();
      }
    };
    container.addEventListener('click', preventHashNavigation);

    // Single init path: run inline scripts, then one scoped kit rescan.
    const initFrame = requestAnimationFrame(() => {
      const needsDeferredFollowUp = executeInlineScripts(container, scriptsToExecute);
      reinitializeRailsKits(container);
      if (!executeScripts) {
        initPlaygroundDatePickers(container);
        initPlaygroundSelectionKits(container);
        initPlaygroundAdvancedTableActions(container);
      }

      if (!needsDeferredFollowUp) return;

      // Scripts rewritten from DOMContentLoaded/load run on a short timer; rescan once after.
      const deferredTimeout = window.setTimeout(() => {
        reinitializeRailsKits(container);
      }, DEFERRED_SCRIPT_FOLLOWUP_MS);

      container.dataset.railsKitDeferredTimeout = String(deferredTimeout);
    });

    return () => {
      cancelAnimationFrame(initFrame);
      const deferredTimeoutId = container.dataset.railsKitDeferredTimeout;
      if (deferredTimeoutId) {
        window.clearTimeout(Number(deferredTimeoutId));
        delete container.dataset.railsKitDeferredTimeout;
      }
      closeOpenDialogs(container);
      // Popovers and flatpickr calendars can own body-level DOM. Clean them
      // before the React tree drops this live example.
      destroyFlatpickrInstances(container);
      removePortaledPopovers(container, portaledTooltipIds);
      // Unmount by element, since the mount points may already be detached.
      // Otherwise each preview update leaves a Highcharts instance behind.
      reactMountPoints.forEach((mountPoint) => ComponentRegistry.unmountWithin(mountPoint));
      container.removeEventListener('click', preventHashNavigation);
    };
  }, [html, executeScripts]);

  if (!html) return null;

  return (
    <Card
        borderNone
        dark={darkMode}
        htmlOptions={RAILS_EXAMPLE_CARD_HTML_OPTIONS}
        padding="md"
    >
      <div
          onBlurCapture={handleBlurCapture}
          onFocusCapture={showExampleOverflow}
          onPointerDownCapture={showExampleOverflow}
          style={RAILS_EXAMPLE_WRAPPER_STYLE}
      >
        <div dangerouslySetInnerHTML={{ __html: html }}
            ref={containerRef}
        />
      </div>
    </Card>
  );
};

export default LiveExampleRails;
