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
