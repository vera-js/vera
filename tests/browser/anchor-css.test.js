/**
 * **`@verajs/hooks/anchor`'s CSS path in real engines, and the differential that holds it to the measured path**: one
 * placement, two paths, the measured one the oracle. Where the engine has CSS anchor positioning, `'auto'` lets the engine
 * place the layer: these rows check what the hook writes, what it puts back, when it measures instead, and, over the same
 * geometries with both paths forced, that the layer lands in the same place within 1px. `padding` is 0 in the
 * differential: on the CSS path the viewport's edge is the limit (a listed difference, pinned by its own row).
 */
import { expect } from '@esm-bundle/chai';
import { anchor } from '../../packages/hooks/dist/development/vera-hooks-anchor.js';
import { ENGINE, ON } from './engine.js';

const near = (a, b, what) => expect(Math.abs(a - b) <= 1, `${what}: ${a} vs ${b}`).to.equal(true);

let cleanup = [];
afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
});

/** A fixed target of `width`x30 at (left, top) of the viewport, and a 120x80 layer in the body. */
const fixture = (left, top, width = 100) => {
  const target = document.createElement('button');
  target.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; width: ${width}px; height: 30px; margin: 0;`;
  const layer = document.createElement('div');
  layer.style.cssText = 'width: 120px; height: 80px; background: #ccc;';
  document.body.append(target, layer);
  cleanup.push(() => (target.remove(), layer.remove()));
  return { target, layer };
};
const rect = (el) => {
  const b = el.getBoundingClientRect();
  return { left: b.left, top: b.top, width: b.width, height: b.height };
};
/** The engine placed it: an anchor named and no coordinate written (the path's `inset: auto` reads back as left "auto"). */
const engineDid = (layer) => layer.style.getPropertyValue('position-anchor') !== '' && !layer.style.getPropertyValue('left').endsWith('px');

describe('anchor, CSS path', () => {
  it('CONTROL: this engine has CSS anchor positioning, as Chromium, Firefox and WebKit do', () => {
    expect(CSS.supports('position-area: bottom') && CSS.supports('position-try-fallbacks: flip-block'), 'position-area and position-try-fallbacks').to.equal(true);
  });

  it('auto: the engine places the layer, under the target with left edges aligned, and the hook writes no coordinate', () => {
    const { target, layer } = fixture(40, 20);
    const placed = anchor(layer, target, { positioning: 'auto' });
    placed.open();
    const t = rect(target);
    const l = rect(layer);
    near(l.top, t.top + t.height + 4, 'top');
    near(l.left, t.left, 'left');
    expect(engineDid(layer), `position-anchor "${layer.style.getPropertyValue('position-anchor')}", left "${layer.style.getPropertyValue('left')}"`).to.equal(true);
    // The keywords, in any order: engines serialize position-area in their own order ('span-x-end bottom' on some).
    expect(layer.style.getPropertyValue('position-area').split(' ').sort().join(' ')).to.equal('bottom span-x-end');
    expect(getComputedStyle(target).getPropertyValue('anchor-name'), 'the target carries the name').to.equal(layer.style.getPropertyValue('position-anchor'));
    expect(layer.hasAttribute('data-placement'), 'no data-placement on the CSS path').to.equal(false);
    placed.close();
  });

  it('close() puts back the layer\'s and the target\'s own inline values, and a sheet\'s anchor name is kept while open', () => {
    const { target, layer } = fixture(40, 20);
    const sheet = document.head.appendChild(document.createElement('style'));
    cleanup.push(() => sheet.remove());
    sheet.textContent = '.named { anchor-name: --page-own; }';
    target.classList.add('named');
    layer.style.setProperty('margin', '3px', 'important');
    const before = { layer: layer.getAttribute('style'), target: target.getAttribute('style') };
    const placed = anchor(layer, target, { positioning: 'auto' });
    placed.open();
    const names = getComputedStyle(target).getPropertyValue('anchor-name');
    expect(names.startsWith('--page-own, --vera-anchor-'), `the page's name first, then ours: ${names}`).to.equal(true);
    placed.close();
    expect(layer.getAttribute('style'), 'layer').to.equal(before.layer);
    expect(target.getAttribute('style'), 'target').to.equal(before.target);
    expect(getComputedStyle(target).getPropertyValue('anchor-name'), 'the page\'s own name is back alone').to.equal('--page-own');
  });

  it('two instances on one page take two names', () => {
    const a = fixture(40, 20);
    const b = fixture(300, 20);
    const one = anchor(a.layer, a.target, { positioning: 'auto' });
    const two = anchor(b.layer, b.target, { positioning: 'auto' });
    one.open();
    two.open();
    expect(a.layer.style.getPropertyValue('position-anchor')).to.not.equal(b.layer.style.getPropertyValue('position-anchor'));
    near(rect(b.layer).left, rect(b.target).left, 'the second layer is on its own target');
    one.close();
    two.close();
  });

  for (const order of ['the first opened closes first', 'the last opened closes first'])
    it(`two layers on one target, ${order}: the one still open keeps its name and its place, and the last close puts back the page's own`, () => {
      const { target, layer } = fixture(40, 200);
      const second = document.createElement('div');
      second.style.cssText = 'width: 60px; height: 40px;';
      document.body.append(second);
      cleanup.push(() => second.remove());
      const sheet = document.head.appendChild(document.createElement('style'));
      cleanup.push(() => sheet.remove());
      sheet.textContent = '.named { anchor-name: --page-own; }';
      target.classList.add('named');
      const before = target.getAttribute('style');
      const one = anchor(layer, target, { positioning: 'auto' });
      const two = anchor(second, target, { positioning: 'auto', placement: 'top-start' });
      one.open();
      two.open();
      const [first, last] = order.startsWith('the first') ? [one, two] : [two, one];
      const open = first === one ? second : layer;
      first.close();
      const names = getComputedStyle(target).getPropertyValue('anchor-name').split(', ');
      const kept = open.style.getPropertyValue('position-anchor');
      expect(names.includes(kept), `${kept} is still in "${names.join(', ')}"`).to.equal(true);
      expect(names.length, `the page's name and the open one's only: "${names.join(', ')}"`).to.equal(2);
      expect(names[0], "the page's name stays first").to.equal('--page-own');
      const t = rect(target);
      const l = rect(open);
      if (open === second) near(l.top + l.height, t.top - 4, 'the open layer is still above its target');
      else near(l.top, t.top + t.height + 4, 'the open layer is still below its target');
      near(l.left, t.left, 'and on its left edge');
      last.close();
      expect(target.getAttribute('style'), 'the target\'s own inline style is back').to.equal(before);
      expect(getComputedStyle(target).getPropertyValue('anchor-name'), "the page's own name is back alone").to.equal('--page-own');
    });

  for (const [why, closing] of [
    // Each with only the layers it needs: one more CSS layer open would hide a wrong decrement until the last close.
    ['a measured layer on the same target closes', 'measured'],
    ['another CSS layer on the same target is closed twice', 'twice'],
  ])
    it(`one CSS layer keeps its name when ${why}, and the last close still puts back the page's own`, () => {
      const { target, layer } = fixture(40, 200);
      const extra = () => {
        const el = document.createElement('div');
        el.style.cssText = 'width: 60px; height: 40px;';
        document.body.append(el);
        cleanup.push(() => el.remove());
        return el;
      };
      const sheet = document.head.appendChild(document.createElement('style'));
      cleanup.push(() => sheet.remove());
      sheet.textContent = '.named { anchor-name: --page-own; }';
      target.classList.add('named');
      const kept = anchor(layer, target, { positioning: 'auto' });
      const other = closing === 'measured' ? anchor(extra(), target, { positioning: 'measured' }) : anchor(extra(), target, { positioning: 'auto', placement: 'top-start' });
      kept.open();
      other.open();
      expect(engineDid(layer), 'CONTROL: the kept layer took the CSS path').to.equal(true);
      other.close();
      if (closing === 'twice') other.close();
      const name = layer.style.getPropertyValue('position-anchor');
      const names = getComputedStyle(target).getPropertyValue('anchor-name').split(', ');
      expect(names.includes(name), `${name} is still in "${names.join(', ')}"`).to.equal(true);
      near(rect(layer).top, rect(target).top + rect(target).height + 4, 'the kept layer is still below its target');
      kept.close();
      expect(getComputedStyle(target).getPropertyValue('anchor-name'), "the page's own name is back alone").to.equal('--page-own');
    });

  it("'auto' measures a target slotted into a component whose wrapper inside the shadow root has a transform (the flat tree)", () => {
    const host = document.createElement('div');
    document.body.append(host);
    cleanup.push(() => host.remove());
    host.attachShadow({ mode: 'open' }).innerHTML = '<div style="transform: translateX(0px)"><slot></slot></div>';
    const target = document.createElement('button');
    target.style.cssText = 'position: fixed; left: 40px; top: 20px; width: 100px; height: 30px; margin: 0;';
    host.append(target);
    const layer = document.createElement('div');
    layer.style.cssText = 'width: 120px; height: 80px;';
    document.body.append(layer);
    cleanup.push(() => layer.remove());
    const placed = anchor(layer, target, { positioning: 'auto' });
    placed.open();
    expect(engineDid(layer), "'auto' measured this open").to.equal(false);
    placed.close();
    // CONTROL: the same slot without the transform is handed to the engine.
    host.shadowRoot.firstElementChild.style.transform = '';
    placed.open();
    expect(engineDid(layer), 'CONTROL: no transform, the engine places it').to.equal(true);
    placed.close();
  });

  for (const [why, options, setup] of [
    ['squeeze', { squeeze: true }, () => {}],
    ['shift: false', { shift: false }, () => {}],
    ['flip: false', { flip: false }, () => {}],
    ['positioning: \'measured\'', { positioning: 'measured' }, () => {}],
    ['no positioning (the default, \'measured\')', {}, () => {}],
  ])
    it(`${why} measures: coordinates and data-placement are written`, () => {
      const { target, layer } = fixture(40, 20);
      setup();
      const placed = anchor(layer, target, options);
      placed.open();
      expect(engineDid(layer), 'not the CSS path').to.equal(false);
      expect(layer.getAttribute('data-placement')).to.equal('bottom');
      near(rect(layer).top, rect(target).top + 34, 'top');
      placed.close();
    });

  it('a target in another root measures (anchor names are tree-scoped), and lands on it', () => {
    const host = document.createElement('div');
    document.body.append(host);
    cleanup.push(() => host.remove());
    const root = host.attachShadow({ mode: 'open' });
    const target = document.createElement('button');
    target.style.cssText = 'position: fixed; left: 200px; top: 50px; width: 100px; height: 30px; margin: 0;';
    root.append(target);
    const layer = document.createElement('div');
    layer.style.cssText = 'width: 120px; height: 80px;';
    document.body.append(layer);
    cleanup.push(() => layer.remove());
    const placed = anchor(layer, target, { positioning: 'auto' });
    placed.open();
    expect(engineDid(layer), 'not the CSS path').to.equal(false);
    near(rect(layer).left, 200, 'left');
    near(rect(layer).top, 84, 'top');
    placed.close();
  });

  it('padding holds only when measured: at the right edge the CSS path reaches the viewport\'s edge (a listed difference)', () => {
    // The target wholly on screen (700 to 780 of 800): 'auto' hands it to the engine.
    const { target, layer } = fixture(innerWidth - 100, 20, 80);
    const measured = anchor(layer, target, { positioning: 'measured' });
    measured.open();
    const kept = rect(layer);
    measured.close();
    const engine = anchor(layer, target, { positioning: 'auto' });
    engine.open();
    const reached = rect(layer);
    engine.close();
    near(kept.left + kept.width, innerWidth - 8, 'CONTROL, measured: 8px from the edge');
    near(reached.left + reached.width, innerWidth, 'CSS: at the edge');
  });

  it("'auto' measures an open whose target runs past the viewport's edge: the layer is kept inside, padding and all", () => {
    const { target, layer } = fixture(innerWidth - 60, 20);
    const placed = anchor(layer, target, { positioning: 'auto' });
    placed.open();
    const at = rect(layer);
    expect(engineDid(layer), "'auto' measured this open").to.equal(false);
    near(at.left + at.width, innerWidth - 8, '8px from the edge');
    placed.close();
  });

  it("'css' with its target past the viewport's edge: Chromium and WebKit keep the layer on the target's edge, Firefox inside (a listed difference)", () => {
    const { target, layer } = fixture(innerWidth - 60, 20);
    const placed = anchor(layer, target, { positioning: 'css' });
    placed.open();
    const at = rect(layer);
    expect(engineDid(layer), "'css' let the engine place it").to.equal(true);
    const t = rect(target);
    if (ENGINE?.name === 'Firefox') near(at.left + at.width, innerWidth, 'Firefox: inside, at the edge');
    else near(at.left + at.width, t.left + t.width, `${ON}: on the target's edge, past the viewport`);
    placed.close();
  });
});

/** The differential: each geometry with both paths forced, compared on the layer's rect. */
const GEOMETRIES = [
  ['bottom-start', 40, 20, {}],
  ['bottom (centered)', 300, 200, { placement: 'bottom' }],
  ['bottom-end', 300, 200, { placement: 'bottom-end' }],
  ['top-start', 300, 200, { placement: 'top-start' }],
  ['top (centered)', 300, 200, { placement: 'top' }],
  ['start', 300, 200, { placement: 'start' }],
  ['end-start', 300, 200, { placement: 'end-start' }],
  ['start-end', 300, 200, { placement: 'start-end' }],
  ['flip to the top at the bottom edge', 40, -40, {}],
  ['flip to the end at the start edge', 10, 200, { placement: 'start' }],
  // On screen (700 to 780): past the edge the engines differ, which the 'css' row above pins.
  ['shift at the right edge', -100, 20, {}, 80],
  ['a larger offset', 300, 200, { offset: 12 }],
  ['size match on a wider target', 300, 200, { size: 'match' }, 200],
  ['right to left: start is the right edge', 300, 200, {}, 100, 'rtl'],
  ['right to left: start side is on the right', 300, 200, { placement: 'start' }, 100, 'rtl'],
];

describe('anchor, the differential: the CSS path against the measured path', () => {
  for (const [name, left, top, options, width = 100, dir = ''] of GEOMETRIES)
    it(`${name}: the same place within 1px`, () => {
      document.documentElement.dir = dir;
      cleanup.push(() => (document.documentElement.dir = ''));
      const { target, layer } = fixture(left < 0 ? innerWidth + left : left, top < 0 ? innerHeight + top : top, width);
      const read = (path) => {
        const placed = anchor(layer, target, { ...options, padding: 0, positioning: path === 'auto' ? 'css' : path });
        placed.open();
        const at = rect(layer);
        const css = engineDid(layer);
        placed.close();
        return { at, css };
      };
      const measured = read('measured');
      const engine = read('auto');
      expect(engine.css, "CONTROL: 'css' took the CSS path").to.equal(true);
      expect(measured.css, 'CONTROL: measured did not').to.equal(false);
      for (const key of ['left', 'top', 'width', 'height']) near(engine.at[key], measured.at[key], `${dir || 'ltr'} ${key}`);
    });
});
