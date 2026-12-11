import React, { useMemo, useState } from "react";
import MultiLevelSelect from "../_multi_level_select";
import { Caption, Select, Table } from "playbook-ui";

// ---------------------------------------------------------------------------
// Mock data — in a real app these come from the server.
// Territories belong to a region for a window of time (an effective-dated
// assignment table), rather than having a single fixed region_id.
// ---------------------------------------------------------------------------
const regions = [
  { id: "southeast", label: "Southeast Region" },
  { id: "midAtlantic", label: "Mid-Atlantic Region" },
  { id: "northeast", label: "Northeast Region" },
];

const territories = {
  atlanta: "Atlanta",
  charlotte: "Charlotte",
  tampa: "Tampa",
  richmond: "Richmond",
  baltimore: "Baltimore",
  boston: "Boston",
};

// `to: null` means "still assigned"
const assignments = [
  { territoryId: "atlanta", regionId: "southeast", from: "2020-01-01", to: "2026-12-31" },
  { territoryId: "atlanta", regionId: "midAtlantic", from: "2027-01-01", to: null },
  { territoryId: "charlotte", regionId: "southeast", from: "2020-01-01", to: null },
  { territoryId: "tampa", regionId: "southeast", from: "2020-01-01", to: null },
  { territoryId: "richmond", regionId: "midAtlantic", from: "2020-01-01", to: null },
  { territoryId: "baltimore", regionId: "midAtlantic", from: "2020-01-01", to: null },
  { territoryId: "boston", regionId: "northeast", from: "2020-01-01", to: null },
];

const dateRanges = [
  { value: "dec2026", text: "Dec 1, 2026 – Dec 31, 2026", from: "2026-12-01", to: "2026-12-31" },
  { value: "span", text: "Dec 1, 2026 – Jan 30, 2027", from: "2026-12-01", to: "2027-01-30" },
  { value: "jan2027", text: "Jan 1, 2027 – Jan 30, 2027", from: "2027-01-01", to: "2027-01-30" },
];

// ISO date strings compare correctly as strings
const maxDate = (a, b) => (a > b ? a : b);
const minDate = (a, b) => (!a ? b : !b ? a : a < b ? a : b);

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

// Build the tree for the selected date range. Each child is a *membership*
// (territory + region + window), not a bare territory, so its id is composite.
// A territory that changes regions inside the range shows up under both.
const buildTreeData = (range) =>
  regions
    .map((region) => {
      const children = assignments
        .filter(
          (a) =>
            a.regionId === region.id &&
            a.from <= range.to &&
            (!a.to || a.to >= range.from)
        )
        .map((a) => {
          const from = maxDate(a.from, range.from);
          const to = minDate(a.to, range.to);
          const partial = from !== range.from || to !== range.to;
          const name = territories[a.territoryId];
          return {
            id: `${region.id}:${a.territoryId}`,
            value: `${region.id}:${a.territoryId}`,
            label: partial ? `${name} (${formatDate(from)} – ${formatDate(to)})` : name,
            // Extra keys pass straight through the kit to onSelect
            territoryId: a.territoryId,
            from,
            to,
          };
        });

      return {
        id: region.id,
        value: region.id,
        label: region.label,
        expanded: true,
        children,
      };
    })
    .filter((region) => region.children.length > 0);

// Carry the selection over to the tree for a new date range:
//   - ids that still exist are kept (a region stays selected and picks up
//     whichever territories belong to it in the new range)
//   - a territory whose node moved (e.g. Atlanta now sits under a different
//     region) is re-pointed at that territory's node in the new tree
//   - a region that doesn't exist in the new range is dropped
const remapSelectedIds = (selectedIds, tree) => {
  const nodeIds = tree.flatMap((region) => [region.id, ...region.children.map((child) => child.id)])
  const selectedRegionIds = selectedIds.filter((id) => tree.some((region) => region.id === id))
  const remapped = selectedIds.flatMap((id) => {
    if (nodeIds.includes(id)) return [id]
    const territoryId = id.split(":")[1]
    if (!territoryId) return []
    const node = tree
      .filter((region) => !selectedRegionIds.includes(region.id))
      .flatMap((region) => region.children)
      .find((child) => child.territoryId === territoryId)
    return node ? [node.id] : []
  })
  return [...new Set(remapped)]
}

// Turn the selected ids into the territory + date windows the query should use:
//   - Region selected -> each territory, only while it belonged to that region
//   - Territory selected on its own -> that territory for the WHOLE date range
// (The kit returns a parent only when all of its children are checked.)
const resolveFilters = (selectedIds, tree, range) => {
  const filters = tree.flatMap((region) =>
    selectedIds.includes(region.id)
      ? region.children.map(({ territoryId, from, to }) => ({ territoryId, from, to, reason: region.label }))
      : region.children
        .filter((child) => selectedIds.includes(child.id))
        .map(({ territoryId }) => ({ territoryId, from: range.from, to: range.to, reason: "Territory selected" }))
  )
  // A standalone territory selection wins over any region window for it
  const allDates = filters.filter((f) => f.reason === "Territory selected").map((f) => f.territoryId)
  const kept = filters.filter((f) => !allDates.includes(f.territoryId) || f.reason === "Territory selected")
  return kept.filter((f, i) => kept.findIndex((o) => o.territoryId === f.territoryId && o.from === f.from) === i)
}

const MultiLevelSelectEffectiveDated = (props) => {
  const [rangeValue, setRangeValue] = useState("span");
  const [selectedIds, setSelectedIds] = useState([]);

  const range = dateRanges.find((r) => r.value === rangeValue);
  const treeData = useMemo(() => buildTreeData(range), [range]);
  const filters = resolveFilters(selectedIds, treeData, range);

  const handleRangeChange = (event) => {
    const nextRange = dateRanges.find((r) => r.value === event.target.value);
    setRangeValue(nextRange.value);
    setSelectedIds((ids) => remapSelectedIds(ids, buildTreeData(nextRange)));
  };

  return (
    <div>
      <Select
          label="Date Range"
          marginBottom="sm"
          onChange={handleRangeChange}
          options={dateRanges}
          value={rangeValue}
          {...props}
      />
      <MultiLevelSelect
          id="multi-level-select-effective-dated"
          label="Regions & Territories"
          name="effective_dated_regions"
          onSelect={(selectedItems) => setSelectedIds(selectedItems.map((item) => item.id))}
          selectedIds={selectedIds}
          treeData={treeData}
          {...props}
      />
      <Caption
          marginY="sm"
          text="Filters sent to the query"
      />
      <Table size="sm"
          {...props}
      >
        <thead>
          <tr>
            <th>{"Territory"}</th>
            <th>{"Include from"}</th>
            <th>{"Include to"}</th>
            <th>{"Why"}</th>
          </tr>
        </thead>
        <tbody>
          {filters.length === 0 ? (
            <tr>
              <td colSpan={4}>{"Nothing selected"}</td>
            </tr>
          ) : (
            filters.map((f) => (
              <tr key={`${f.territoryId}-${f.from}`}>
                <td>{territories[f.territoryId]}</td>
                <td>{formatDate(f.from)}</td>
                <td>{formatDate(f.to)}</td>
                <td>{f.reason}</td>
              </tr>
            ))
          )}
        </tbody>
      </Table>
    </div>
  );
};

export default MultiLevelSelectEffectiveDated;
