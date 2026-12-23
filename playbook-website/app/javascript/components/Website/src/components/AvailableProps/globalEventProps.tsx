import React from 'react'
import { Body, Card, Table, Title } from 'playbook-ui'
import globalEventPropsValues from './globalEventPropsValues'
import { formatPropNameForPlatform } from '../../helpers/platform'

type GlobalEventPropsType = {
  // Shown when subcomponents opt in, since the kit itself may not accept these props.
  acceptedBy?: string[],
  darkMode: boolean,
  platform?: string
}

const GlobalEventProps = ({ acceptedBy, darkMode, platform = 'react' }: GlobalEventPropsType) => {
  const platformProps = globalEventPropsValues.filter(
    (prop) => !prop.platforms || prop.platforms.includes(platform)
  )

  return (
    <Card.Body
        dark={darkMode}
        padding="none"
    >
      {acceptedBy?.length > 0 && (
        <Body
            color="light"
            dark={darkMode}
            padding="sm"
            text={`Accepted by ${acceptedBy.join(', ')}.`}
        />
      )}
      <Table
          container={false}
          dark={darkMode}
          disableHover
          size="md"
      >
        <thead>
          <tr>
            <th>{'Props'}</th>
            <th>{'Type'}</th>
            <th>{'Values'}</th>
          </tr>
        </thead>
        <tbody>
          {platformProps.map((prop) => (
            <tr key={prop.prop}>
              <td>
                <Title
                    dark={darkMode}
                    size={4}
                    tag="h4"
                    text={formatPropNameForPlatform(prop.prop, platform)}
                />
              </td>
              <td>
                <Card
                    background={darkMode ? 'dark' : 'light'}
                    borderNone
                    borderRadius="sm"
                    display="inline_block"
                    padding="xxs"
                >
                  <Body
                      className="kearning"
                      dark={darkMode}
                  >
                    {prop.type}
                  </Body>
                </Card>
              </td>
              <td>
                {Array.isArray(prop.values) && prop.values.length > 0 && (
                  <Card
                      background={darkMode ? 'dark' : 'light'}
                      borderNone
                      borderRadius="sm"
                      display="inline_block"
                      flexDirection="row"
                      margin="xxs"
                      padding="xxs"
                  >
                    <Body
                        className="kearning"
                        dark={darkMode}
                    >
                      {prop.values.join(' | ')}
                    </Body>
                  </Card>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card.Body>
  )
}

export default GlobalEventProps
