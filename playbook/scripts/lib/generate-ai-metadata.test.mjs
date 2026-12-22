/** Run: node --test scripts/lib/generate-ai-metadata.test.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { generateSchema } from '../generate-ai-metadata.mjs';

const SHARED_TYPES = `
export type Shades = "light" | "dark"
export type Tones = Shades | "mid"
`;

/** Writes a one-kit fixture (plus shared type files) and returns the generated schema's `values` for `prop`. */
function valuesFor(t, { tsx, rails, imports = '' }) {
  const kitsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playbook-ai-metadata-'));
  t.after(() => fs.rmSync(kitsDir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(kitsDir, 'pb_sample'));
  fs.mkdirSync(path.join(kitsDir, 'types'));
  fs.writeFileSync(path.join(kitsDir, 'types/index.ts'), "export * from './colors'\n");
  fs.writeFileSync(path.join(kitsDir, 'types/colors.ts'), SHARED_TYPES);
  fs.writeFileSync(path.join(kitsDir, 'pb_sample/_sample.tsx'), `${imports}\n${tsx}`);
  fs.writeFileSync(path.join(kitsDir, 'pb_sample/sample.rb'), `class Sample\n${rails}\nend\n`);

  return generateSchema('sample', { kitsDir }).props.tone;
}

const railsTone = (values) => `  prop :tone, type: Playbook::Props::Enum,\n    values: ${values}\n`;

test('local alias: React values come from the alias, Rails-only values stay Rails-only', (t) => {
  const tone = valuesFor(t, {
    tsx: `type Tones = "a" | "b"\ntype SampleProps = {\n  tone?: Tones,\n}`,
    rails: railsTone('%w[a b c]'),
  });
  assert.deepEqual(tone.values, { react: ['a', 'b'], rails: ['a', 'b', 'c'] });
});

test('imported alias, including through a types barrel and a mixed union', (t) => {
  const tone = valuesFor(t, {
    imports: "import type { Tones } from '../types'",
    tsx: `type SampleProps = {\n  tone?: Tones | "none",\n}`,
    rails: railsTone('%w[light dark mid none extra]'),
  });
  assert.deepEqual(tone.values, { react: ['light', 'dark', 'mid', 'none'], rails: ['light', 'dark', 'mid', 'none', 'extra'] });
});

test('an imported alias that is itself a union of other aliases', (t) => {
  const tone = valuesFor(t, {
    imports: "import { Tones } from '../types/colors'",
    tsx: `type SampleProps = {\n  tone?: Tones,\n}`,
    rails: railsTone('%w[light dark mid extra]'),
  });
  assert.deepEqual(tone.values, { react: ['light', 'dark', 'mid'], rails: ['light', 'dark', 'mid', 'extra'] });
});

test('numeric literals in an alias are kept', (t) => {
  const tone = valuesFor(t, {
    tsx: `type Steps = 1 | 2 | "auto"\ntype SampleProps = {\n  tone?: Steps | SizeResponsiveType,\n}`,
    rails: railsTone('%w[1 2 auto]'),
  });
  assert.deepEqual(tone.values, { react: [1, 2, 'auto'], rails: ['1', '2', 'auto'] });
});

test('ResponsiveProp<X> | X resolves to X', (t) => {
  const tone = valuesFor(t, {
    tsx: `type Tones = "a" | "b"\ntype ResponsiveProp<T> = T | { xs?: T, md?: T }\ntype SampleProps = {\n  tone?: ResponsiveProp<Tones> | Tones,\n}`,
    rails: railsTone('%w[a b c]'),
  });
  assert.deepEqual(tone.values, { react: ['a', 'b'], rails: ['a', 'b', 'c'] });
});

test('a literal alias with "Responsive" in its name keeps its values', (t) => {
  const tone = valuesFor(t, {
    tsx: `type ResponsiveTones = "a" | "b"\ntype SampleProps = {\n  tone?: ResponsiveTones | "c",\n}`,
    rails: railsTone('%w[a b c d]'),
  });
  assert.deepEqual(tone.values, { react: ['a', 'b', 'c'], rails: ['a', 'b', 'c', 'd'] });
});

test('a bare breakpoint map is ignored, but a non-literal alias named "Responsive" is not', (t) => {
  const tone = valuesFor(t, {
    tsx: `type SizeResponsiveType = { [key: string]: "a" | "b" }\ntype SampleProps = {\n  tone?: "a" | "b" | SizeResponsiveType,\n}`,
    rails: railsTone('%w[a b c]'),
  });
  assert.deepEqual(tone.values, { react: ['a', 'b'], rails: ['a', 'b', 'c'] });

  const open = valuesFor(t, {
    tsx: `type TonesResponsive = string\ntype SampleProps = {\n  tone?: "a" | TonesResponsive,\n}`,
    rails: railsTone('%w[a b c]'),
  });
  assert.deepEqual(open.values, { rails: ['a', 'b', 'c'] });
});

test('plain string React type records Rails values only', (t) => {
  const tone = valuesFor(t, {
    tsx: `type SampleProps = {\n  tone?: string,\n}`,
    rails: railsTone('%w[a b]'),
  });
  assert.deepEqual(tone.values, { rails: ['a', 'b'] });
});

test('a union with an unresolvable member is not guessed from Rails', (t) => {
  const tone = valuesFor(t, {
    tsx: `type SampleProps = {\n  tone?: "a" | UnknownTone,\n}`,
    rails: railsTone('%w[a b]'),
  });
  assert.deepEqual(tone.values, { rails: ['a', 'b'] });
});

test('matching React and Rails values keep one shared list', (t) => {
  const tone = valuesFor(t, {
    imports: "import { Shades } from '../types/colors'",
    tsx: `type SampleProps = {\n  tone?: Shades,\n}`,
    rails: railsTone('%w[dark light]'),
  });
  assert.deepEqual(tone.values, ['light', 'dark']);
});

test('inline literal unions are unchanged', (t) => {
  const tone = valuesFor(t, {
    tsx: `type SampleProps = {\n  tone?: "a" | "b",\n}`,
    rails: railsTone('%w[a b c]'),
  });
  assert.deepEqual(tone.values, { react: ['a', 'b'], rails: ['a', 'b', 'c'] });
});

// =============================================================================
// Subcomponents
// =============================================================================

const ROOT_TSX = `import { GlobalProps } from '../utilities/globalProps'
import SampleItem from './_item'
import { SampleHeader } from './subcomponents'

type SampleHeaderLocalProps = {
  striped?: boolean,
} & GlobalProps

const Title = (props: SampleHeaderLocalProps) => {
  const { striped = false } = props
  return null
}

type SampleProps = {
  size?: "sm" | "lg",
} & GlobalProps

const Sample = (props: SampleProps) => {
  const { size = "sm" } = props
  return null
}

Sample.Item = SampleItem
Sample.Header = SampleHeader
Sample.Title = Title

export default Sample
`;

const ITEM_TSX = `import { GlobalProps } from '../utilities/globalProps'
import { GlobalEventProps } from '../utilities/globalEventProps'

type SampleItemProps = {
  size?: "xs" | "md",
  label?: string,
} & GlobalProps & GlobalEventProps

const SampleItem = ({ size = "md", label }: SampleItemProps) => null

export default SampleItem
`;

/** Writes a kit with subcomponents and returns its generated schema. `files` adds or replaces files. */
function subcomponentSchema(t, { files = {}, kitsJs = '' } = {}) {
  const kitsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playbook-ai-metadata-'));
  t.after(() => fs.rmSync(kitsDir, { recursive: true, force: true }));
  const all = {
    'pb_sample/_sample.tsx': ROOT_TSX,
    'pb_sample/_item.tsx': ITEM_TSX,
    'pb_sample/subcomponents/index.tsx': "export { default as SampleHeader } from './Header'\n",
    'pb_sample/subcomponents/Header.tsx': 'type HeaderProps = {\n  sticky?: boolean,\n}\n\nconst Header: React.FC<HeaderProps> = ({ sticky }) => null\n\nexport default Header\n',
    'pb_sample/_standalone_row.tsx': 'type RowProps = {\n  open?: boolean,\n}\n\nconst SampleRow = (props: RowProps) => null\n\nexport default SampleRow\n',
    ...files,
  };
  for (const [file, content] of Object.entries(all)) {
    fs.mkdirSync(path.dirname(path.join(kitsDir, file)), { recursive: true });
    fs.writeFileSync(path.join(kitsDir, file), content);
  }
  const kitsJsFile = path.join(kitsDir, 'kits.js');
  fs.writeFileSync(kitsJsFile, kitsJs);
  return generateSchema('sample', { kitsDir, kitsJsFile });
}

test('subcomponents are keyed by the name developers write, with their own props', (t) => {
  const schema = subcomponentSchema(t, {
    kitsJs: "export { default as SampleRow } from '../pb_kits/playbook/pb_sample/_standalone_row'\n",
  });

  assert.deepEqual(Object.keys(schema.subcomponents), ['Sample.Item', 'Sample.Header', 'Sample.Title', 'SampleRow']);
  assert.deepEqual(schema.subcomponents['Sample.Item'], {
    count: 'many',
    props: {
      size: { type: 'enum', platforms: ['react'], values: ['xs', 'md'], default: 'md' },
      label: { type: 'string', platforms: ['react'] },
    },
    globalProps: true,
    globalEventProps: true,
  });
  assert.deepEqual(schema.subcomponents['Sample.Header'].props, { sticky: { type: 'boolean', platforms: ['react'] } });
  assert.equal(schema.subcomponents['Sample.Header'].globalProps, false);
  assert.equal(schema.subcomponents['Sample.Title'].props.striped.default, false);
  assert.equal(schema.subcomponents.SampleRow.count, 'many');
});

test('a standalone export of an assigned subcomponent is recorded as an alias', (t) => {
  const schema = subcomponentSchema(t, {
    kitsJs: "export { default as SampleItem } from '../pb_kits/playbook/pb_sample/_item'\n",
  });
  assert.equal(schema.subcomponents.SampleItem, undefined);
  assert.deepEqual(schema.subcomponents['Sample.Item'].aliases, ['SampleItem']);
  assert.equal(schema.subcomponents['Sample.Header'].aliases, undefined);
});

test('root props only come from the root type; a subcomponent opting into GlobalEventProps does not opt in the kit', (t) => {
  const schema = subcomponentSchema(t);
  assert.deepEqual(Object.keys(schema.props), ['size']);
  assert.deepEqual(schema.props.size.values, ['sm', 'lg']);
  assert.equal(schema.props.size.default, 'sm');
  assert.equal(schema.globalEventProps, undefined);
});

test('Object.assign and cast assignments are discovered', (t) => {
  const schema = subcomponentSchema(t, {
    files: {
      'pb_sample/_sample.tsx': ROOT_TSX
        .replace(/Sample\.(Item|Header|Title) = \w+\n/g, '')
        .replace('export default Sample', '(Sample as any).Item = SampleItem\nexport default Object.assign(Sample, { Header: SampleHeader })'),
    },
  });
  assert.deepEqual(Object.keys(schema.subcomponents), ['Sample.Item', 'Sample.Header']);
});

test('assignments are found in the implementation file when the root file re-exports it', (t) => {
  const schema = subcomponentSchema(t, {
    files: {
      'pb_sample/_sample.tsx': "export type SampleProps = {\n  size?: \"sm\" | \"lg\",\n}\n\nexport { default } from './_impl'\n",
      'pb_sample/_impl.tsx': ROOT_TSX,
    },
  });
  assert.deepEqual(Object.keys(schema.subcomponents), ['Sample.Item', 'Sample.Header', 'Sample.Title']);
});

test('docs/_subcomponents.json overrides count and hides subcomponents', (t) => {
  const schema = subcomponentSchema(t, {
    files: { 'pb_sample/docs/_subcomponents.json': JSON.stringify({ 'Sample.Header': { count: 'many' }, 'Sample.Title': { hidden: true } }) },
  });
  assert.equal(schema.subcomponents['Sample.Header'].count, 'many');
  assert.equal(schema.subcomponents['Sample.Title'], undefined);
});

test('a typo in docs/_subcomponents.json fails', (t) => {
  assert.throws(
    () => subcomponentSchema(t, { files: { 'pb_sample/docs/_subcomponents.json': '{ "Sample.Heading": { "count": "many" } }' } }),
    /unknown subcomponent "Sample.Heading"/
  );
  assert.throws(
    () => subcomponentSchema(t, { files: { 'pb_sample/docs/_subcomponents.json': '{ "Sample.Header": { "count": "lots" } }' } }),
    /must be "one" or "many"/
  );
  assert.throws(
    () => subcomponentSchema(t, { files: { 'pb_sample/docs/_subcomponents.json': '{ "Sample.Item": { "shared": "size" } }' } }),
    /shared for "Sample.Item" must be an array/
  );
});

test('docs/_subcomponents.json shared lists are accepted and stay out of the schema', (t) => {
  const schema = subcomponentSchema(t, {
    files: { 'pb_sample/docs/_subcomponents.json': '{ "Sample.Item": { "shared": ["size"] } }' },
  });
  assert.equal(schema.subcomponents['Sample.Item'].shared, undefined);
});

test('an exported subcomponent whose props type cannot be parsed fails', (t) => {
  assert.throws(
    () => subcomponentSchema(t, { files: { 'pb_sample/_item.tsx': 'const SampleItem = (props: Missing) => null\nexport default SampleItem\n' } }),
    /Sample\.Item: can't parse props type `Missing`/
  );
  assert.throws(
    () => subcomponentSchema(t, { files: { 'pb_sample/_item.tsx': 'const SampleItem = ({ a, b }) => null\nexport default SampleItem\n' } }),
    /Sample\.Item: can't parse props/
  );
});

test('subcomponents without props of their own are left out', (t) => {
  const schema = subcomponentSchema(t, {
    files: { 'pb_sample/_item.tsx': 'const SampleItem = () => null\nexport default SampleItem\n' },
  });
  assert.equal(schema.subcomponents['Sample.Item'], undefined);
});
