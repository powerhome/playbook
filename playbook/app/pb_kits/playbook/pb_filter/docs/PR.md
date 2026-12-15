**What does this PR do?**

[PLAY-3514](https://runway.powerhrg.com/backlog_items/PLAY-3514)

Fixes two bugs in the Rails Filter kit's interactive applied filter chips (`interactive_filters`), the chips shown next to the filter that let you change a value without opening the filter popover. Both bugs happen when a quickpick Dropdown is linked to Start/End Date Pickers. Found while adopting interactive filters for the Siding Summary Report (powerhome/nitro-web#66750).

- **Date changes got lost.** The Date Pickers inside the filter popover don't load until the popover opens. Any date picked from a chip before then was overwritten by the picker's `default_date`. With `auto_submit: true`, the form submitted empty dates instead.
- **Chips got out of sync.** Changing one chip, or a field inside the popover, didn't update the other chips unless `auto_submit: true` was set.

No props were added or changed.

### Bug 1: Date range changes from a chip were lost if the popover hadn't been opened
`pb_dropdown`, `pb_date_picker`

Here's what happened when someone changed the Date Range interactive applied filter chip without opening the filter popover:

1. The chip selects the matching option in the quickpick Dropdown inside the popover.
2. The quickpick tries to copy that option's dates into the Start/End Date Pickers.
3. The Date Pickers are plain inputs until the popover opens. Only then does the calendar attach. The quickpick could only set dates through the calendar, so the copy did nothing.
4. With `auto_submit`, the form submitted empty dates. With **Apply**, the calendars attached when the popover opened and replaced the dates with `default_date`.

The chip worked. The dates were lost between the quickpick and the Date Pickers, so the fix is in those two kits:

- If the calendar hasn't attached yet, the quickpick now sets the Date Picker input's value directly. The form submits the new dates even if the popover is never opened, and the Start/End chips update to match.
- The quickpick also saves the dates as pending. When the calendar attaches, it uses them instead of `default_date`, even if `default_date` is outside `min_date`/`max_date`.
- Dates picked from the Start/End Date chips are kept the same way.
- The quickpick's five copies of this sync code in `pb_dropdown/index.js` are now one helper, `syncQuickPickDateTarget`. It replaces the 100ms/300ms retry timers that tried to work around this.

### Bug 2: Keep the interactive applied filter chips in sync
`pb_filter`

- Each chip now follows its `target_input`. It updates when the value changes from a linked quickpick, from another chip, or from the form in the popover.
- Picking a date from a Start/End Date chip clears the linked quickpick, as it already did inside the popover.
- If the quickpick is cleared but Start or End dates are still set, the Date Range chip shows **Custom**. With no dates it shows "—". **Custom** is new copy, so design may want to weigh in.
- Chips also update after the form is reset (for example, the **Clear** button).

### Docs example
`pb_filter/docs/_filter_interactive.html.erb`

- The example now reads back the values it submits. Before, every chip reset after `auto_submit`.
- Date Range is now a quickpick linked to new Start and End Date fields, with a chip for each. The kit's docs explain how to link them.

**Screenshots:**

<img width="1954" height="642" alt="Screenshot 2026-12-15 at 10 39 14 AM" src="https://github.com/user-attachments/assets/8ec827e4-8185-4508-9167-89e94dbc2850" />

**How to test?**

On the Filter kit's Rails docs, open the **Interactive Filters** example:

1. On first load, **Date range** shows This Week, and the Start and End chips show this week's dates.
2. Without opening the filter popover, change the **Date range** chip to Last Month. The page submits, and all three date chips show last month.
3. Pick a date from the **Start date** chip. The Date range chip changes to **Custom**.
4. Change Territory, Status, or Report month. Each value stays after submit, and the other chips keep theirs.
5. Open the popover. Each field matches its chip.

To test without `auto_submit` (the ticket's repro), use the same setup with `auto_submit` removed:

1. Without opening the popover, pick **Yesterday** from the Date range chip. The Start/End chips update to yesterday.
2. Open the popover. The Date Pickers show yesterday, not `default_date`. **Apply** submits yesterday.
3. Click **Clear**. The chips match the reset form.

**Tests:** New Jest tests in `quickpickDateSync.test.ts`, `date_picker_helper.test.ts`, and `filter_index.test.js`. They cover pickers that haven't loaded, out-of-range defaults, chip sync, Custom/"—", and form reset. The `pb_filter`, `pb_dropdown`, and `pb_date_picker` suites pass (420 tests).

#### Checklist:
- [ ] **DEPLOY** I have added the `milano` label to show I'm ready for a review.
- [x] **TESTS** I have added test coverage to my code.
- [ ] **PLAYGROUND** I have added and tested Playground metadata and overrides for all kits and props updated in my code. (No props changed.)
- [ ] **RC** I have added an `inactive RC` label if not an active RC.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
