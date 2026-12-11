This example shows one way to handle children whose parent changes over time (for example, a territory that moves to a different region on a set date) without any special kit props. All of the date logic lives in the app; the kit only renders the tree it is given.

- Build `treeData` for the selected date range. Each child is a **membership** (territory + region + date window) with a composite `id` such as `southeast:atlanta`, so a territory that changes regions inside the range appears under **both** regions.
- Add any extra keys you need (here `territoryId`, `from`, `to`). The kit passes them through untouched, so `onSelect` returns them.
- In `onSelect`, a returned **parent** means "this region": expand it into its children and use each child's own date window. A returned **child** on its own means "this territory": include it for the whole date range, whichever region it was in.
- Control the selection with `selectedIds` and carry it over when the date range changes: keep ids that still exist, and re-point a standalone territory at its node in the new tree if it moved to a different region.

Pick "Dec 1, 2026 – Jan 30, 2027" and select Southeast Region: Atlanta is included only through Dec 31, 2026. Select just Atlanta instead and it is included for the whole range.

__NOTE__: Checking every territory in a region checks the region too, so it is treated as a region selection. Unchecking one territory under a checked region returns the remaining territories individually, so they are each treated as standalone territories.
