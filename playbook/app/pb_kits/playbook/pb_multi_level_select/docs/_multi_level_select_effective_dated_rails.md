This example shows one way to handle children whose parent changes over time (for example, a territory that moves to a different region on a set date) without any special kit props. All of the date logic lives in the app (normally your controller); the kit only renders the tree it is given.

- Build `tree_data` for the selected date range. Each child is a **membership** (territory + region + date window) with a composite `id` such as `southeast:atlanta`, so a territory that changes regions inside the range appears under **both** regions.
- The form submits the kit's selection as `mls_regions[]`. A **parent** id is submitted only when all of its children are checked and means "this region": use each child's own date window. A **child** id on its own means "this territory": include it for the whole date range, whichever region it was in.
- When the date range changes, carry the submitted ids over to the new tree and pass them back as `selected_ids`: keep ids that still exist, and re-point a standalone territory at its node in the new tree if it moved to a different region.

Pick "Dec 1, 2026 – Jan 30, 2027" and select Southeast Region: Atlanta is included only through Dec 31, 2026. Select just Atlanta instead and it is included for the whole range.

__NOTE__: Changing the date range submits the form, because the tree is rebuilt on the server.
