// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import PbEnhancedElement from "../pb_enhanced_element";
import { createPopper, Instance as PopperInstance } from "@popperjs/core";
import flatpickr from "flatpickr";
import { angleLeftString, angleRightString } from "../utilities/icons/iconStrings";
import selectionTypePlugins from "../pb_date_picker/selection_type_plugins";
import { formatDatesFor, parseDatesFor } from "../pb_date_picker/date_picker_format";

const INTERACTIVE_FILTER_SELECTOR = "[data-pb-interactive-filter]";

/**
 * Rails-side enhanced behavior for interactive applied-filter chips.
 *
 * The chip <button> is the trigger; this class owns:
 *   - click → popover open/close + popper positioning
 *   - option-click handling (select/dropdown editors)
 *   - flatpickr initialization (date-picker editor)
 *   - syncing the chosen value back to a target form input
 *   - optional auto-submit of the parent form
 *
 * The tooltip is teleported to <body> at connect() so it escapes the filter
 * row's overflow clipping (see _filter.scss for position:fixed).
 */
export default class PbFilter extends PbEnhancedElement {
  _popper: PopperInstance | null = null;
  _picker: any = null;
  _tooltip: HTMLElement | null = null;
  _bodyClickHandler: ((e: MouseEvent) => void) | null = null;
  _optionClickHandler: ((e: MouseEvent) => void) | null = null;
  _targetSyncHandler: ((e: Event) => void) | null = null;
  _formResetHandler: ((e: Event) => void) | null = null;
  _isOpen = false;
  _isApplying = false;

  _type: string | undefined;
  _popoverId: string | undefined;
  _targetInputId: string | undefined;
  _autoSubmit = false;
  _pendingSubmitInput: HTMLElement | null = null;

  static get selector() {
    return INTERACTIVE_FILTER_SELECTOR;
  }

  connect() {
    const { dataset } = this.element;
    this._type = dataset.pbFilterType;
    this._popoverId = dataset.pbFilterPopoverId;
    this._targetInputId = dataset.pbFilterTarget;
    this._autoSubmit = dataset.pbFilterAutoSubmit === "true";

    this.element.addEventListener("click", (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      this.toggle();
    });

    if (this._type === "select" || this._type === "dropdown") {
      this.bindOptionClicks();
    }

    this.bindTargetSync();

    const tooltip = this.tooltip;
    if (tooltip && tooltip.parentElement !== document.body) {
      document.body.appendChild(tooltip);
      tooltip.style.position = "fixed";
      tooltip.style.top = "0";
      tooltip.style.left = "0";
      tooltip.style.margin = "0";
    }
  }

  disconnect() {
    this._popper?.destroy();
    this._popper = null;

    this._picker?.destroy();
    this._picker = null;
    this._pendingSubmitInput = null;

    if (this._bodyClickHandler) {
      document.removeEventListener("click", this._bodyClickHandler, true);
      this._bodyClickHandler = null;
    }

    if (this._optionClickHandler) {
      document.removeEventListener("click", this._optionClickHandler);
      this._optionClickHandler = null;
    }

    if (this._targetSyncHandler) {
      document.removeEventListener("pb:dropdown:selected", this._targetSyncHandler);
      document.removeEventListener("change", this._targetSyncHandler);
      this._targetSyncHandler = null;
    }

    if (this._formResetHandler) {
      document.removeEventListener("reset", this._formResetHandler);
      this._formResetHandler = null;
    }

    if (this._tooltip && this._tooltip.parentElement === document.body) {
      this._tooltip.remove();
    }
    this._tooltip = null;
  }

  get tooltip(): HTMLElement | null {
    if (this._tooltip) return this._tooltip;
    if (!this._popoverId) return null;
    this._tooltip = document.getElementById(this._popoverId);
    return this._tooltip;
  }

  toggle() {
    this._isOpen ? this.hide() : this.show();
  }

  show() {
    const tooltip = this.tooltip;
    if (!tooltip) return;

    if (tooltip.parentElement !== document.body) {
      document.body.appendChild(tooltip);
      tooltip.style.position = "fixed";
      tooltip.style.top = "0";
      tooltip.style.left = "0";
      tooltip.style.margin = "0";
    }

    tooltip.classList.remove("hide");
    tooltip.classList.add("show");
    this._isOpen = true;

    if (!this._popper) {
      this._popper = createPopper(this.element, tooltip, {
        placement: "bottom-start",
        strategy: "fixed",
        modifiers: [{ name: "offset", options: { offset: [0, 8] } }],
      });
    } else {
      this._popper.update();
    }

    if (this._type === "date-picker" && !this._picker) {
      this.initFlatpickr();
    }

    this.bindBodyClickToClose();
  }

  hide() {
    const tooltip = this.tooltip;
    if (!tooltip) return;
    tooltip.classList.remove("show");
    tooltip.classList.add("hide");
    this._isOpen = false;

    if (this._bodyClickHandler) {
      document.removeEventListener("click", this._bodyClickHandler, true);
      this._bodyClickHandler = null;
    }

    this.resetIncompleteRange();
    this.submitPendingDates();
  }

  // A range closed before its end date goes back to the chip's current value
  resetIncompleteRange() {
    const picker = this._picker;
    if (picker?.config.mode !== "range" || picker.selectedDates.length !== 1) return;
    picker.setDate(this.targetDates() ?? (this.element.dataset.pbFilterValue || []), false);
  }

  // Multiple date chips submit when the popover closes, not on every click
  submitPendingDates() {
    const input = this._pendingSubmitInput;
    if (!input) return;
    this._pendingSubmitInput = null;
    this.maybeAutoSubmit(input);
  }

  // Apply (or another submit button of the same form) submits the pending dates itself
  isSubmitterForPendingForm(target: HTMLElement): boolean {
    const form = this._pendingSubmitInput?.closest("form");
    if (!form) return false;
    const submitter = target.closest("button, input") as HTMLButtonElement | HTMLInputElement | null;
    return submitter?.type === "submit" && submitter.form === form;
  }

  bindBodyClickToClose() {
    if (this._bodyClickHandler) return;

    this._bodyClickHandler = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (this.element.contains(target)) return;
      if (this.tooltip && this.tooltip.contains(target)) return;
      if (this.isSubmitterForPendingForm(target)) this._pendingSubmitInput = null;
      this.hide();
    };

    setTimeout(() => {
      if (this._bodyClickHandler) {
        document.addEventListener("click", this._bodyClickHandler, true);
      }
    }, 0);
  }

  bindOptionClicks() {
    if (this._optionClickHandler || !this._popoverId) return;

    const popoverId = this._popoverId;

    this._optionClickHandler = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const option = target.closest(
        "[data-pb-filter-option-value]"
      ) as HTMLElement | null;
      if (!option) return;

      const popover = document.getElementById(popoverId);
      if (!popover || !popover.contains(option)) return;

      const value = option.dataset.pbFilterOptionValue;
      const label = option.dataset.pbFilterOptionLabel || value;
      if (value === undefined) return;

      this.applyChange(value, label);
      this.hide();
    };

    document.addEventListener("click", this._optionClickHandler);
  }

  initFlatpickr() {
    const tooltip = this.tooltip;
    if (!tooltip) return;
    const mount = tooltip.querySelector(
      "[data-pb-filter-date-mount]"
    ) as HTMLElement | null;
    if (!mount) return;

    const { dataset } = this.element;
    const mode = (dataset.pbFilterDateMode || "single") as
      | "single"
      | "range"
      | "multiple";

    this._picker = flatpickr(mount, {
      inline: true,
      defaultDate: this.targetDates() ?? (dataset.pbFilterValue || undefined),
      mode,
      // Keep before minDate/maxDate: flatpickr parses them with this format before plugins (e.g. month's F Y) run.
      dateFormat: dataset.pbFilterDateFormat || "m/d/Y",
      plugins: selectionTypePlugins(dataset.pbFilterDateSelectionType),
      minDate: dataset.pbFilterDateMin || undefined,
      maxDate: dataset.pbFilterDateMax || undefined,
      nextArrow: `<div style="height: 14px;">${angleRightString}</div>`,
      prevArrow: `<div style="height: 14px;">${angleLeftString}</div>`,
      onChange: (dates: Date[], dateStr: string, instance) => {
        // Use the instance's mode: plugins can override the configured one (weekSelect forces single).
        const pickerMode = instance.config.mode;
        // Wait for a range's end date, so a half-picked range never reaches the form
        if (pickerMode === "range" && dates.length < 2) return;
        this.applyChange(dateStr, dateStr, dates, pickerMode === "multiple");
        if (pickerMode !== "multiple") this.hide();
      },
    });
  }

  // Keep the chip in sync with its target_input when it changes some other way
  // (a linked quickpick, another chip, or the form inside the filter popover).
  bindTargetSync() {
    if (this._targetSyncHandler || !this._targetInputId) return;
    const targetId = this._targetInputId;

    this._targetSyncHandler = (event: Event) => {
      if (this._isApplying) return;
      const target = document.getElementById(targetId);
      if (!target) return;

      if (this._type === "dropdown") {
        const dropdownRoot = this.resolveDropdownRoot(target);
        if (!dropdownRoot || event.target !== dropdownRoot) return;
        this.syncFromDropdownOption(dropdownRoot, (event as CustomEvent).detail);
        return;
      }

      if (event.target !== target) return;
      this.syncFromTargetState();
    };

    const eventName = this._type === "dropdown" ? "pb:dropdown:selected" : "change";
    document.addEventListener(eventName, this._targetSyncHandler);

    // Form reset restores controls without change or pb:dropdown:selected events
    this._formResetHandler = (event: Event) => {
      const form = document.getElementById(targetId)?.closest("form");
      if (!form || event.target !== form) return;
      // Wait for the native reset, then for kit reset handlers that also defer (e.g. Date Picker restoring default_date)
      setTimeout(() => setTimeout(() => this.syncFromTargetState(), 0), 0);
    };
    document.addEventListener("reset", this._formResetHandler);
  }

  syncFromTargetState() {
    const target = this._targetInputId && document.getElementById(this._targetInputId);
    if (!target) return;

    if (this._type === "dropdown") {
      const dropdownRoot = this.resolveDropdownRoot(target) as
        | (HTMLElement & { _pbDropdownInstance?: { selectedOptionJson?: string | null, isMultiSelect?: boolean } })
        | null;
      // Chips hold one value, so multi-select dropdowns aren't synced
      if (!dropdownRoot || dropdownRoot._pbDropdownInstance?.isMultiSelect) return;
      const json = dropdownRoot._pbDropdownInstance?.selectedOptionJson;
      this.syncFromDropdownOption(dropdownRoot, json ? JSON.parse(json) : null);
      return;
    }

    const value = (target as HTMLInputElement).value;
    this.syncFromTarget(value, this.optionLabelFor(value) ?? value, this.targetDates() ?? undefined);
  }

  // A date-picker chip's target dates. Read as dates, not the input's string: the chip calendar's
  // format may differ from its Date Picker's. Null when they can't be read.
  targetDates(): Date[] | null {
    if (this._type !== "date-picker" || !this._targetInputId) return null;
    const input = document.getElementById(this._targetInputId) as
      | (HTMLInputElement & { _flatpickr?: { selectedDates: Date[] } })
      | null;
    if (!input) return null;
    return input._flatpickr?.selectedDates ?? parseDatesFor(input, input.value);
  }

  syncFromDropdownOption(dropdownRoot: HTMLElement, option: { id?: unknown, value?: unknown, label?: string } | null) {
    // Chips hold one value; multi-select dropdowns send an array
    if (Array.isArray(option)) return;
    if (option) {
      this.syncFromTarget(String(option.id ?? option.value ?? option.label), option.label);
      return;
    }
    // A blank quickpick selection clears its linked dates after its selected event, so check them once it's done
    queueMicrotask(() =>
      this.syncFromTarget("", this.hasLinkedDates(dropdownRoot) ? "Custom" : "")
    );
  }

  syncFromTarget(value: string, label: string, dates?: Date[]) {
    if (value === (this.element.dataset.pbFilterValue || "") && label === this.displayText) return;
    this.updateChipDisplay(value, label);
    this._picker?.setDate(dates?.length ? dates : value, false);
  }

  get displayText(): string {
    return this.element.querySelector("[data-pb-filter-value-display]")?.textContent ?? "";
  }

  optionLabelFor(value: string): string | undefined {
    const option = Array.from(
      this.tooltip?.querySelectorAll<HTMLElement>("[data-pb-filter-option-value]") ?? []
    ).find((el) => el.dataset.pbFilterOptionValue === value);
    return option?.dataset.pbFilterOptionLabel;
  }

  hasLinkedDates(dropdownRoot: HTMLElement): boolean {
    const { controlsStartId, controlsEndId } = dropdownRoot.dataset;
    return [controlsStartId, controlsEndId].some(
      (id) => id && (document.getElementById(id) as HTMLInputElement | null)?.value
    );
  }

  // A date picked from a chip makes the range custom, as picking it in the form does.
  clearLinkedQuickpick(dateInputId: string) {
    const id = CSS.escape(dateInputId);
    const quickpick = document.querySelector(
      `[data-pb-dropdown][data-controls-start-id="${id}"], [data-pb-dropdown][data-controls-end-id="${id}"]`
    ) as (HTMLElement & { _pbDropdownInstance?: { clearSelected: () => void } }) | null;
    quickpick?._pbDropdownInstance?.clearSelected();
  }

  updateChipDisplay(value: string, label: string) {
    const display = this.element.querySelector(
      "[data-pb-filter-value-display]"
    ) as HTMLElement | null;
    if (display) display.textContent = label || "—";

    this.element.dataset.pbFilterValue = value;
    this.updateChipOptionActiveStates(value);
  }

  applyChange(value: string, label: string, dates?: Date[], deferSubmit = false) {
    this.updateChipDisplay(value, label);

    if (!this._targetInputId) return;

    const target = document.getElementById(this._targetInputId) as
      | HTMLElement
      | null;
    if (!target) {
      console.warn(
        `[PbFilter] target_input "${this._targetInputId}" not found in the DOM — verify the ID matches a form field or dropdown.`
      );
      return;
    }

    const syncTarget =
      this._type === "dropdown"
        ? this.resolveDropdownRoot(target) || target
        : target;

    this._isApplying = true;
    try {
      if (this.syncDropdownTarget(syncTarget, value)) {
        if (this._autoSubmit) this.maybeAutoSubmit(target);
        return;
      }

      const input = target as HTMLInputElement | HTMLSelectElement;
      const fpHost = input as HTMLInputElement & { _flatpickr?: any, _pbPendingDates?: { value: string, dates: Date[] } };
      // The chip's format may differ from the target Date Picker's, so write its dates in the picker's format
      if (fpHost._flatpickr?.setDate) {
        fpHost._flatpickr.setDate(dates ?? value, false);
      } else if (dates) {
        // The date picker hasn't initialized yet (deferred inside the filter popover). Keep the
        // parsed dates so it starts with them.
        input.value = formatDatesFor(input, dates) ?? value;
        fpHost._pbPendingDates = { value: input.value, dates };
      } else {
        input.value = value;
      }
      input.dispatchEvent(new Event("change", { bubbles: true }));

      if (this._type === "date-picker") this.clearLinkedQuickpick(input.id);

      if (!this._autoSubmit) return;
      if (deferSubmit) {
        this._pendingSubmitInput = input;
      } else {
        this.maybeAutoSubmit(input);
      }
    } finally {
      this._isApplying = false;
    }
  }

  updateChipOptionActiveStates(value: string) {
    const tooltip = this.tooltip;
    if (!tooltip) return;

    tooltip
      .querySelectorAll("[data-pb-filter-option-value]")
      .forEach((optionEl) => {
        const option = optionEl as HTMLElement;
        const isActive = option.dataset.pbFilterOptionValue === value;
        option.classList.toggle("active", isActive);
        option.setAttribute("aria-selected", String(isActive));

        const checkIcon = option.querySelector(
          ".pb_icon_kit, .pb_icon_kit_xs, [class*='fa-check']"
        );
        if (isActive && !checkIcon) {
          const icon = document.createElement("i");
          icon.className = "far fa-check fa-fw fa-xs";
          option.appendChild(icon);
        } else if (!isActive && checkIcon) {
          checkIcon.remove();
        }
      });
  }

  resolveDropdownRoot(target: HTMLElement): HTMLElement | null {
    if (target.matches("[data-pb-dropdown]")) return target;
    return target.closest("[data-pb-dropdown]") as HTMLElement | null;
  }

  syncDropdownTarget(target: HTMLElement, value: string): boolean {
    const dropdownRoot = this.resolveDropdownRoot(target);
    if (!dropdownRoot) return false;

    const dropdownId = dropdownRoot.id;
    const applySelection = () => {
      const instance = (
        dropdownRoot as HTMLElement & {
          _pbDropdownInstance?: {
            setSelectionByOptionId: (id: string) => void,
          },
        }
      )._pbDropdownInstance;

      if (instance?.setSelectionByOptionId) {
        instance.setSelectionByOptionId(value);
        return true;
      }
      return false;
    };

    if (!applySelection() && dropdownId) {
      document.dispatchEvent(
        new CustomEvent("pb:dropdown:select", {
          detail: { dropdownId, optionId: value },
        })
      );
    }

    if (!applySelection()) {
      requestAnimationFrame(() => applySelection());
    }

    const hiddenInput = dropdownRoot.querySelector(
      "[data-dropdown-selected-option]"
    ) as HTMLInputElement | null;
    if (hiddenInput && hiddenInput.value !== value) {
      hiddenInput.value = value;
    }
    hiddenInput?.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  maybeAutoSubmit(input: HTMLElement) {
    if (!this._autoSubmit) return;

    const form = input.closest("form");
    if (form) {
      form.requestSubmit();
    } else {
      console.warn(
        "[PbFilter] auto_submit: no <form> ancestor found for target input",
        input,
        "— verify target_input points to a field inside a <form> element."
      );
    }
  }
}
