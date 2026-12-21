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
