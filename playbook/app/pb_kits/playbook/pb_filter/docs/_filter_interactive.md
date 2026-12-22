Click an applied filter chip to edit it inline. `interactive_filters` supports:

- `type: 'select'` / `'dropdown'`: pick from a list of options.
- `type: 'date-picker'`: inline calendar. Supports `format`, `min_date`, `max_date`, `mode`, and `selection_type` (`'month'` or `'week'`), matching the Date Picker kit. Month values use the `F Y` format, e.g. `May 2026`.

Each entry needs a `target_input` that points to the form control it updates. For `select` and `date-picker`, use the input's `id`. For `dropdown`, use the Dropdown kit's `id`.

For date ranges, use `type: 'dropdown'` with `variant: 'quickpick'`. The Filter kit generates the same quickpick options as Dropdown, so no `options` are needed. Values are quickpick ids, such as `quickpick-this-week`.

To pair a quickpick with Start and End Date Pickers, link them as in the Dropdown kit: `controls_start_id` / `controls_end_id` on the quickpick Dropdown, and `sync_start_with` / `sync_end_with` on the Date Pickers. Give each its own chip. Picking a quickpick updates the Start and End date chips. Picking a date from a Start or End date chip clears the quickpick, and its chip shows **Custom**. When the quickpick is blank but Start or End dates are set, show `Custom` as its filter value.

Picking a chip value updates the linked control inside the filter popover and submits its form. Date chips with `mode: 'range'` update the form only once the end date is picked, then submit. Chips with `mode: 'multiple'` submit when the chip closes. Pass the submitted values back into `filters` so chips re-render with the latest labels.

Because the form renders the submitted values, a `type: "reset"` button would restore those, not the original defaults. This example's **Clear** links to the page without the filter params instead.

To stage chip edits until **Apply** is clicked instead, set `auto_submit: false` on that chip's entry.
