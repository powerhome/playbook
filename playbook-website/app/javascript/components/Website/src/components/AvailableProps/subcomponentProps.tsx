import React from 'react'
import { Body, Card, Flex, Pill, SectionSeparator, Title } from 'playbook-ui'
import KitProps from './kitProps'
import {
  filterKitPropsForPropsTab,
  subcomponentAnchorId,
  SubcomponentEntry,
} from './propsTabHelpers'

type SubcomponentPropsType = {
  darkMode: boolean,
  globalEventPropsNames: string[],
  globalPropsNames: string[],
  kitName: string,
  subcomponents: Array<[string, SubcomponentEntry]>,
}

const usageText = (name: string, kitName: string, aliases: string[] = []) => {
  const usage = name.includes('.')
    ? `<${name}> inside <${kitName}>`
    : `import { ${name} } from 'playbook-ui', used inside <${kitName}>`
  return aliases.length ? `${usage}. Also exported as ${aliases.join(', ')}.` : usage
}

// Global props are filtered out of the table (as for the kit itself), so say which ones apply.
const acceptsText = (sub: SubcomponentEntry, hasOwnProps: boolean) => {
  const accepts = [
    sub.globalProps && 'global props',
    sub.globalEventProps && 'global event props',
  ].filter(Boolean).join(' and ')
  if (!hasOwnProps) return accepts ? `No props of its own. Accepts ${accepts}.` : 'No props of its own.'
  return accepts ? `Also accepts ${accepts}.` : ''
}

/**
 * One section per subcomponent under Kit Props: heading, usage, count and its own props table.
 */
const SubcomponentProps = ({
  darkMode,
  globalEventPropsNames,
  globalPropsNames,
  kitName,
  subcomponents,
}: SubcomponentPropsType) => (
  <>
    {subcomponents.map(([name, sub]) => {
      const props = filterKitPropsForPropsTab(
        sub.props ?? {},
        globalPropsNames,
        globalEventPropsNames,
        'react',
        Boolean(sub.globalEventProps)
      )
      const hasOwnProps = Object.keys(props).length > 0
      const accepts = acceptsText(sub, hasOwnProps)

      return (
        <div
            id={subcomponentAnchorId(name)}
            key={name}
        >
          <SectionSeparator dark={darkMode} />
          <Card.Body
              dark={darkMode}
              padding="sm"
          >
            <Flex
                columnGap="xs"
                vertical="center"
                wrap
            >
              <Title
                  dark={darkMode}
                  size={3}
                  tag="h3"
                  text={name}
              />
              <Pill
                  dark={darkMode}
                  text={sub.count === 'many' ? 'Repeats' : `One per ${kitName}`}
                  variant="neutral"
              />
            </Flex>
            <Body
                className="kearning"
                color="light"
                dark={darkMode}
                marginTop="xxs"
                text={usageText(name, kitName, sub.aliases)}
            />
            {accepts && (
              <Body
                  color="light"
                  dark={darkMode}
                  text={accepts}
              />
            )}
          </Card.Body>
          {hasOwnProps && (
            <KitProps
                darkMode={darkMode}
                kitPropsValues={props}
                platform="react"
            />
          )}
        </div>
      )
    })}
  </>
)

export default SubcomponentProps
