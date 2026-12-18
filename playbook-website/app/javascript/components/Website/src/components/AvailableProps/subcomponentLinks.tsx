import React from 'react'
import { Body, Card, Flex, Link, SectionSeparator } from 'playbook-ui'
import { subcomponentAnchorId, SubcomponentEntry } from './propsTabHelpers'

type SubcomponentLinksType = {
  darkMode: boolean,
  subcomponents: Array<[string, SubcomponentEntry]>,
}

// Anchor links only help once the list gets long.
const ANCHOR_LINKS_MIN = 4

/** Links to each subcomponent section, shown above the kit's props when the list is long. */
const SubcomponentLinks = ({ darkMode, subcomponents }: SubcomponentLinksType) => (
  subcomponents.length < ANCHOR_LINKS_MIN ? null : (
    <>
      <Card.Body
          dark={darkMode}
          padding="sm"
      >
        <Flex
            columnGap="sm"
            rowGap="xxs"
            vertical="center"
            wrap
        >
          <Body
              color="light"
              dark={darkMode}
              text="Subcomponents:"
          />
          {subcomponents.map(([name]) => (
            <Link
                dark={darkMode}
                href={`#${subcomponentAnchorId(name)}`}
                key={name}
                text={name}
            />
          ))}
        </Flex>
      </Card.Body>
      <SectionSeparator dark={darkMode} />
    </>
  )
)

export default SubcomponentLinks
