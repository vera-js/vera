/**
 * **A served `<vera-select>`'s trigger says that it is invalid, and carries no description of its own**: an id of the page
 * names nothing inside the shadow root, so the description is the client's to tie, by element, when it takes the page over.
 * A select with neither attribute is served with nothing about them. Its options may stand in the page's own markup, in
 * groups or not: the served select shows the chosen one.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distUrl } from './dist.mjs';

const { renderToString } = await import('@verajs/ssr');
const serve = async (attributes) => (await renderToString(distUrl('vera-components/select'), { tag: 'vera-select', attributes: { 'aria-label': 'City', ...attributes } })).html;
const triggerOf = (html) => /<div[^>]*part="trigger"[^>]*>/.exec(html)?.[0] ?? assert.fail(`no trigger in ${html.slice(0, 300)}`);

test('with neither attribute, nothing is served about a description or an error', async () => {
  const trigger = triggerOf(await serve({}));
  assert.match(trigger, /role="combobox"/, 'CONTROL: the trigger was served');
  assert.doesNotMatch(trigger, /describedby|aria-invalid/i);
});

test('with both, the trigger is served invalid, and nothing else differs but the element\'s own two attributes', async () => {
  const [plain, both] = [await serve({}), await serve({ 'aria-describedby': 'hint error', 'aria-invalid': 'true' })];
  assert.match(triggerOf(both), / aria-invalid="true"/);
  assert.doesNotMatch(triggerOf(both), /describedby/i);
  const without = both.replace(' aria-describedby="hint error"', '').replaceAll(' aria-invalid="true"', '');
  assert.equal(both.split('aria-invalid="true"').length - 1, 2, 'the element\'s and the trigger\'s');
  assert.equal(without, plain);
});

test('options written in a group are served as rows, and the chosen one is what the trigger shows', async () => {
  const { html } = await renderToString(new URL('./fixtures/ssr/select-groups-ssr.js', import.meta.url), { tag: 'select-groups-page' });
  assert.equal(/part="value"[^>]*>([^<]*)</.exec(html)?.[1], 'Vanilla');
  const rows = [...html.matchAll(/<div[^>]*part="option"[^>]*>/g)].map(([row]) => /aria-selected="([a-z]+)"/.exec(row)?.[1]);
  assert.deepEqual(rows, ['false', 'true', 'false']);
});
