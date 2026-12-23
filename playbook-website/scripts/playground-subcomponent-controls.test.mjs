/**
 * Playground: subcomponent controls keyed `Sub:prop`.
 *
 * Run: node --experimental-strip-types --test scripts/playground-subcomponent-controls.test.mjs
 */

import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'url'
import { test } from 'node:test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MODULE_PATH = path.resolve(
  __dirname,
  '../app/javascript/components/Website/src/pages/KitShow/Tabs/Playground/subcomponentControls.ts'
)

const {
  emittedPropName,
  injectPropsIntoComponentTags,
  isSubcomponentControlAvailable,
  propInjectionList,
} = await import(MODULE_PATH)

test('keyed controls emit the real prop name', () => {
  assert.equal(emittedPropName('Timeline.Item:iconColor'), 'iconColor')
  assert.equal(emittedPropName('padding'), 'padding')
})

test('propInjection accepts one rule or a list', () => {
  const rule = { component: 'NavItem', propTarget: 'NavItem.props' }
  assert.deepEqual(propInjectionList(rule), [rule])
  assert.deepEqual(propInjectionList([rule, rule]), [rule, rule])
  assert.deepEqual(propInjectionList(undefined), [])
})

test('dotted component names are injected literally, not into the parent tag', () => {
  const children = '<Timeline>\n<Timeline.Item icon="user">A</Timeline.Item>\n<Timeline.ItemX />\n</Timeline>'
  assert.equal(
    injectPropsIntoComponentTags(children, 'Timeline.Item', 'iconColor="teal"'),
    '<Timeline>\n<Timeline.Item icon="user" iconColor="teal">A</Timeline.Item>\n<Timeline.ItemX />\n</Timeline>'
  )
  assert.equal(
    injectPropsIntoComponentTags('<ListItem>A</ListItem><ListItemExtra />', 'ListItem', 'tabIndex={0}'),
    '<ListItem tabIndex={0}>A</ListItem><ListItemExtra />'
  )
})

test('an injected prop replaces the same attribute instead of duplicating it', () => {
  assert.equal(
    injectPropsIntoComponentTags(
      '<Timeline.Item icon="user" lineStyle="dotted">A</Timeline.Item>',
      'Timeline.Item',
      'lineStyle={"solid"} onClick={() => alert(\'x\')}'
    ),
    '<Timeline.Item icon="user" lineStyle={"solid"} onClick={() => alert(\'x\')}>A</Timeline.Item>'
  )
})

test('arrow functions, nested braces and quotes inside attributes do not end the tag', () => {
  assert.equal(
    injectPropsIntoComponentTags(
      '<NavItem onClick={() => go({ to: "a>b" })} text="Photos" />\n<NavItem active  text="Video" />',
      'NavItem',
      'marginY={"sm"}'
    ),
    '<NavItem onClick={() => go({ to: "a>b" })} text="Photos" marginY={"sm"} />\n<NavItem active text="Video" marginY={"sm"} />'
  )
  assert.equal(
    injectPropsIntoComponentTags('<ListItem {...rest}>A</ListItem>', 'ListItem', 'tabIndex={0}'),
    '<ListItem {...rest} tabIndex={0}>A</ListItem>'
  )
})

test('a subcomponent control shows only where the active mode has a target for it', () => {
  const propTargets = {
    'Card.Header:headerColor': 'Card.Header.props',
    'Timeline.Item:iconColor': 'Timeline.Item.props',
  }
  const injection = [{ component: 'Timeline.Item', propTarget: 'Timeline.Item.props', structureModes: ['standard'] }]
  const check = (name, template, structureMode) =>
    isSubcomponentControlAvailable(name, { template, propTargets, propInjection: injection, structureMode })

  assert.equal(check('Card.Header:headerColor', '<Card{{props}}><Card.Header{{Card.Header.props}} /></Card>'), true)
  assert.equal(check('Card.Header:headerColor', '<Card{{props}}>{{children}}</Card>'), false)
  assert.equal(check('Timeline.Item:iconColor', '<Timeline{{props}}>{{children}}</Timeline>', 'standard'), true)
  assert.equal(check('Timeline.Item:iconColor', '<Timeline{{props}}>{{children}}</Timeline>', 'other'), false)
  assert.equal(check('Timeline.Item:iconColor', '<Timeline{{props}} />', 'standard'), false)
  assert.equal(check('padding', '<Card{{props}} />'), true)

  const propSyncOnEnable = { 'Card.Header:headerColor': { structureMode: 'header_body' } }
  assert.equal(
    isSubcomponentControlAvailable('Card.Header:headerColor', { template: '<Card{{props}} />', propTargets, propSyncOnEnable }),
    true,
    'turning it on switches to a mode that has the target'
  )
})
