/**
 * **A played stagger is a time offset, mirrored on the way out**, painted, on the lean host's scroll driver: the shared
 * fixture's rows (`docs/motion-spec/fixtures/stagger-reverse.json`), read from what each engine paints. Three staggered
 * siblings start one step apart going in, the last in starts back first, and every one ends painting its start value.
 * Before, the group left first-in-first-out (Chromium, 2026-12-17: out at ~29/79/146 ms), and a ramped play rested at
 * its stagger offset instead of 0. Two frames run in transition mode, a lone frame on the ramp: both are read.
 *
 * The order is the order each child's painted opacity first leaves its value at the scroll, sampled every frame. The
 * step is 60 ms (20% of 0.3 s), several frames in every engine, so a tie is a failure, not the sampler's.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motion } from '../../packages/motion/dist/development/vera-motion-host.js';
import { scroll } from '../../packages/motion/dist/development/vera-motion-scroll.js';
import { until } from './until.js';
import { ON } from './engine.js';

wireDirectives([motion, scroll]);

/** Fetched, not imported: a JSON module import is not in every engine the runner drives. */
const fixture = await (await fetch(new URL('../../docs/motion-spec/fixtures/stagger-reverse.json', import.meta.url))).json();

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
/** The painted opacity: transition mode paints through `filter: opacity(x)`, so the product of both is read. */
const opacityOf = (el) => {
  const style = getComputedStyle(el);
  const filtered = /opacity\(([\d.]+)\)/.exec(style.filter)?.[1];
  return Number(style.opacity) * (filtered === undefined ? 1 : Number(filtered));
};
document.body.style.margin = '0';
const pad = document.createElement('div');
pad.style.cssText = 'position:relative;height:400vh';
document.body.appendChild(pad);

/** The children in the order their paint first moves after `trigger`, and what each paints once all have settled. */
const order = (children, trigger) => new Promise((done) => {
  const from = children.map(opacityOf);
  const moved = [];
  trigger();
  const t0 = performance.now();
  const tick = () => {
    children.forEach((child, i) => { if (!moved.includes(i) && Math.abs(opacityOf(child) - from[i]) > 0.02) moved.push(i); });
    if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
    else done({ moved, paints: children.map((child) => Math.round(opacityOf(child) * 100) / 100) });
  };
  requestAnimationFrame(tick);
});

afterEach(async () => {
  pad.replaceChildren();
  window.scrollTo(0, 0);
  await frame();
});

it('the fixture holds its cases (exact count)', () => {
  expect(fixture.cases.length).to.equal(2);
});

for (const c of fixture.cases) {
  it(c.name, async () => {
    const parent = document.createElement('div');
    parent.setAttribute('data-vd-motion', `{ stagger: '${c.stagger}' }`);
    parent.style.cssText = 'position:absolute;top:150vh;left:0;';
    for (let i = 0; i < 3; i++) {
      const child = document.createElement('div');
      child.setAttribute('data-vd-motion', `{ play: ${c.play}, anchor: 'self', keyframes: { opacity: '${c.keyframes.opacity}' } }`);
      child.style.cssText = 'height:40px;width:40px;';
      parent.appendChild(child);
    }
    pad.appendChild(parent);
    const children = [...parent.children];
    await until(() => children.every((el) => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? '')), `${ON}: the children started`, 3000);
    await frame();
    await frame();

    const top = parent.getBoundingClientRect().top + window.scrollY;
    const way = await order(children, () => window.scrollTo(0, top - window.innerHeight / 2));
    expect(way.moved, `${ON}: the way in, first in first moving (painted ${way.paints})`).to.deep.equal(c.orderIn);
    const back = await order(children, () => window.scrollTo(0, 0));
    expect(back.moved, `${ON}: the way back, last in first out`).to.deep.equal(c.orderOut);
    expect(back.paints, `${ON}: every child ends painting its start`).to.deep.equal(c.paints.opacity);
  });
}
