/**
 * Advanced Table values for copied ERB, cleaned like the Rails preview.
 * Keep in sync with advanced_table_columns, safe_sort_menu and safe_style_hash
 * in rails_renderer.rb. No imports, so node --test can load this file.
 */

type Values = Record<string, unknown>;

// Same as SAFE_CSS_VALUE and SAFE_URL_SCHEMES in Playground::PropFilter.
const SAFE_CSS_VALUE = /^[\w\s#%.,()+\-/]*$/;
const SAFE_URL_SCHEMES = ["http", "https", "mailto", "tel"];

const isValues = (value: unknown): value is Values =>
  typeof value === "object" && value !== null && !Array.isArray(value) && !("__playgroundCode" in value);

// The preview turns every link that leaves the page into "#". Copied ERB keeps
// real sort URLs (e.g. ?sort=year_asc) and replaces only unsafe ones.
const safeSortLink = (link: unknown): string => {
  if (typeof link !== "string") return "#";

  // Browsers ignore control characters and spaces when they read the scheme.
  // eslint-disable-next-line no-control-regex
  const compact = link.replace(/[\u0000-\u0020\u007f]/g, "");
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/i)?.[1];
  const unsafe = compact === "" || (scheme && !SAFE_URL_SCHEMES.includes(scheme.toLowerCase()));
  return unsafe ? "#" : link;
};

const safeStyle = (style: unknown): Values =>
  isValues(style)
    ? Object.fromEntries(
        Object.entries(style).filter(([, value]) => typeof value !== "string" || SAFE_CSS_VALUE.test(value))
      )
    : {};

const cleanColumn = (column: Values): Values =>
  Object.fromEntries(
    Object.entries(column).flatMap(([key, value]): [string, unknown][] => {
      switch (key) {
        // The kit calls custom_renderer as a lambda, which JSON can't hold.
        case "customRenderer":
        case "custom_renderer":
          return [];
        case "columnStyling":
        case "column_styling":
          return [[key, safeStyle(value)]];
        case "columns":
          return [[key, cleanColumns(value)]];
        case "sortMenu":
        case "sort_menu": {
          const items = Array.isArray(value) ? value.filter(isValues) : [];
          return items.length > 0 ? [[key, items.map((item) => ({ ...item, link: safeSortLink(item.link) }))]] : [];
        }
        default:
          return [[key, value]];
      }
    })
  );

function cleanColumns(columns: unknown): Values[] {
  return Array.isArray(columns) ? columns.filter(isValues).map(cleanColumn) : [];
}

/** Columns the preview renders: the edited ones, or the data preset's when none are usable. */
export const advancedTableColumns = (columns: unknown, presetColumns: unknown): Values[] => {
  const cleaned = cleanColumns(columns);
  return cleaned.length > 0 ? cleaned : cleanColumns(presetColumns);
};

export const advancedTableRowStyling = (rowStyling: unknown): Values[] =>
  Array.isArray(rowStyling) ? rowStyling.map(safeStyle) : [];

// Example action bar buttons, as in the kit's "Selectable Rows (With Actions)" doc.
// Keep ids, icons and labels in sync with advanced_table_actions in rails_renderer.rb.
const EXPORT_BUTTON_ID = "export-selected-rows-btn";
const DELETE_BUTTON_ID = "delete-selected-rows-btn";

/** The action bar shows by default once rows are selectable. */
export const hasAdvancedTableActions = (
  propValues: Record<string, { value: unknown; enabled: boolean } | undefined>
): boolean => {
  const { selectableRows, showActionsBar } = propValues;
  return Boolean(selectableRows?.enabled && selectableRows.value === true) &&
    !(showActionsBar?.enabled && showActionsBar.value === false);
};

/** ERB placed before the table: the buttons passed to `actions`. */
export const ADVANCED_TABLE_ACTIONS_ERB = `<% actions = [
  pb_rails("circle_icon_button", props: { icon: "file-csv", variant: "link", id: "${EXPORT_BUTTON_ID}", aria: { label: "Export selected rows" } }),
  pb_rails("circle_icon_button", props: { icon: "trash-alt", variant: "link", id: "${DELETE_BUTTON_ID}", aria: { label: "Delete selected rows" } })
] %>`;

/** ERB placed after the table. Does the same as handleAdvancedTableAction, which the preview uses. */
export const advancedTableActionsScript = (tableId: string): string => `<script>
  (function() {
    const table = document.getElementById("${tableId}");

    table.addEventListener("click", function(event) {
      const button = event.target.closest("#${EXPORT_BUTTON_ID}, #${DELETE_BUTTON_ID}");
      if (!button) return;

      // The kit keeps the selected row ids here as a JSON array.
      const rowIds = JSON.parse(table.dataset.selectedRows || "[]");
      const action = button.id === "${EXPORT_BUTTON_ID}" ? "exported" : "deleted";

      // Replace these alerts with your own export and delete code.
      alert(rowIds.length ? "Row ids " + rowIds.join(", ") + " will be " + action + "!" : "No Selection Made");
    });
  })();
</script>`;

/** Click handler for the preview, which never runs inline scripts. */
export const handleAdvancedTableAction = (event: MouseEvent): void => {
  const table = event.currentTarget as HTMLElement;
  const button = (event.target as Element).closest(`#${EXPORT_BUTTON_ID}, #${DELETE_BUTTON_ID}`);
  if (!button) return;

  const rowIds: string[] = JSON.parse(table.dataset.selectedRows || "[]");
  const action = button.id === EXPORT_BUTTON_ID ? "exported" : "deleted";
  window.alert(rowIds.length ? `Row ids ${rowIds.join(", ")} will be ${action}!` : "No Selection Made");
};
