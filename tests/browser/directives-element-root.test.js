/**
 * **An activated element serves what is in it, and nothing else of its tree.** In a shadow root nobody activated, a node that
 * leaves the activated element is still on the page and under the same root, so only the element's own observer can stop it.
 * Real engines: they also deliver the records of a change made under a moved parent after the move, which jsdom does not.
 * The node twin is `tests/directives-element-root.test.mjs`.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, activate, deactivate, settled, untrusted } from '../../packages/directives/dist/development/vera-directives.js';

/** What is set up now, by element, and every setup and teardown in order. */
const live = new Map();
let log = [];
wireDirectives([
  untrusted,
  {
    name: 'element-root',
    value: 'literal',
    setup: (el) => {
      const line = `${el.id}=${el.getAttribute('data-vd-element-root')}`;
      const key = {};
      live.set(key, line);
      log.push(`+${line}`);
      return () => {
        live.delete(key);
        log.push(`-${line}`);
      };
    },
  },
]);

const item = (id) => `<p id="${id}" data-vd-element-root="1"></p>`;
let host;
let made;
/** A tree with two activated boxes and a place nothing serves. `tree`: a shadow root nobody activated, or the document. */
const start = async (html, { inDocument = false } = {}) => {
  host = document.body.appendChild(document.createElement('div'));
  const tree = inDocument ? host : host.attachShadow({ mode: 'open' });
  const [A, B, out, p] = Array.from({ length: 4 }, () => document.createElement('div'));
  tree.append(A, B, out);
  p.innerHTML = html;
  A.append(p);
  activate(A);
  activate(B);
  made = [A, B];
  await settled();
  const at = { A, B, out, p, x: p.querySelector('#x') };
  log = [];
  return at;
};
const now = () => [...live.values()].sort();
afterEach(async () => {
  for (const box of made) deactivate(box);
  host.remove();
  await settled();
  /** Cleared, not asserted: a hook that fails stops the file, and each row is to fail by itself. */
  live.clear();
});

it('moved out it stops, moved back it starts, and moved within nothing restarts', async () => {
  const { A, out, p, x } = await start(item('x'));
  expect(now(), 'CONTROL: live in the box').to.deep.equal(['x=1']);
  A.append(p);
  p.append(document.createElement('i'), x);
  await settled();
  expect(log, 'within the box').to.deep.equal([]);
  out.append(p);
  await settled();
  expect(log).to.deep.equal(['-x=1']);
  A.append(p);
  await settled();
  expect(log).to.deep.equal(['-x=1', '+x=1']);
  out.append(p);
  await settled();
  p.remove();
  await settled();
  expect(log, 'out, then off the page: stopped once').to.deep.equal(['-x=1', '+x=1', '-x=1']);
});

it('out and back in one task: nothing restarts', async () => {
  const { A, out, p } = await start(item('x'));
  out.append(p);
  A.append(p);
  await settled();
  expect(log).to.deep.equal([]);
});

it('moved to another activated element it keeps running, and stops when it leaves that one', async () => {
  const { B, out, p } = await start(item('x'));
  B.append(p);
  await settled();
  expect(log).to.deep.equal([]);
  out.append(p);
  await settled();
  expect(log).to.deep.equal(['-x=1']);
});

it('an activated element inside what moves out keeps its own running, and the rest stops', async () => {
  const { A, out, p } = await start(`${item('x')}<section>${item('y')}</section>`);
  const inner = p.querySelector('section');
  activate(inner);
  made.push(inner);
  out.append(p);
  await settled();
  expect(log).to.deep.equal(['-x=1']);
  expect(now()).to.deep.equal(['y=1']);
  A.append(p);
  await settled();
  expect(log).to.deep.equal(['-x=1', '+x=1']);
});

it('CONTROL: in the document, which is active, the same move restarts nothing', async () => {
  const { out, p } = await start(item('x'), { inDocument: true });
  out.append(p);
  await settled();
  expect(log).to.deep.equal([]);
  expect(now()).to.deep.equal(['x=1']);
});

/** [what happens, the markup, the change, what is then live once] */
for (const [what, html, change, reads] of [
  ['a value written', item('x'), ({ x }) => x.setAttribute('data-vd-element-root', '2'), ['x=2']],
  ['a marker lifted', `<div data-vd-untrusted>${item('x')}</div>`, ({ p }) => p.firstElementChild.removeAttribute('data-vd-untrusted'), ['x=1']],
  ['a child reordered', item('x') + item('y'), ({ p, x }) => p.insertBefore(p.lastElementChild, x), ['x=1', 'y=1']],
  ['a child added', '<b id="x"></b>', ({ p }) => p.insertAdjacentHTML('beforeend', item('z')), ['z=1']],
  ['an attribute removed', item('x'), ({ x }) => x.removeAttribute('data-vd-element-root'), []],
]) {
  it(`CONTROL: ${what}, and it stays: live once each`, async () => {
    const at = await start(html);
    change(at);
    await settled();
    expect(now()).to.deep.equal(reads);
  });
  for (const [order, swap] of [['then', false], ['after', true]])
    for (const [where, to, left] of [['out of the box: nothing is live, nothing was set up', 'out', []], ['to another box: live once each, with the value it has', 'B', reads]])
      it(`${what}, ${order} a move ${where}`, async () => {
        const at = await start(html);
        const move = () => at[to].append(at.p);
        for (const step of swap ? [move, change] : [change, move]) step(at);
        await settled();
        expect(now()).to.deep.equal(left);
        if (to === 'out') expect(log.filter((line) => line.startsWith('+'))).to.deep.equal([]);
      });
}
