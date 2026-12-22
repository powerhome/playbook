/**
 * Rails Playground: Advanced Table values in copied ERB match the preview.
 *
 * Run: node --experimental-strip-types --test scripts/rails-playground-advanced-table.test.mjs
 */

import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'url'
import { test } from 'node:test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const { advancedTableActionsScript, advancedTableColumns, advancedTableRowStyling, hasAdvancedTableActions } = await import(path.resolve(
  __dirname,
  '../app/javascript/components/Website/src/pages/KitShow/Tabs/Playground/railsAdvancedTable.ts'
))

const presetColumns = [{ accessor: 'year', label: 'Year' }]
const sortLink = (link) =>
  advancedTableColumns([{ sort_menu: [{ item: 'Year', link }] }], presetColumns)[0].sort_menu[0].link

test('drops custom renderers, also in grouped columns', () => {
  assert.deepEqual(
    advancedTableColumns([
      { label: 'A', customRenderer: 'x' },
      { label: 'Group', columns: [{ label: 'B', custom_renderer: 'x' }] },
    ], presetColumns),
    [{ label: 'A' }, { label: 'Group', columns: [{ label: 'B' }] }]
  )
})

test('replaces unsafe sort links and keeps real ones', () => {
  ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', '', undefined]
    .forEach((link) => assert.equal(sortLink(link), '#'));
  ['#sorted', '?sort=year_asc', '/reports?at=10:30', 'https://example.com/reports']
    .forEach((link) => assert.equal(sortLink(link), link))
})

test('leaves out an empty sort menu', () => {
  assert.deepEqual(advancedTableColumns([{ label: 'A', sort_menu: [] }], presetColumns), [{ label: 'A' }])
})

test('drops unsafe CSS values from column and row styling', () => {
  assert.deepEqual(
    advancedTableColumns([{ label: 'A', columnStyling: { width: 124, fontColor: 'red; position: fixed' } }], presetColumns),
    [{ label: 'A', columnStyling: { width: 124 } }]
  )
  assert.deepEqual(
    advancedTableRowStyling([{ rowId: '1', backgroundColor: 'blue; inset: 0' }]),
    [{ rowId: '1' }]
  )
})

test('falls back to the data preset columns when none are usable', () => {
  [[], '', 'not json', undefined, null, ['x', null]]
    .forEach((columns) => assert.deepEqual(advancedTableColumns(columns, presetColumns), presetColumns))
})

test('adds actions only while the action bar shows', () => {
  const on = { value: true, enabled: true }
  const off = { value: false, enabled: true }

  assert.equal(hasAdvancedTableActions({}), false)
  assert.equal(hasAdvancedTableActions({ showActionsBar: on }), false)
  assert.equal(hasAdvancedTableActions({ selectableRows: on }), true)
  assert.equal(hasAdvancedTableActions({ selectableRows: on, showActionsBar: on }), true)
  assert.equal(hasAdvancedTableActions({ selectableRows: on, showActionsBar: off }), false)
  assert.equal(hasAdvancedTableActions({ selectableRows: off, showActionsBar: on }), false)
})

test('the copied script alerts the selected row ids for each button', () => {
  const alerts = []
  let click
  const table = { dataset: {}, addEventListener: (_name, handler) => { click = handler } }
  const press = (id) => click({ target: { closest: () => (id ? { id } : null) } })
  const script = advancedTableActionsScript('my_table').replace(/<\/?script>/g, '')
  new Function('document', 'alert', script)({ getElementById: (id) => id === 'my_table' && table }, (text) => alerts.push(text))

  press('export-selected-rows-btn')
  table.dataset.selectedRows = '["row-1","row-2"]'
  press('export-selected-rows-btn')
  press('delete-selected-rows-btn')
  press(null)

  assert.deepEqual(alerts, [
    'No Selection Made',
    'Row ids row-1, row-2 will be exported!',
    'Row ids row-1, row-2 will be deleted!',
  ])
})
