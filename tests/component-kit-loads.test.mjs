/**
 * **What each component's README says a page with no build has to name for its kit file** is what the built files import (`scripts/component-kit-loads.mjs`).
 * Found by loading every file from a CDN through an import map: one name left out stops the file, and no README said which there are.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asks, entries, importsOf, kits, readmeOf, withLines } from '../scripts/component-kit-loads.mjs';

const known = entries();
const names = kits();

test('every README names what its kit file, its behavior and its wiring.js import, and says nothing else', () => {
  assert.ok(names.length >= 85, `CONTROL: ${names.length} kit files found`);
  const stale = names.filter((name) => {
    const text = readFileSync(readmeOf(name), 'utf8');
    return withLines(name, text, known) !== text;
  });
  assert.deepEqual(stale, [], 'run node scripts/component-kit-loads.mjs after a build');
});

test('a README with one name left out, and one with the line gone, are seen (PLANTS)', () => {
  const text = readFileSync(readmeOf('tabs'), 'utf8');
  for (const plant of [text.replace('`@verajs/hooks/roving-focus`, ', ''), text.replace(/\*\*With no build\*\*[\s\S]*?\n\n/, '')]) {
    assert.notEqual(plant, text, 'CONTROL: the plant changed the text');
    assert.equal(withLines('tabs', plant, known), text);
  }
});

test('a name that is not ours is one that a package here declares', () => {
  let foreign = 0;
  for (const name of names) {
    const others = new Map();
    asks(known.get(`@vera-components/${name}/kit`), known, others);
    for (const [entry, ids] of others) {
      const pack = entry.split('/').slice(0, 2).join('/');
      const { dependencies = {}, peerDependencies = {} } = JSON.parse(readFileSync(new URL(`../packages/components/${pack.split('/')[1]}/package.json`, import.meta.url), 'utf8'));
      for (const id of ids) {
        foreign++;
        assert.ok(id in dependencies || id in peerDependencies, `${entry} is read to import ${JSON.stringify(id)}, which ${pack} does not declare`);
      }
    }
  }
  assert.ok(foreign > 10, `CONTROL: ${foreign} read, the editors' among them`);
});

test('names are read from static and dynamic imports and from what those import, and not from comments or strings; another maker\'s package is told apart', () => {
  assert.deepEqual(importsOf(`/* import 'no' */ import{a}from"one";import 'two';const x=()=>import("three"),l="--range-from",r="--range-to"`).sort(), ['one', 'three', 'two']);
  const others = new Map();
  const found = asks(known.get('@vera-components/code-editor/kit'), known, others);
  assert.ok(found.has('@vera-components/code-editor/live'), 'the behavior imports it when an editor is drawn');
  assert.ok(others.get('@vera-components/code-editor/live')?.has('@codemirror/state'));
  assert.ok(![...found].some((id) => id.startsWith('@codemirror/')));
});
