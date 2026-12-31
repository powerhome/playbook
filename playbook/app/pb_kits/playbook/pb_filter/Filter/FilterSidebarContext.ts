import { createContext, MutableRefObject } from 'react'

export type SectionCollapsedRef = MutableRefObject<boolean>

type FilterSidebarContextValue = {
  // Collapsible sections register on mount and call the returned function on unmount.
  registerCollapsibleSection: (section: SectionCollapsedRef) => () => void,
  // Called when a user opens or closes one section from its own header.
  onSectionToggle: (collapsed: boolean) => void,
}

// Null outside of the sidebar variant.
const FilterSidebarContext = createContext<FilterSidebarContextValue | null>(null)

export default FilterSidebarContext
