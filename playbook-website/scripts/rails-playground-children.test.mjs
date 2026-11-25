/**
 * Rails Playground: JSX children → ERB translation.
 *
 * Run: node --experimental-strip-types --test scripts/rails-playground-children.test.mjs
 */

import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'url'
import { test } from 'node:test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MODULE_PATH = path.resolve(
  __dirname,
  '../app/javascript/components/Website/src/pages/KitShow/Tabs/Playground/jsxChildrenToRails.ts'
)

const {
  formatChildrenForRailsEditor,
  railsChildrenToBlockLines,
  rubyString,
} = await import(MODULE_PATH)

test('translates dotted subcomponents with nested indentation', () => {
  const erb = formatChildrenForRailsEditor(
    '<Table.Head>\n  <Table.Row>\n    <Table.Header text="Name" textAlign="right" />\n  </Table.Row>\n</Table.Head>'
  )

  assert.equal(
    erb,
    [
      '<%= pb_rails("table/table_head") do %>',
      '  <%= pb_rails("table/table_row") do %>',
      '    <%= pb_rails("table/table_header", props: { text: "Name", text_align: "right" }) %>',
      '  <% end %>',
      '<% end %>',
    ].join('\n')
  )
})

test('renames React-only props and converts dates for Rails kits', () => {
  assert.equal(
    formatChildrenForRailsEditor('<BreadCrumbItem component="span" href="/users">Users</BreadCrumbItem>'),
    '<%= pb_rails("bread_crumbs/bread_crumb_item", props: { link: "/users" }) do %>\n  Users\n<% end %>'
  )
  assert.equal(
    formatChildrenForRailsEditor('<Timeline.Item active date={new Date("2026-04-09T15:30:00.000Z")} />'),
    '<%= pb_rails("timeline/item", props: { date: Date.parse("2026-04-09"), active: true }) %>'
  )
})

test('escapes Ruby interpolation in string literals', () => {
  assert.equal(rubyString('Total #{price} for #@user'), '"Total \\#{price} for \\#@user"')
  assert.equal(
    formatChildrenForRailsEditor('<Caption text="#{x}" />'),
    '<%= pb_rails("caption", props: { text: "\\#{x}" }) %>'
  )
})

test('re-indents ERB children without flattening nested blocks', () => {
  const lines = railsChildrenToBlockLines(
    '    <%= pb_rails("layout/body") do %>\n      <%= pb_rails("card") do %>\n        Hi\n      <% end %>\n    <% end %>'
  )

  assert.deepEqual(lines, [
    '  <%= pb_rails("layout/body") do %>',
    '    <%= pb_rails("card") do %>',
    '      Hi',
    '    <% end %>',
    '  <% end %>',
  ])
})
