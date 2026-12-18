/**
 * Tab visibility + generated global event props metadata.
 *
 * Run: node --experimental-strip-types --test scripts/props-tab-global-event-props.test.mjs
 */

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'url'
import { test } from 'node:test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const KITS_DIR = path.join(ROOT, 'playbook/app/pb_kits/playbook')
const SCHEMA_PATH = path.join(KITS_DIR, 'utilities/global-event-props.schema.json')
const VALUES_PATH = path.join(
  ROOT,
  'playbook-website/app/javascript/components/Website/src/components/AvailableProps/globalEventPropsValues.ts'
)
const HELPERS_PATH = path.join(
  ROOT,
  'playbook-website/app/javascript/components/Website/src/components/AvailableProps/propsTabHelpers.ts'
)

const {
  filterKitPropsForPropsTab,
  globalEventPropsComponents,
  shouldShowGlobalEventPropsTab,
  subcomponentAnchorId,
  subcomponentsForPropsTab,
} = await import(HELPERS_PATH)

function readKitSchema(kitName) {
  return JSON.parse(
    fs.readFileSync(path.join(KITS_DIR, `pb_${kitName}`, 'kit.schema.json'), 'utf8')
  )
}

test('supported kits set globalEventProps: true in kit.schema.json', () => {
  for (const kit of [
    'background',
    'body',
    'caption',
    'card',
    'container',
    'currency',
    'dashboard_value',
    'detail',
    'flex',
    'highlight',
    'icon_stat_value',
    'icon_value',
    'label_value',
    'legend',
    'message',
    'multiple_users',
    'multiple_users_stacked',

    'stat_value',
    'title',
    'title_count',
    'title_detail',
  ]) {
    assert.equal(
      readKitSchema(kit).globalEventProps,
      true,
      `${kit} should opt into global event props`
    )
  }
})

test('unsupported kits omit globalEventProps', () => {
  for (const kit of ['badge', 'button', 'star_rating']) {
    assert.equal(
      readKitSchema(kit).globalEventProps,
      undefined,
      `${kit} should not opt into global event props`
    )
  }
})

test('shouldShowGlobalEventPropsTab is react-only and opt-in', () => {
  assert.equal(shouldShowGlobalEventPropsTab({ globalEventProps: true }, 'react'), true)
  assert.equal(shouldShowGlobalEventPropsTab({ globalEventProps: true }, 'rails'), false)
  assert.equal(shouldShowGlobalEventPropsTab({}, 'react'), false)
  assert.equal(shouldShowGlobalEventPropsTab(null, 'react'), false)
  assert.equal(shouldShowGlobalEventPropsTab(readKitSchema('body'), 'react'), true)
  assert.equal(shouldShowGlobalEventPropsTab(readKitSchema('badge'), 'react'), false)
})

test('the tab also shows when only a subcomponent opts in (List, Timeline, Progress Step)', () => {
  const listItemOnly = { name: 'List', subcomponents: { ListItem: { globalEventProps: true } } }
  assert.equal(shouldShowGlobalEventPropsTab(listItemOnly, 'react'), true)
  assert.equal(shouldShowGlobalEventPropsTab(listItemOnly, 'rails'), false)
  assert.deepEqual(globalEventPropsComponents(listItemOnly), ['ListItem'])
  assert.deepEqual(globalEventPropsComponents({ name: 'Card', globalEventProps: true }), ['Card'])

  for (const [kit, sub] of [['list', 'ListItem'], ['timeline', 'Timeline.Item'], ['progress_step', 'ProgressStepItem']]) {
    const schema = readKitSchema(kit)
    assert.equal(schema.subcomponents[sub].globalEventProps, true, `${sub} should opt into global event props`)
    assert.equal(shouldShowGlobalEventPropsTab(schema, 'react'), true, `${kit} should show the tab`)
  }
})

test('subcomponentsForPropsTab lists one-per-parent subcomponents first, React only', () => {
  const schema = {
    subcomponents: {
      'Table.Row': { count: 'many' },
      'Table.Head': { count: 'one' },
      'Table.Cell': { count: 'many' },
      'Table.Body': { count: 'one' },
    },
  }
  assert.deepEqual(
    subcomponentsForPropsTab(schema, 'react').map(([name]) => name),
    ['Table.Head', 'Table.Body', 'Table.Row', 'Table.Cell']
  )
  assert.deepEqual(subcomponentsForPropsTab(schema, 'rails'), [])
  assert.deepEqual(subcomponentsForPropsTab({}, 'react'), [])
})

test('subcomponentAnchorId', () => {
  assert.equal(subcomponentAnchorId('Card.Header'), 'subcomponent-card-header')
  assert.equal(subcomponentAnchorId('ListItem'), 'subcomponent-list-item')
  assert.equal(subcomponentAnchorId('AdvancedTable.Body'), 'subcomponent-advanced-table-body')
})

test('filterKitPropsForPropsTab excludes global props always', () => {
  const filtered = filterKitPropsForPropsTab(
    {
      text: { platforms: ['react', 'rails'] },
      margin: { platforms: ['react', 'rails'] },
      color: { platforms: ['react'] },
    },
    ['margin'],
    ['onClick'],
    'react'
  )

  assert.deepEqual(Object.keys(filtered).sort(), ['color', 'text'])
})

test('filterKitPropsForPropsTab excludes global event props only when opted in', () => {
  const props = {
    text: { platforms: ['react'] },
    onClick: { platforms: ['react'] },
    color: { platforms: ['react'] },
  }

  const withoutOptIn = filterKitPropsForPropsTab(
    props,
    [],
    ['onClick'],
    'react',
    false
  )
  assert.deepEqual(Object.keys(withoutOptIn).sort(), ['color', 'onClick', 'text'])

  const withOptIn = filterKitPropsForPropsTab(
    props,
    [],
    ['onClick'],
    'react',
    true
  )
  assert.deepEqual(Object.keys(withOptIn).sort(), ['color', 'text'])
})

test('globalEventPropsValues.ts matches global-event-props.schema.json', () => {
  const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'))
  const schemaPropNames = Object.keys(schema.props || {}).sort()

  assert.ok(schemaPropNames.includes('onClick'))
  assert.equal(schema.props.onClick.type, 'function')
  assert.deepEqual(schema.props.onClick.platforms, ['react'])

  const valuesModule = fs.readFileSync(VALUES_PATH, 'utf8')
  assert.match(valuesModule, /AUTO-GENERATED FILE - DO NOT EDIT/)
  assert.match(valuesModule, /prop: "onClick"/)
  assert.match(valuesModule, /type: "function"/)
  assert.match(valuesModule, /platforms: \["react"\]/)

  for (const name of schemaPropNames) {
    assert.match(valuesModule, new RegExp(`prop: "${name}"`))
  }
})

test('generate:global-event-props-values is idempotent', () => {
  const before = fs.readFileSync(VALUES_PATH, 'utf8')
  execFileSync('yarn', ['generate:global-event-props-values'], {
    cwd: path.join(ROOT, 'playbook-website'),
    encoding: 'utf8',
  })
  const after = fs.readFileSync(VALUES_PATH, 'utf8')
  assert.equal(after, before)
})
