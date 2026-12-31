import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'

import Collapsible from '../../pb_collapsible/_collapsible'
import Caption from '../../pb_caption/_caption'
import Body from '../../pb_body/_body'
import FilterSidebarContext from './FilterSidebarContext'

type FilterSectionProps = {
  children?: React.ReactChild[] | React.ReactChild,
  collapsible?: boolean,
  collapsed?: boolean,
  headerText?: string,
}
const FilterSection = ({ children, collapsible = false, collapsed = true, headerText, }: FilterSectionProps): React.ReactElement => {
  const sidebar = useContext(FilterSidebarContext)
  const registerCollapsibleSection = sidebar?.registerCollapsibleSection
  const [isCollapsed, setIsCollapsed] = useState(collapsed)
  const collapsedRef = useRef(isCollapsed)
  collapsedRef.current = isCollapsed

  useEffect(() => {
    setIsCollapsed(collapsed)
  }, [collapsed])

  // Layout effect so the sidebar's Expand All/Collapse All button is there on first paint
  useLayoutEffect(() => {
    if (collapsible) return registerCollapsibleSection?.(collapsedRef)
  }, [collapsible, registerCollapsibleSection])

  const handleToggle = () => {
    const nextCollapsed = !isCollapsed
    collapsedRef.current = nextCollapsed
    setIsCollapsed(nextCollapsed)
    sidebar?.onSectionToggle(nextCollapsed)
    // Stops Collapsible toggling itself, since it follows the collapsed prop here
    return true
  }

  if (collapsible) {
    return (
      <Collapsible
          collapsed={isCollapsed}
          onClick={handleToggle}
          padding="none"
      >
        <Collapsible.Main
            paddingX="sm"
            paddingY="xs"
        >
            <Caption>{ headerText }</Caption>
        </Collapsible.Main>
        <Collapsible.Content
            className="filter_section_collapsible"
            paddingX="sm"
        >
          { children }
        </Collapsible.Content>
      </Collapsible>
    )
  }
  
  return (
    <Body
        paddingTop="xs"
        paddingX="sm"
    >
      <>
        {headerText && <Caption marginBottom="sm">{ headerText }</Caption>}
        { children }
      </>
    </Body>
  )
}

export default FilterSection
