import React, { useCallback, useState } from 'react'

import { FilterDescription } from './CurrentFilters'
import FilterBackground, { FilterBackgroundProps } from './FilterBackground'
import FilterSidebarContext, { SectionCollapsedRef } from './FilterSidebarContext'
import ResultsCount from './ResultsCount'

import Flex from '../../pb_flex/_flex'
import SectionSeparator from '../../pb_section_separator/_section_separator'
import Card from '../../pb_card/_card'
import Caption from '../../pb_caption/_caption'

export type FilterSidebarProps = {
  children?: React.ReactChild[] | React.ReactChild,
  filters?: FilterDescription,
  results?: number,
} & FilterBackgroundProps

const FilterSidebar = ({
  onCollapse,
  onSortChange,
  sortOptions,
  sortValue,
  filters,
  results,
  children,
  dark,
  isCollapsed,
  maxHeight,
  minWidth,
  placement,
  popoverProps,
  ...bgProps
}: FilterSidebarProps): React.ReactElement => {
  const [collapsibleSections, setCollapsibleSections] = useState<SectionCollapsedRef[]>([])

  const registerCollapsibleSection = useCallback((section: SectionCollapsedRef) => {
    setCollapsibleSections((sections) => [...sections, section])
    return () => setCollapsibleSections((sections) => sections.filter((item) => item !== section))
  }, [])

  // Once every section has been opened (or closed) one by one, flip isCollapsed to match
  const onSectionToggle = (collapsed: boolean) => {
    const allMatch = collapsibleSections.every((section) => section.current === collapsed)
    if (allMatch && isCollapsed === !collapsed) onCollapse?.()
  }

  return (
    <FilterBackground
        dark={dark}
        {...bgProps}
    >
      <Card.Body
          paddingX="sm"
          paddingY="xs"
      >
        <Flex
            align="center"
            justify="between"
            orientation="row"
        >
          <ResultsCount
              dark={dark}
              results={results}
              title
          />
          {collapsibleSections.length > 0 && (
            <div onClick={onCollapse}>
              <Caption
                  color="link"
                  cursor="pointer"
                  size="xs"
                  text={isCollapsed ? "Expand All" : "Collapse All"}
              />
            </div>
          )}
        </Flex>
      </Card.Body>
      <SectionSeparator dark={dark} />
      <FilterSidebarContext.Provider value={{ registerCollapsibleSection, onSectionToggle }}>
        { children }
      </FilterSidebarContext.Provider>
    </FilterBackground>
  )
}

export default FilterSidebar
