/**
 * Rails Playground: JSX children → ERB translation and Rails propInjection.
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
  injectRailsChildProps,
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

test('keeps nested tags with the same name inside their parent', () => {
  const erb = formatChildrenForRailsEditor('<Card padding="sm"><Card>Inner</Card>After</Card>')

  assert.equal(
    erb,
    [
      '<%= pb_rails("card", props: { padding: "sm" }) do %>',
      '  <%= pb_rails("card") do %>',
      '    Inner',
      '  <% end %>',
      '  After',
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

test('injects props into every matching child call and keeps child values', () => {
  const children = [
    '<%= pb_rails("nav/item", props: { text: "Photos", link: "#" }) %>',
    '<%= pb_rails("nav/item") do %>',
    '  Music',
    '<% end %>',
    '<%= pb_rails("nav/item", props: { text: "Video", icon_left: "video" }) %>',
    '<%= pb_rails("nav/items_list") %>',
  ].join('\n')

  assert.equal(
    injectRailsChildProps(children, 'nav/item', ['icon_left: "city"', 'font_size: "small"']),
    [
      '<%= pb_rails("nav/item", props: { text: "Photos", link: "#", icon_left: "city", font_size: "small" }) %>',
      '<%= pb_rails("nav/item", props: { icon_left: "city", font_size: "small" }) do %>',
      '  Music',
      '<% end %>',
      '<%= pb_rails("nav/item", props: { text: "Video", icon_left: "video", font_size: "small" }) %>',
      '<%= pb_rails("nav/items_list") %>',
    ].join('\n')
  )
  assert.equal(injectRailsChildProps(children, 'nav/item', []), children)
})
