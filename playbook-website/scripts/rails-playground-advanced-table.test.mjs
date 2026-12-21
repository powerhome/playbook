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
const { advancedTableColumns, advancedTableRowStyling } = await import(path.resolve(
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
