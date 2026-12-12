/** A long select's window held: a 10 px scroll before it arrives is the reader's, and holds (select-held.js). */
import { expect } from '@esm-bundle/chai';
import { ON } from '../engine.js';
import { many, openHeld } from './select-held.js';

it('nothing chosen, the window held: a 10 px scroll before it arrives holds', async () => {
  const { list, read, box } = await openHeld({
    options: many(1500),
    first: 0,
    during: (l) => {
      l.scrollTop += 10;
      expect(l.scrollTop > 0, `${ON}: CONTROL: the list scrolled (${l.scrollTop})`).to.equal(true);
      return l.scrollTop;
    },
  });
  expect(Math.abs(list.scrollTop - read) <= 1, `${ON}: the reader's place holds (${list.scrollTop}, scrolled to ${read})`).to.equal(true);
  box.remove();
});
