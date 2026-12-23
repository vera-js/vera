/**
 * **`@verajs/hooks/anchor` with `size: 'match'`, measured, over time.** The layer's length was fed back into its own
 * `min-width` through a scale read from a rounded `offsetWidth`, so a list grew while it stood open. Each row reads at
 * once and then at every poll of two seconds, since the first reading alone was right to a few pixels.
 */
import { expect } from '@esm-bundle/chai';
import { anchor } from '@verajs/hooks/anchor';
import { ON } from './engine.js';
import { ever, until } from './until.js';

const WATCH_MS = 2000;
const cleanup = [];
afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
});

/** A target and an open layer of the sizes given, both in `block`'s holder, so a scale on it is on both. */
const open = ({ block = '', target: [width, height], content: [wide, tall], own = '', at = [20, 20], shown = () => {}, options = {} }) => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.style.cssText = `position: absolute; inset: 0 auto auto 0; inline-size: 1600px; block-size: 1200px; transform-origin: 0 0; ${block}`;
  const target = holder.appendChild(document.createElement('div'));
  target.style.cssText = `position: absolute; left: ${at[0]}px; top: ${at[1]}px; inline-size: ${width}px; block-size: ${height}px`;
  const layer = holder.appendChild(document.createElement('div'));
  layer.style.cssText = `inline-size: fit-content; ${own}`;
  layer.innerHTML = `<div style="inline-size: ${wide}px; block-size: ${tall}px"></div>`;
  shown(layer);
  const placed = anchor(layer, target, { placement: 'bottom-start', size: 'match', ...options });
  placed.open();
  cleanup.push(() => {
    placed.close();
    holder.remove();
  });
  return { target, layer, box: () => layer.getBoundingClientRect(), goal: () => target.getBoundingClientRect() };
};
/** Shows a layer as a popover that is still growing to its size. */
const entering = (from) => (layer) => {
  layer.popover = 'manual';
  layer.showPopover();
  layer.animate([{ scale: from }, { scale: 1 }], 300);
};
const off = (a, b, by = 0.1) => Math.abs(a - b) > by;

describe("anchor, size: 'match', while it stands open", () => {
  /** Two contents: one whose rounded length makes the scale read under 1, which grew for good, and one over it. */
  for (const [name, block] of [['no transform', ''], ['transform: scale(.8)', 'transform: scale(.8)'], ['transform: scale(.7731)', 'transform: scale(.7731)']])
    for (const width of [308, 507.3, 608, 608.5])
      it(`${name}, a target of ${width}px: the layer is as wide as it, at once and for 2 s`, async () => {
        for (const wide of [120.6, 120.4]) {
          const c = open({ block, target: [width, 30], content: [wide, 40.6] });
          expect(c.goal().width, `${ON}: CONTROL, the target`).to.be.greaterThan(200);
          expect(off(c.box().width, c.goal().width), `${ON}: ${wide}: at once, ${c.box().width} over ${c.goal().width}`).to.equal(false);
          const moved = await ever(() => off(c.box().width, c.goal().width), WATCH_MS / 2);
          expect(moved, `${ON}: ${wide}: later, ${c.box().width} over ${c.goal().width}`).to.equal(false);
        }
      });

  for (const [name, own] of [['a content box', 'padding: 3.3px; border: 1px solid'], ['a border box', 'box-sizing: border-box; padding: 3.3px; border: 1px solid']])
    it(`${name} with content wider than the target stays as wide as that`, async () => {
      const c = open({ target: [308, 30], content: [450.6, 40], own });
      const first = c.box().width;
      expect(off(first, 450.6 + 8.6), `${ON}: ${first}`).to.equal(false);
      expect(await ever(() => off(c.box().width, first), WATCH_MS), `${ON}: ${first}, then ${c.box().width}`).to.equal(false);
    });

  it('a target made wider, then narrower, takes the layer along', async () => {
    const c = open({ target: [308, 30], content: [120.6, 40] });
    for (const width of [500.4, 260.7]) {
      c.target.style.inlineSize = `${width}px`;
      await until(() => !off(c.box().width, width), () => `${ON}: ${width}, still ${c.box().width}`, 2000);
      expect(await ever(() => off(c.box().width, width), 500), `${ON}: ${width}, then ${c.box().width}`).to.equal(false);
    }
  });

  it('at a side placement the layer is as tall as its target, at once and for 2 s', async () => {
    const c = open({ target: [100, 200.5], content: [120.6, 40.6], options: { placement: 'end-start' } });
    expect(off(c.box().height, c.goal().height), `${ON}: at once, ${c.box().height}`).to.equal(false);
    expect(await ever(() => off(c.box().height, c.goal().height), WATCH_MS), `${ON}: later, ${c.box().height}`).to.equal(false);
  });

  /** Holds a behavior and shows no fault: it was green before the rows above were. */
  it('a popover that enters by a scale ends as wide as its target, and stays so', async () => {
    for (const from of [0.5, 0.96]) {
      const c = open({ target: [507.3, 30], content: [120.6, 40.6], own: 'margin: 0; padding: 0; border: 0', shown: entering(from) });
      expect(c.box().width / c.goal().width, `${ON}: CONTROL, it is entering`).to.be.lessThan((1 + from) / 2);
      await until(() => c.layer.getAnimations().length === 0, `${ON}: entered`, 3000);
      expect(off(c.box().width, 507.3), `${ON}: from ${from}: ${c.box().width}`).to.equal(false);
      expect(await ever(() => off(c.box().width, 507.3), WATCH_MS / 2), `${ON}: from ${from}: later, ${c.box().width}`).to.equal(false);
    }
  });

  it('a small layer in a scaled block, far from its origin, is on its target; the scale is one a rounded length hides', () => {
    for (const block of ['transform: scale(.99)', 'transform: scale(.7731)']) {
      const c = open({ block, target: [60, 20], content: [30.4, 15.4], at: [560, 400], options: { size: undefined } });
      /** Within 1px: Firefox gives lengths in sixtieths of a pixel, and the scale is read from a small one. */
      expect(off(c.box().left, c.goal().left, 1), `${ON}: ${block}: left ${c.box().left} over ${c.goal().left}`).to.equal(false);
      expect(off(c.box().top, c.goal().bottom + 4, 1), `${ON}: ${block}: top ${c.box().top} under ${c.goal().bottom}`).to.equal(false);
    }
  });
});
