/**
 * **What a component's `register.ts` does beside `define(options, setup)` its `./kit` file does not do**, as that file's class is built by `define` alone. So
 * each one is that call and nothing more, or stands here with what the kit file has in place of it, and a row that reads it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const DIR = new URL('../packages/components/', import.meta.url);
const read = (path) => readFileSync(new URL(path, DIR), 'utf8');
/** The registering branch: from the end of the guard to its `else`. */
const plain = (text) => /=== true\)\)\s+(?:\/\*@__NOINLINE__\*\/ )?define\((options|\w+Options), (setup|\w+Setup)\);\s+else if \(__DEV__/.test(text);

/** Read by `tests/browser/kit-behavior.test.js` where `src/behavior.ts` does it. */
const OWN = {
  alert: 'behavior',
  input: 'behavior',
  /** Three classes, which its kit file extends by itself (`scripts/component-kit.mjs`). */
  select: 'its own kit file',
};

const kits = readdirSync(DIR).filter((name) => existsSync(new URL(`${name}/src/register.ts`, DIR)) && existsSync(new URL(`${name}/kit/vera-${name}.js`, DIR)));

test('each kit file whose tag registers in a way of its own is named', () => {
  assert.ok(kits.length >= 58, `${kits.length} components were read`);
  assert.deepEqual(kits.filter((name) => !plain(read(`${name}/src/register.ts`))).sort(), Object.keys(OWN).sort());
  for (const [name, by] of Object.entries(OWN)) if (by === 'behavior') assert.match(read(`${name}/rollup.config.js`), /-behavior`[^\n]*src\/behavior\.ts/, `${name}'s ./behavior is not its src/behavior.ts`);
});

test('PLANT: one that does more is seen', () => {
  const text = read('tabs/src/register.ts');
  assert.ok(plain(text));
  assert.equal(plain(text.replace('define(options, setup);', 'register(options.tag, define(options, setup));')), false);
  assert.equal(plain(text.replace('define(options, setup);', '{ first(); define(options, setup); }')), false);
});
