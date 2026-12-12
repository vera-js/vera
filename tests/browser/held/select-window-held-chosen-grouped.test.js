/**
 * A long select's window held, a row chosen far down (grouped), rows of a fractional height, nobody scrolling: the chosen row
 * ends at its place, the top of the view, within a pixel. Before the window binds, the engine's scroll anchoring is still
 * on, and its first draw swaps the element's rows for gaps above the chosen row; nothing may move the list from the read
 * the open took, or the window reads it as the reader's.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from '../engine.js';
import { many, openHeld } from './select-held.js';

it('a row chosen far down (grouped), rows of a fractional height, the window held, nobody scrolling: the row ends at its place', async () => {
  const { list, row, sheet, box } = await openHeld({
    options: many(1500, 3),
    value: 'v1200',
    first: 1200,
    style: 'vera-select::part(option) { padding-block: 4.355px }',
    during: () => undefined,
  });
  const height = row(1200).getBoundingClientRect().height;
  expect(height % 1 !== 0, `${ON}: CONTROL: rows of a fractional height (${height})`).to.equal(true);
  const at = row(1200).getBoundingClientRect().top - list.getBoundingClientRect().top;
  expect(Math.abs(at) <= 1, `${ON}: the chosen row is at the top of the view (${at} px from it, scrollTop ${list.scrollTop})`).to.equal(true);
  sheet.remove();
  box.remove();
});
