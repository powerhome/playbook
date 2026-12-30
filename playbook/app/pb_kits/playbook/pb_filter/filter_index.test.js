import PbFilter from "./index";
import datePickerHelper from "../pb_date_picker/date_picker_helper";
import { autoPositionFixed } from "../utilities/autoPositionFixed";

const mockStopPositioning = jest.fn();

jest.mock("../utilities/autoPositionFixed", () => ({
  autoPositionFixed: jest.fn(() => mockStopPositioning),
}));

const CHIP_ID = "pb-interactive-filter-test-week";
const POPOVER_ID = `${CHIP_ID}-popover`;

const flush = async () => {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

// Mirrors the date-picker chip markup rendered by filter.html.erb.
const renderDateChip = ({ mode, selectionType, value = "05/06/2026" }) => {
  const container = document.createElement("div");
  container.innerHTML = `
    <button type="button"
            class="pb_interactive_filter_trigger"
            id="${CHIP_ID}"
            data-pb-interactive-filter="true"
            data-pb-filter-name="Week"
            data-pb-filter-type="date-picker"
            data-pb-filter-popover-id="${POPOVER_ID}"
            data-pb-filter-value="${value}"
            ${mode ? `data-pb-filter-date-mode="${mode}"` : ""}
            ${selectionType ? `data-pb-filter-date-selection-type="${selectionType}"` : ""}>
      <span data-pb-filter-value-display>05/06/2026</span>
    </button>
    <div class="pb_popover_tooltip hide" id="${POPOVER_ID}" role="tooltip">
      <div class="pb_popover_body">
        <div data-pb-filter-date-mount></div>
      </div>
    </div>
  `;
  document.body.appendChild(container);
  return container;
};

const chip = () => document.getElementById(CHIP_ID);
const editor = () => document.getElementById(POPOVER_ID);
const isOpen = () => editor().classList.contains("show");
const clickDay = (label) =>
  editor().querySelector(`.flatpickr-day[aria-label="${label}"]`).click();

describe("PbFilter interactive date-picker chips (Rails)", () => {
  let container;

  beforeAll(() => {
    PbFilter.start();
  });

  afterAll(() => {
    PbFilter.stop();
  });

  afterEach(async () => {
    container?.remove();
    editor()?.remove();
    await flush();
  });

  test.each(["range", "multiple"])(
    "week chip with mode %s emits one date and closes, since weekSelect forces single mode",
    async (mode) => {
      container = renderDateChip({ mode, selectionType: "week" });
      await flush();

      chip().click();
      expect(isOpen()).toBe(true);

      clickDay("May 13, 2026");

      expect(chip().dataset.pbFilterValue).toBe("05/13/2026");
      expect(isOpen()).toBe(false);
    }
  );

  test("range chip without a selection type stays open after the first date", async () => {
    container = renderDateChip({ mode: "range", value: "05/06/2026 to 05/08/2026" });
    await flush();

    chip().click();
    clickDay("May 13, 2026");

    expect(isOpen()).toBe(true);
  });
});

// Date Range (quickpick dropdown) + Start Date chips targeting the same form, as in _filter_interactive.html.erb.
const renderLinkedChips = () => {
  const container = document.createElement("div");
  container.innerHTML = `
    <button type="button" id="range-chip"
            data-pb-interactive-filter="true"
            data-pb-filter-type="dropdown"
            data-pb-filter-popover-id="range-chip-popover"
            data-pb-filter-target="linked-quickpick"
            data-pb-filter-value="This Week">
      <span data-pb-filter-value-display>This Week</span>
    </button>
    <div class="pb_popover_tooltip hide" id="range-chip-popover">
      <ul>
        <li data-pb-filter-option-value="This Week" data-pb-filter-option-label="This Week">This Week</li>
        <li data-pb-filter-option-value="Last Month" data-pb-filter-option-label="Last Month">Last Month</li>
      </ul>
    </div>
    <button type="button" id="start-chip"
            data-pb-interactive-filter="true"
            data-pb-filter-type="date-picker"
            data-pb-filter-popover-id="start-chip-popover"
            data-pb-filter-target="linked-start"
            data-pb-filter-value="05/04/2026">
      <span data-pb-filter-value-display>05/04/2026</span>
    </button>
    <div class="pb_popover_tooltip hide" id="start-chip-popover">
      <div data-pb-filter-date-mount></div>
    </div>
    <form>
      <div data-pb-dropdown id="linked-quickpick" data-pb-dropdown-variant="quickpick"
           data-controls-start-id="linked-start"></div>
      <input id="linked-start" name="start_date" />
    </form>
  `;
  document.body.appendChild(container);
  return container;
};

const display = (id) =>
  document.querySelector(`#${id} [data-pb-filter-value-display]`).textContent;

describe("PbFilter interactive chips stay in sync with their target inputs (Rails)", () => {
  let container;

  beforeAll(() => PbFilter.start());
  afterAll(() => PbFilter.stop());

  afterEach(async () => {
    container?.remove();
    ["range-chip-popover", "start-chip-popover"].forEach((id) =>
      document.getElementById(id)?.remove()
    );
    await flush();
  });

  test("a date-picker chip follows changes to its target input", async () => {
    container = renderLinkedChips();
    await flush();

    const startInput = document.getElementById("linked-start");
    startInput.value = "04/01/2026";
    startInput.dispatchEvent(new Event("change", { bubbles: true }));

    expect(display("start-chip")).toBe("04/01/2026");
    expect(document.getElementById("start-chip").dataset.pbFilterValue).toBe("04/01/2026");
  });

  test("a date-picker chip's open calendar clears when its target input is cleared", async () => {
    container = renderLinkedChips();
    await flush();

    document.getElementById("start-chip").click();
    const picker = document.querySelector("#start-chip-popover [data-pb-filter-date-mount]")._flatpickr;
    expect(picker.selectedDates).toHaveLength(1);

    const startInput = document.getElementById("linked-start");
    startInput.value = "";
    startInput.dispatchEvent(new Event("change", { bubbles: true }));

    expect(display("start-chip")).toBe("—");
    expect(picker.selectedDates).toHaveLength(0);
  });

  test("chips follow their target inputs after a form reset", async () => {
    container = renderLinkedChips();
    await flush();

    const startInput = document.getElementById("linked-start");
    startInput.setAttribute("value", "05/04/2026");
    startInput.value = "04/01/2026";
    startInput.dispatchEvent(new Event("change", { bubbles: true }));
    expect(display("start-chip")).toBe("04/01/2026");

    document.getElementById("linked-quickpick")._pbDropdownInstance = { selectedOptionJson: null };
    container.querySelector("form").reset();
    await flush();
    await flush();

    expect(display("start-chip")).toBe("05/04/2026");
    // The quickpick was cleared by the reset while the Start date is set, so the range is custom
    expect(display("range-chip")).toBe("Custom");
  });

  test("a dropdown chip follows the dropdown's selection, showing Custom when cleared to custom dates", async () => {
    container = renderLinkedChips();
    await flush();

    const quickpick = document.getElementById("linked-quickpick");
    quickpick.dispatchEvent(
      new CustomEvent("pb:dropdown:selected", { detail: { id: "Last Month", label: "Last Month" }, bubbles: true })
    );
    expect(display("range-chip")).toBe("Last Month");
    expect(document.querySelector("[data-pb-filter-option-value='Last Month']").classList.contains("active")).toBe(true);

    document.getElementById("linked-start").value = "04/01/2026";
    quickpick.dispatchEvent(new CustomEvent("pb:dropdown:selected", { detail: null, bubbles: true }));
    await flush();
    expect(display("range-chip")).toBe("Custom");
    expect(document.getElementById("range-chip").dataset.pbFilterValue).toBe("");
  });

  test("a reset without default_date clears the chip calendar, not just its label", async () => {
    container = renderLinkedChips();
    const startInput = document.getElementById("linked-start");
    const kit = document.createElement("div");
    kit.className = "pb_date_picker_kit";
    startInput.replaceWith(kit);
    kit.appendChild(startInput);
    // A real form Date Picker with no default_date
    datePickerHelper({ pickerId: "linked-start", format: "m/d/Y", yearRange: [2020, 2030], plugins: [], mode: "single" }, "");
    await flush();

    startInput._flatpickr.setDate("05/13/2026", true);
    document.getElementById("start-chip").click();
    const chipPicker = document.querySelector("#start-chip-popover [data-pb-filter-date-mount]")._flatpickr;
    expect(chipPicker.selectedDates).toEqual([new Date(2026, 4, 13)]);

    container.querySelector("form").reset();
    // The Date Picker's reset handler, then the chip's (which waits two ticks)
    await flush();
    await flush();
    await flush();

    expect(startInput._flatpickr.selectedDates).toEqual([]);
    expect(display("start-chip")).toBe("—");
    expect(chipPicker.selectedDates).toEqual([]);
  });

  test("a dropdown chip ignores multi-select selections", async () => {
    container = renderLinkedChips();
    await flush();

    document.getElementById("linked-quickpick").dispatchEvent(
      new CustomEvent("pb:dropdown:selected", { detail: [{ id: "a", label: "A" }], bubbles: true })
    );
    await flush();

    expect(display("range-chip")).toBe("This Week");
  });

  test("a date-picker chip reads and writes dates in its target Date Picker's format", async () => {
    container = renderLinkedChips();
    // The target Date Picker uses a different format than the chip calendar (m/d/Y)
    container.querySelector("form").dataset.pbDateFormat = "Y-m-d";
    await flush();

    const startInput = document.getElementById("linked-start");
    startInput.value = "2026-04-01";
    startInput.dispatchEvent(new Event("change", { bubbles: true }));
    expect(display("start-chip")).toBe("2026-04-01");

    document.getElementById("start-chip").click();
    const picker = document.querySelector("#start-chip-popover [data-pb-filter-date-mount]")._flatpickr;
    expect(picker.selectedDates).toEqual([new Date(2026, 3, 1)]);

    document.querySelector('#start-chip-popover .flatpickr-day[aria-label="April 13, 2026"]').click();
    expect(startInput.value).toBe("2026-04-13");
    expect(startInput._pbPendingDates).toEqual({ value: "2026-04-13", dates: [new Date(2026, 3, 13)] });
  });

  test("a blank quickpick selection shows an empty range once its linked dates are cleared", async () => {
    container = renderLinkedChips();
    await flush();

    const startInput = document.getElementById("linked-start");
    startInput.value = "04/01/2026";
    // Mirrors the dropdown: the selected event fires before the linked dates are cleared
    document.getElementById("linked-quickpick").dispatchEvent(
      new CustomEvent("pb:dropdown:selected", { detail: null, bubbles: true })
    );
    startInput.value = "";
    await flush();

    expect(display("range-chip")).toBe("—");
  });

  test("picking a date from a date-picker chip clears the linked quickpick", async () => {
    container = renderLinkedChips();
    await flush();

    const clearSelected = jest.fn();
    document.getElementById("linked-quickpick")._pbDropdownInstance = { clearSelected };

    document.getElementById("start-chip").click();
    document.querySelector('#start-chip-popover .flatpickr-day[aria-label="May 13, 2026"]').click();

    expect(document.getElementById("linked-start").value).toBe("05/13/2026");
    expect(clearSelected).toHaveBeenCalled();
    // linked-start has no flatpickr yet, so the chip keeps the parsed date for its init
    expect(document.getElementById("linked-start")._pbPendingDates).toEqual({
      value: "05/13/2026",
      dates: [new Date(2026, 4, 13)],
    });
  });
});

// A date-picker chip that auto-submits (the default) and targets an input inside a form.
const renderAutoSubmitDateChip = (mode, value = "05/06/2026") => {
  const container = document.createElement("div");
  container.innerHTML = `
    <button type="button" id="auto-chip"
            data-pb-interactive-filter="true"
            data-pb-filter-type="date-picker"
            data-pb-filter-popover-id="auto-chip-popover"
            data-pb-filter-target="auto-target"
            data-pb-filter-value="${value}"
            data-pb-filter-auto-submit="true"
            data-pb-filter-date-mode="${mode}">
      <span data-pb-filter-value-display>05/06/2026</span>
    </button>
    <div class="pb_popover_tooltip hide" id="auto-chip-popover">
      <div data-pb-filter-date-mount></div>
    </div>
    <form>
      <input id="auto-target" name="dates" />
      <button type="submit" id="auto-apply">Apply</button>
    </form>
  `;
  document.body.appendChild(container);
  const requestSubmit = jest.fn();
  container.querySelector("form").requestSubmit = requestSubmit;
  return { container, requestSubmit };
};

describe("PbFilter date-picker chips auto-submit once the selection is done (Rails)", () => {
  let container;
  const autoChip = () => document.getElementById("auto-chip");
  const autoEditorOpen = () => document.getElementById("auto-chip-popover").classList.contains("show");
  const clickAutoDay = (label) =>
    document.querySelector(`#auto-chip-popover .flatpickr-day[aria-label="${label}"]`).click();

  beforeAll(() => PbFilter.start());
  afterAll(() => PbFilter.stop());

  afterEach(async () => {
    container?.remove();
    document.getElementById("auto-chip-popover")?.remove();
    await flush();
  });

  test("single mode submits on the first pick", async () => {
    let requestSubmit;
    ({ container, requestSubmit } = renderAutoSubmitDateChip("single"));
    await flush();

    autoChip().click();
    clickAutoDay("May 13, 2026");

    expect(requestSubmit).toHaveBeenCalledTimes(1);
    expect(autoEditorOpen()).toBe(false);
  });

  test("range mode waits for the end date, then submits and closes", async () => {
    let requestSubmit;
    ({ container, requestSubmit } = renderAutoSubmitDateChip("range", "05/06/2026 to 05/08/2026"));
    await flush();

    autoChip().click();
    clickAutoDay("May 13, 2026");
    expect(requestSubmit).not.toHaveBeenCalled();
    expect(autoEditorOpen()).toBe(true);

    clickAutoDay("May 15, 2026");
    expect(requestSubmit).toHaveBeenCalledTimes(1);
    expect(autoEditorOpen()).toBe(false);
  });

  test("range mode keeps a start date alone out of the form", async () => {
    let requestSubmit;
    ({ container, requestSubmit } = renderAutoSubmitDateChip("range", "05/06/2026 to 05/08/2026"));
    await flush();

    autoChip().click();
    clickAutoDay("May 13, 2026");
    expect(document.getElementById("auto-target").value).toBe("");
    autoChip().click();

    expect(autoEditorOpen()).toBe(false);
    expect(requestSubmit).not.toHaveBeenCalled();
    expect(document.getElementById("auto-target").value).toBe("");
    expect(autoChip().dataset.pbFilterValue).toBe("05/06/2026 to 05/08/2026");
  });

  test("multiple mode submits once when the popover closes", async () => {
    let requestSubmit;
    ({ container, requestSubmit } = renderAutoSubmitDateChip("multiple"));
    await flush();

    autoChip().click();
    clickAutoDay("May 13, 2026");
    clickAutoDay("May 15, 2026");
    expect(requestSubmit).not.toHaveBeenCalled();
    expect(autoEditorOpen()).toBe(true);

    autoChip().click();
    expect(requestSubmit).toHaveBeenCalledTimes(1);
  });

  test("multiple mode leaves the submit to Apply when Apply closes the chip", async () => {
    let requestSubmit;
    ({ container, requestSubmit } = renderAutoSubmitDateChip("multiple"));
    const onSubmit = jest.fn((event) => event.preventDefault());
    container.querySelector("form").addEventListener("submit", onSubmit);
    await flush();

    autoChip().click();
    clickAutoDay("May 13, 2026");
    await flush();
    document.getElementById("auto-apply").click();

    expect(autoEditorOpen()).toBe(false);
    expect(requestSubmit).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("PbFilter chip positioning (Rails)", () => {
  let container;

  beforeAll(() => PbFilter.start());
  afterAll(() => PbFilter.stop());

  beforeEach(async () => {
    container = renderDateChip({ mode: "single" });
    await flush();
    autoPositionFixed.mockClear();
    mockStopPositioning.mockClear();
  });

  afterEach(async () => {
    container.remove();
    editor()?.remove();
    await flush();
  });

  test("starts when the chip opens, 8px below it", () => {
    chip().click();

    expect(autoPositionFixed).toHaveBeenCalledTimes(1);
    expect(autoPositionFixed).toHaveBeenCalledWith(chip(), editor(), { placement: "bottom-start", distance: 8 });
  });

  test("stops when the chip closes", () => {
    chip().click();
    chip().click();

    expect(mockStopPositioning).toHaveBeenCalledTimes(1);
  });

  test("stops when an open chip is removed", async () => {
    chip().click();
    container.remove();
    await flush();

    expect(mockStopPositioning).toHaveBeenCalledTimes(1);
  });
});
