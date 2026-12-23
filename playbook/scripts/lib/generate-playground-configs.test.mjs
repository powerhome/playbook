/** Run: node --test scripts/lib/generate-playground-configs.test.mjs */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { applySubcomponentProps } = require('../generate-playground-configs.js');

const GLOBALS = {
  globalProps: { marginY: { type: 'enum', platforms: ['react', 'rails'], values: ['none', 'sm'] } },
  globalEventProps: { onClick: { type: 'function', platforms: ['react'] } },
};

const SCHEMA = {
  name: 'Sample',
  props: {},
  subcomponents: {
    'Sample.Header': {
      count: 'one',
      props: {
        tone: { type: 'enum', platforms: ['react'], values: ['light', 'dark'], default: 'light' },
        sticky: { type: 'boolean', platforms: ['react'] },
      },
      globalProps: true,
    },
    'Sample.Item': {
      aliases: ['SampleItem'],
      count: 'many',
      props: {
        active: { type: 'boolean', platforms: ['react'], default: false },
        iconColor: { type: 'enum', platforms: ['react'], values: ['royal', 'teal'] },
      },
      globalProps: false,
      globalEventProps: true,
    },
  },
};

const config = (subcomponentProps, extra = {}) => ({
  template: '<Sample{{props}}>\n  <Sample.Header{{Sample.Header.props}} />\n  {{children}}\n</Sample>',
  children: { editable: true, default: '<Sample.Item />' },
  subcomponentProps,
  ...extra,
});

const ITEM_SHARED = { 'Sample.Item': { shared: ['iconColor', 'onClick'] } };

test('one subcomponent: every own prop becomes a keyed control routed to its marker', () => {
  const result = config({ 'Sample.Header': { target: 'Sample.Header.props' } });
  applySubcomponentProps(result, SCHEMA, {}, GLOBALS);

  assert.deepEqual(Object.keys(result.customProps), ['Sample.Header:tone', 'Sample.Header:sticky']);
  assert.deepEqual(result.customProps['Sample.Header:tone'].values, ['light', 'dark']);
  assert.deepEqual(result.propTargets, {
    'Sample.Header:tone': 'Sample.Header.props',
    'Sample.Header:sticky': 'Sample.Header.props',
  });
  assert.equal(result.defaults['Sample.Header:tone'], 'light');
  assert.deepEqual(result.groups, [{ name: 'Sample.Header props', props: ['Sample.Header:tone', 'Sample.Header:sticky'] }]);
  assert.deepEqual(result.hiddenPropsByPlatform.rails, ['Sample.Header:tone', 'Sample.Header:sticky']);
  assert.equal(result.subcomponentProps, undefined);
});

test('include can pick own and global props; a marker can be written with braces', () => {
  const result = config({ 'Sample.Header': { target: '{{Sample.Header.props}}', include: ['tone', 'marginY'] } });
  applySubcomponentProps(result, SCHEMA, {}, GLOBALS);
  assert.deepEqual(Object.keys(result.customProps), ['Sample.Header:tone', 'Sample.Header:marginY']);
  assert.deepEqual(result.customProps['Sample.Header:marginY'].platforms, ['react']);
  assert.equal(result.propTargets['Sample.Header:marginY'], 'Sample.Header.props');
});

test('many subcomponent: only shared props become controls, injected into every child tag', () => {
  const result = config({ 'Sample.Item': { target: 'propInjection', structureModes: ['standard'] } });
  applySubcomponentProps(result, SCHEMA, ITEM_SHARED, GLOBALS);

  assert.deepEqual(Object.keys(result.customProps), ['Sample.Item:iconColor', 'Sample.Item:onClick']);
  assert.equal(result.customProps['Sample.Item:onClick'].type, 'function');
  assert.deepEqual(result.children.propInjection, [
    { component: 'Sample.Item', propTarget: 'Sample.Item.props', structureModes: ['standard'] },
  ]);
  assert.equal(result.groups[0].note, 'Set active on each Sample.Item in Children.');
});

test('many subcomponent behind a marker: any prop can be a control, with no per-item note', () => {
  const result = config(
    { 'Sample.Item': { target: 'Sample.Item.props', include: ['active'] } },
    { template: '<Sample{{props}}>\n  <Sample.Item{{Sample.Item.props}} />\n</Sample>' },
  );
  applySubcomponentProps(result, SCHEMA, ITEM_SHARED, GLOBALS);
  assert.deepEqual(Object.keys(result.customProps), ['Sample.Item:active']);
  assert.equal(result.children.propInjection, undefined);
  assert.deepEqual(result.groups, [{ name: 'Sample.Item props', props: ['Sample.Item:active'] }]);
});

test('props listed in rails stay on the Rails tab', () => {
  const result = config({ 'Sample.Header': { target: 'Sample.Header.props', rails: ['tone'] } });
  applySubcomponentProps(result, SCHEMA, {}, GLOBALS);
  assert.deepEqual(result.customProps['Sample.Header:tone'].platforms, ['react', 'rails']);
  assert.deepEqual(result.customProps['Sample.Header:sticky'].platforms, ['react']);
  assert.deepEqual(result.hiddenPropsByPlatform.rails, ['Sample.Header:sticky']);
});

test('note replaces or drops the per-item note', () => {
  const replaced = config({ 'Sample.Item': { target: 'propInjection', note: 'Edit each item in Children.' } });
  applySubcomponentProps(replaced, SCHEMA, ITEM_SHARED, GLOBALS);
  assert.equal(replaced.groups[0].note, 'Edit each item in Children.');

  const dropped = config({ 'Sample.Item': { target: 'propInjection', note: false } });
  applySubcomponentProps(dropped, SCHEMA, ITEM_SHARED, GLOBALS);
  assert.equal(dropped.groups[0].note, undefined);
});

test('an authored propInjection object is kept alongside generated ones', () => {
  const nav = { component: 'Other', propTarget: 'Other.props' };
  const result = config({ 'Sample.Item': { target: 'propInjection' } }, { children: { editable: true, default: '', propInjection: nav } });
  applySubcomponentProps(result, SCHEMA, ITEM_SHARED, GLOBALS);
  assert.deepEqual(result.children.propInjection.map((injection) => injection.component), ['Other', 'Sample.Item']);
});

test('an alias works as the subcomponent name and the injected tag', () => {
  const result = config({ SampleItem: { target: 'propInjection' } });
  applySubcomponentProps(result, SCHEMA, { SampleItem: { shared: ['iconColor'] } }, GLOBALS);
  assert.deepEqual(Object.keys(result.customProps), ['SampleItem:iconColor']);
  assert.equal(result.children.propInjection[0].component, 'SampleItem');
});

test('authored customProps fields and groups win over generated ones', () => {
  const result = config(
    { 'Sample.Header': { target: 'Sample.Header.props' } },
    {
      customProps: { 'Sample.Header:tone': { values: ['dark'], description: 'Tone.' } },
      groups: [{ name: 'Header', props: ['Sample.Header:tone'] }],
    },
  );
  applySubcomponentProps(result, SCHEMA, {}, GLOBALS);
  assert.deepEqual(result.customProps['Sample.Header:tone'], {
    type: 'enum', platforms: ['react'], values: ['dark'], default: 'light', description: 'Tone.',
  });
  assert.deepEqual(result.groups.map((group) => group.name), ['Header']);
});

test('mistakes fail with the subcomponent name', () => {
  const fails = (subcomponentProps, pattern, overrides = {}) =>
    assert.throws(() => applySubcomponentProps(config(subcomponentProps), SCHEMA, overrides, GLOBALS), pattern);

  fails({ 'Sample.Heading': { target: 'Sample.Header.props' } }, /"Sample.Heading" is not in kit.schema.json/);
  fails({ 'Sample.Header': {} }, /"Sample.Header" needs a target/);
  fails({ 'Sample.Header': { target: 'Sample.Header.props', inclde: [] } }, /unknown key "inclde"/);
  fails({ 'Sample.Header': { target: 'Sample.Footer.props' } }, /no template has the \{\{Sample.Footer.props\}\} marker/);
  fails({ 'Sample.Header': { target: 'Sample.Header.props', include: ['nope'] } }, /"Sample.Header" has no prop "nope"/);
  fails({ 'Sample.Header': { target: 'Sample.Header.props', include: ['onClick'] } }, /has no prop "onClick"/);
  fails({ 'Sample.Item': { target: 'propInjection', include: ['active'] } }, /"active" must be listed as shared/, ITEM_SHARED);
  fails({ 'Sample.Header': { target: 'Sample.Header.props', include: ['tone'], rails: ['sticky'] } }, /"sticky" in rails, but it is not one of its controls/);
  fails({ 'Sample.Item': { target: 'propInjection' } }, /no prop "colour" to share/, { 'Sample.Item': { shared: ['colour'] } });
});

test('a kit without subcomponentProps is unchanged, including a null override', () => {
  const plain = { template: '<Sample{{props}} />' };
  applySubcomponentProps(plain, SCHEMA, {}, GLOBALS);
  assert.deepEqual(plain, { template: '<Sample{{props}} />' });
  assert.doesNotThrow(() => applySubcomponentProps(null, SCHEMA, {}, GLOBALS));
});
