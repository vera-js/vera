/** A long select's window held: a 10 px scroll, then a key moves the active row, before it arrives: the scroll holds. */
import { expect } from '@esm-bundle/chai';
import { ON } from '../engine.js';
import { many, openHeld } from './select-held.js';

it('nothing chosen, the window held: a 10 px scroll, then the active row moves by a key, before it arrives: the scroll holds', async () => {
  const { list, read, box } = await openHeld({
    options: many(1500),
    first: 0,
    during: async (l, root) => {
      l.scrollTop += 10;
      const scrolled = l.scrollTop;
      const active = () => root.querySelector('[part="option"][data-active]')?.dataset.index ?? 'none';
      const before = active();
      root.querySelector('[part="trigger"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      await Promise.resolve();
      expect(scrolled > 0 && active() !== before, `${ON}: CONTROL: scrolled to ${scrolled}, the active row moved (${before} to ${active()})`).to.equal(true);
      return scrolled;
    },
  });
  expect(Math.abs(list.scrollTop - read) <= 1, `${ON}: the reader's place holds (${list.scrollTop}, scrolled to ${read})`).to.equal(true);
  box.remove();
});
