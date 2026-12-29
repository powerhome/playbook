import React, { useRef, useState } from 'react'

import AdvancedTable from '../../pb_advanced_table/_advanced_table'
import Body from '../../pb_body/_body'
import Card from '../../pb_card/_card'
import Checkbox from '../../pb_checkbox/_checkbox'
import { DraggableProvider } from '../../pb_draggable/context'
import Overlay from '../../pb_overlay/_overlay'
import Title from '../../pb_title/_title'
import Table from '../_table'

// PLAY-3542 sandbox with Temporary doc examples for development + testing.
const rows = [
  { id: '1', supplier: 'North East Building Products', segment: 'SRV.TYPE', active: 'Yes' },
  { id: '2', supplier: 'North East Building Products', segment: 'SRV.BILL', active: 'Yes' },
  { id: '3', supplier: 'Pella Inc.', segment: 'SRV.REASON', active: 'No' },
  { id: '4', supplier: 'Pella Inc.', segment: 'Service Order Type', active: 'Yes' },
]

const columnDefinitions = [
  { accessor: 'supplier', label: 'Supplier', id: 'supplier' },
  { accessor: 'segment', label: 'Segment', id: 'segment' },
  { accessor: 'active', label: 'Active?', id: 'active' },
]

// The offsets every table had before the fix
const oldBehaviorCss = `
@media (hover: hover) {
  #table-sm-sandbox .pb_table tbody tr td:first-child::after { left: -1px !important; }
  #table-sm-sandbox .pb_table tbody tr td:last-child::after { right: -1px !important; }
}`

const tableHead = (
  <Table.Head>
    <Table.Row>
      <Table.Header>{'Supplier'}</Table.Header>
      <Table.Header>{'Segment'}</Table.Header>
      <Table.Header>{'Active?'}</Table.Header>
    </Table.Row>
  </Table.Head>
)

const tableCells = (row) => (
  <>
    <Table.Cell>{row.supplier}</Table.Cell>
    <Table.Cell>{row.segment}</Table.Cell>
    <Table.Cell>{row.active}</Table.Cell>
  </>
)

const tableBody = (
  <Table.Body>
    {rows.map((row) => (
      <Table.Row key={row.id}>{tableCells(row)}</Table.Row>
    ))}
  </Table.Body>
)

// The kit may bring its own scroller, so report the one that overflows the most
const measureOverflow = (example) => {
  const [widest] = [...example.querySelectorAll('*')]
    .filter((element) => ['auto', 'scroll'].includes(getComputedStyle(element).overflowX))
    .sort((a, b) => (b.scrollWidth - b.clientWidth) - (a.scrollWidth - a.clientWidth))
  const { clientWidth, scrollWidth } = widest
  const result = scrollWidth > clientWidth ? '❌ scrollable sideways' : '✅ fits'
  return `content ${scrollWidth}px / visible ${clientWidth}px ${result}`
}

const Example = ({ children, inCard = false, title, ...props }) => {
  const exampleRef = useRef(null)
  const [size, setSize] = useState('Hover a row')
  const scroller = <div style={{ overflowX: 'scroll', width: '100%' }}>{children}</div>

  return (
    <div
        data-example={title}
        onTransitionEnd={() => setSize(measureOverflow(exampleRef.current))}
        ref={exampleRef}
    >
      <Title
          marginTop="lg"
          size={4}
          text={title}
          {...props}
      />
      <Body
          marginBottom="sm"
          text={size}
          {...props}
      />
      {inCard ? (
        <Card
            padding="none"
            {...props}
        >
          {scroller}
        </Card>
      ) : scroller}
    </div>
  )
}

const TableSm = (props) => {
  const [oldBehavior, setOldBehavior] = useState(false)
  const [draggableRows, setDraggableRows] = useState(rows)

  return (
    <div id="table-sm-sandbox">
      {oldBehavior && <style>{oldBehaviorCss}</style>}
      <Body
          marginBottom="sm"
          text="Hover a row, then scroll sideways over the table (trackpad or shift+wheel). It should not move."
          {...props}
      />

      <Example
          inCard
          title="Table, no card"
          {...props}
      >
        <Table
            container={false}
            size="sm"
            {...props}
        >
          {tableHead}
          {tableBody}
        </Table>
      </Example>
      <Checkbox
          checked={oldBehavior}
          onChange={(event) => setOldBehavior(event.target.checked)}
          text="Bring back the old behavior for Table no card example (left: -1px / right: -1px on the edge cells' ::after)"
          {...props}
      />

      <Example
          title="Table, responsive scroll with plain <td> cells (1600px and below)"
          {...props}
      >
        <Table
            responsive="scroll"
            size="sm"
            {...props}
        >
          <thead>
            <tr>
              <th>{'Supplier'}</th>
              <th>{'Segment'}</th>
              <th>{'Active?'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.supplier}</td>
                <td>{row.segment}</td>
                <td>{row.active}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Example>

      <Example
          title="Table, filter variant in a scrolling card"
          {...props}
      >
        <Table
            cardProps={{ overflowX: 'scroll', padding: 'none' }}
            size="sm"
            variant="withFilter"
            {...props}
        >
          {tableHead}
          {tableBody}
        </Table>
      </Example>

      <Example
          inCard
          title="Advanced Table, no card"
          {...props}
      >
        <AdvancedTable
            columnDefinitions={columnDefinitions}
            enableToggleExpansion="none"
            tableData={rows}
            tableProps={{ container: false }}
            {...props}
        />
      </Example>

      <Example
          title="Advanced Table, default (below 1200px)"
          {...props}
      >
        <AdvancedTable
            columnDefinitions={columnDefinitions}
            enableToggleExpansion="none"
            tableData={rows}
            {...props}
        />
      </Example>

      <Example
          title="Advanced Table, sticky left column"
          {...props}
      >
        <AdvancedTable
            columnDefinitions={columnDefinitions}
            enableToggleExpansion="none"
            responsive="none"
            stickyLeftColumn={['supplier']}
            tableData={rows}
            {...props}
        />
      </Example>

      <Example
          inCard
          title="Draggable with Table"
          {...props}
      >
        <DraggableProvider
            initialItems={rows}
            onReorder={setDraggableRows}
        >
          <Table
              container={false}
              responsive="none"
              size="sm"
              {...props}
          >
            {tableHead}
            <Table.Body draggableContainer>
              {draggableRows.map((row) => (
                <Table.Row
                    dragId={row.id}
                    draggableItem
                    key={row.id}
                >
                  {tableCells(row)}
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </DraggableProvider>
      </Example>

      <Example
          inCard
          title="Overlay with Table"
          {...props}
      >
        <Overlay>
          <Table
              container={false}
              size="sm"
              {...props}
          >
            {tableHead}
            {tableBody}
          </Table>
        </Overlay>
      </Example>
    </div>
  )
}

export default TableSm
