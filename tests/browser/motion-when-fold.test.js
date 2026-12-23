/**
 * The when-fold's two browser claims — the ones only a real cascade can prove.
 *
 * 1. THE POSTER CHILD: a server-rendered page's gate BEHAVES with no motion JavaScript wired at
 *    all — renderMotion emits, the class toggles, the transition runs. The first emission that
 *    behaves rather than merely showing an end state.
 * 2. THE SPECIFICITY ROW (omni's corpus ask): :where() neutralizes a wild author selector —
 *    #id.class[attr] inside the gate still lands 0-2-0, proven by an ordinary 0-3-0 author rule
 *    BEATING the folded active rule (if the selector leaked, 1-1-1 inside would win instead).
 */
import { expect } from '@esm-bundle/chai';
import { renderMotion } from '../../packages/motion/dist/development/vera-motion-ssr.js';
import { until } from './until.js';

const frame = () => new Promise((r) => requestAnimationFrame(r));

it('a folded gate behaves with NO wiring: server CSS + a class toggle = the transition', async () => {
  const host = document.createElement('div');
  host.innerHTML = `<div id="fold" data-vd-motion="{ keyframes: { opacity: '0% 0.2, 100% 0.9' }, when: '.lit', play: 0.25 }">x</div>`;
  document.body.appendChild(host);
  const report = renderMotion(document, {});
  expect(report.rendered, 'the CONTROL: the server rendered it').to.equal(1);
  /** NOTHING is wired. The page has emitted CSS and markup, and that must be enough. */
  const el = host.querySelector('#fold');
  await frame();
  expect(getComputedStyle(el).filter, 'base paints from server CSS alone').to.match(/opacity\(0\.2\)/);

  el.classList.add('lit');
  /** Waits for the end state rather than a time: a loaded machine starts the 250 ms transition late. */
  await until(() => /opacity\(0\.9\)/.test(getComputedStyle(el).filter), 'the lit end state', 5000);
  expect(getComputedStyle(el).filter, 'the class alone drove the transition — zero JS involved')
    .to.match(/opacity\(0\.9\)/);

  el.classList.remove('lit');
  await until(() => /opacity\(0\.2\)/.test(getComputedStyle(el).filter), 'the unlit end state', 5000);
  expect(getComputedStyle(el).filter, 'and reverses the same way').to.match(/opacity\(0\.2\)/);
  host.remove();
});

it(':where() keeps a wild gate at 0-2-0 — an ordinary three-class author rule outranks it', async () => {
  const authored = document.createElement('style');
  authored.textContent = '.a.b.c { filter: opacity(0.33); }';
  document.head.appendChild(authored);
  const host = document.createElement('div');
  /** The sentinel: the same gate with no author rule against it, which must reach its active value. Once it has, the
   *  wild gate has had the same time to win, so reading it then shows an absence rather than an early read. */
  host.innerHTML = `<div id="wild" class="a b c" data-vd-motion="{ keyframes: { opacity: '0% 0.1, 100% 1' }, when: '#wild.a[data-k]', play: 0.1 }">x</div>` +
    `<div id="tame" class="a" data-vd-motion="{ keyframes: { opacity: '0% 0.1, 100% 1' }, when: '#tame.a[data-k]', play: 0.1 }">x</div>`;
  document.body.appendChild(host);
  renderMotion(document, {});
  const el = host.querySelector('#wild');
  const tame = host.querySelector('#tame');
  el.setAttribute('data-k', '');
  tame.setAttribute('data-k', '');
  await until(() => /opacity\(1\)/.test(getComputedStyle(tame).filter), 'CONTROL: the unopposed twin gate reached its active value', 5000);
  /** Gate matches (#wild.a[data-k]) — if its specificity leaked through :where(), the active
   *  rule would be 1-2-1 + 0-2-0 and beat the author's 0-3-0. It must not. */
  expect(getComputedStyle(el).filter, 'the author rule wins — the gate carried ZERO specificity')
    .to.match(/opacity\(0\.33\)/);
  authored.remove();
  host.remove();
});

/** jsdom's selector parser refuses a comment, so the legal forms are read here: what a real engine accepts is never refused, and what a selector leaves open is. */
it('a `when` a browser accepts is kept, a comment included; one that leaves something open is refused', async () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const gate = (id, selector) => {
    const el = document.createElement('div');
    el.id = id;
    el.setAttribute('data-vd-motion', `{ keyframes: { opacity: '0% 0.2, 100% 0.9' }, play: 0.1, when: '${selector}' }`);
    host.append(el);
    return el;
  };
  const kept = [
    gate('k1', '#k1 /* note */'), gate('k2', ':is(#k2, .zz)'), gate('k3', '#k3[data-q="a;b{c}"]'), gate('k4', '#k4:not(.zz)'), gate('k5', '#k5[data-q="x<y"]'),
    /** A `<` already written as an escape, and an escaped backslash before one: each is the same string after the server's escape. */
    gate('k6', '#k6[data-q="x\\<y"]'), gate('k7', '#k7[data-q="x\\\\<y"]'),
  ];
  kept[2].dataset.q = 'a;b{c}';
  kept[4].dataset.q = 'x<y';
  kept[5].dataset.q = 'x<y';
  kept[6].dataset.q = 'x\\<y';
  const refused = ['#r1 /*', ':is(#r1', '[data-q="a', '#r3:hover:is(.zz'].map((selector, i) => gate(`r${i}`, selector));
  for (const el of refused) { try { document.createDocumentFragment().querySelector(el.getAttribute('data-vd-motion').split("when: '")[1].slice(0, -3)); } catch { throw new Error(`CONTROL: the engine accepts ${el.id}`); } }
  const report = renderMotion(document, { diagnostics: false });
  await frame();
  for (const el of kept) await until(() => /opacity\(0\.9\)/.test(getComputedStyle(el).filter), `${el.id}: its selector matches`, 5000);
  expect(report.problems.filter((p) => p.code === 'motion-setting-selector').length, 'each open selector is refused by name').to.equal(refused.length);
  host.remove();
});
