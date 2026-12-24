/**
 * **<vera-avatar> in jsdom, through the built bundle, both builds**: the initials and the hue of a name, the fallback
 * coming and going with the picture's events, who speaks the name, the author's nodes kept, hydration over the
 * server's markup, and the development warnings. jsdom loads no picture, so its events are dispatched here; a picture
 * that really loads or fails, the paint and the contrast are the browser rows'.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { HUES, hueOf, initialsOf } from '../packages/components/avatar/src/avatar/initials.ts';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = dom.window[key];
after(() => dom.window.close());
const said = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(avatar-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/avatar');

/** Past the observer's microtask and the development check's task. */
const settle = async () => {
  for (let i = 0; i < 2; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  flush();
};
const mount = async (markup) => {
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return document.querySelector('vera-avatar');
};
const fallbackOf = (avatar) => avatar.querySelector('[data-vera-part="fallback"]');
const spoken = (node) => ({ role: node.getAttribute('role'), label: node.getAttribute('aria-label'), hidden: node.getAttribute('aria-hidden') });
const fire = async (img, type) => {
  img.dispatchEvent(new dom.window.Event(type));
  await settle();
};
const codes = () => said.map((line) => /\(([a-z-]+)\)'?$/.exec(line.trim())?.[1] ?? line);

test('initials: first and last word, one for one word, one for a script without case, whole grapheme clusters', () => {
  const rows = {
    'Ada Lovelace': 'AL',
    'Ada King Lovelace': 'AL',
    '  Ada   Lovelace ': 'AL',
    Madonna: 'M',
    'bell hooks': 'bh',
    'Ada Lovelace (she/her)': 'AL',
    '“Ada” —Lovelace': 'AL',
    'Team 7': 'T7',
    'Élodie Œuvrard': 'ÉŒ',
    'élodie x': 'éx',
    'x̣̂a y': 'x̣̂y',
    'Лев Толстой': 'ЛТ',
    '山田 太郎': '山',
    김민준: '김',
    'محمد علي': 'م',
    'राम शर्मा': 'रा',
    '👩‍👩‍👧 🎉': '👩‍👩‍👧',
    '👋 Ada': 'A',
    '': '',
    '   ': '',
  };
  for (const [name, initials] of Object.entries(rows)) assert.equal(initialsOf(name), initials, JSON.stringify(name));
});

test('initials without Intl.Segmenter: a letter keeps its marks, and a pair of code units is never split', () => {
  const own = Object.getOwnPropertyDescriptor(Intl, 'Segmenter');
  assert.equal(initialsOf('👩‍👩‍👧'), '👩‍👩‍👧', 'CONTROL: with the segmenter, the whole family');
  delete Intl.Segmenter;
  try {
    assert.equal(initialsOf('x̣̂a'), 'x̣̂');
    assert.equal(initialsOf('👩‍👩‍👧'), '👩', 'one whole code point');
  } finally {
    Object.defineProperty(Intl, 'Segmenter', own);
  }
});

test('the hue: the same for one name however it is spaced or composed, and names spread over every hue', () => {
  assert.equal(hueOf(' Élodie '), hueOf('Élodie'));
  const counts = new Array(HUES).fill(0);
  for (let i = 0; i < 1200; i++) counts[hueOf(`Person ${i} of ${(i * 7919) % 1201}`)] += 1;
  assert.equal(counts.reduce((sum, n) => sum + n), 1200, 'CONTROL: every name has a hue in range');
  for (const n of counts) assert.ok(n > 40 && n < 200, `about 100 each: ${counts}`);
  assert.ok(new Set(['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson'].map(hueOf)).size > 1);
});

test('no picture: the initials, one image named once; a name that changes is followed; none is a person, hidden', async () => {
  const avatar = await mount('<vera-avatar name="Ada Lovelace"></vera-avatar>');
  assert.equal(fallbackOf(avatar).textContent, 'AL');
  assert.deepEqual(spoken(fallbackOf(avatar)), { role: 'img', label: 'Ada Lovelace', hidden: null });
  assert.equal(fallbackOf(avatar).getAttribute('data-vera-avatar-fallback'), String(hueOf('Ada Lovelace')));
  avatar.setAttribute('name', 'Grace Hopper');
  await settle();
  assert.equal(fallbackOf(avatar).textContent, 'GH');
  assert.equal(fallbackOf(avatar).getAttribute('aria-label'), 'Grace Hopper');
  avatar.removeAttribute('name');
  await settle();
  assert.ok(fallbackOf(avatar).querySelector('svg'));
  assert.deepEqual(spoken(fallbackOf(avatar)), { role: null, label: null, hidden: 'true' });
  assert.equal(fallbackOf(avatar).getAttribute('data-vera-avatar-fallback'), '');
  assert.deepEqual(said, []);
});

test('fallback-delay: a picture still loading after the delay has the fallback over it, gone when it loads; a new source waits again (CONTROL: without it, none while loading)', async () => {
  const plain = await mount('<vera-avatar><img src="/a.png" alt="Ada Lovelace"></vera-avatar>');
  await new Promise((resolve) => setTimeout(resolve, 120));
  await settle();
  assert.equal(fallbackOf(plain), null, 'CONTROL: no delay, nothing while loading');
  const avatar = await mount('<vera-avatar fallback-delay="80"><img src="/a.png" alt="Ada Lovelace"></vera-avatar>');
  const img = avatar.querySelector('img');
  assert.equal(fallbackOf(avatar), null, 'before the delay');
  await new Promise((resolve) => setTimeout(resolve, 120));
  await settle();
  assert.equal(fallbackOf(avatar)?.textContent, 'AL', 'after it');
  assert.equal(fallbackOf(avatar).getAttribute('aria-hidden'), 'true', 'the alt speaks');
  assert.equal(img.getAttribute('data-vera-avatar'), 'loading', 'still loading');
  await fire(img, 'load');
  assert.equal(fallbackOf(avatar), null, 'loaded');
  img.setAttribute('src', '/b.png');
  await settle();
  assert.equal(fallbackOf(avatar), null, 'a new source waits again');
  await new Promise((resolve) => setTimeout(resolve, 120));
  await settle();
  assert.equal(fallbackOf(avatar)?.textContent, 'AL');
  avatar.remove();
  plain.remove();
});

test("a picture's life: nothing over it while it loads, the initials when it fails, gone when it loads, and the <img> is the author's throughout", async () => {
  const avatar = await mount('<vera-avatar><img src="/a.png" alt="Ada Lovelace" class="mine"></vera-avatar>');
  const img = avatar.querySelector('img');
  assert.equal(img.getAttribute('data-vera-avatar'), 'loading');
  assert.equal(fallbackOf(avatar), null, 'loading: no initials flash');
  await fire(img, 'error');
  assert.equal(img.getAttribute('data-vera-avatar'), 'failed');
  assert.equal(fallbackOf(avatar).textContent, 'AL', 'initials from the alt');
  assert.deepEqual(spoken(fallbackOf(avatar)), { role: null, label: null, hidden: 'true' }, 'the alt already speaks');
  img.setAttribute('alt', 'Grace Hopper');
  await settle();
  assert.equal(fallbackOf(avatar).textContent, 'GH', 'an alt that changes is followed, and the picture is still failed');
  img.setAttribute('src', '/b.png');
  await settle();
  assert.equal(img.getAttribute('data-vera-avatar'), 'loading', 'a new src is a new try');
  await fire(img, 'load');
  assert.equal(img.getAttribute('data-vera-avatar'), 'loaded');
  assert.equal(fallbackOf(avatar), null);
  img.setAttribute('alt', 'Ada');
  await settle();
  assert.equal(img.getAttribute('data-vera-avatar'), 'loaded', 'an alt is not a new try');
  img.removeAttribute('src');
  await settle();
  assert.ok(fallbackOf(avatar), 'a src taken away fires no event, and the initials show');
  assert.equal(avatar.querySelector('img'), img, 'the same node');
  img.remove();
  await settle();
  assert.equal(img.outerHTML, '<img alt="Ada" class="mine">', 'released to what the author wrote');
  assert.deepEqual(said.filter((line) => !line.includes('avatar-no-name')), []);
});

test('the picture\'s mark is written once a state: the fallback coming and an alt changing write it no more (CONTROL: a new state does)', async () => {
  const avatar = await mount('<vera-avatar><img src="/a.png" alt="Ada Lovelace"></vera-avatar>');
  const img = avatar.querySelector('img');
  await fire(img, 'error');
  const written = [];
  const watch = new MutationObserver((records) => written.push(...records.map(({ attributeName }) => attributeName)));
  watch.observe(img, { attributes: true, attributeFilter: ['data-vera-avatar'] });
  img.setAttribute('alt', 'Grace Hopper');
  await settle();
  assert.equal(fallbackOf(avatar).textContent, 'GH', 'CONTROL: the fallback was drawn again');
  assert.deepEqual(written.splice(0), [], 'failed, still');
  img.setAttribute('src', '/b.png');
  await settle();
  watch.disconnect();
  assert.deepEqual(written, ['data-vera-avatar'], 'CONTROL: loading');
});

test('who speaks: name wins for the initials, the alt for the voice; alt="" is decoration and stays silent; no alt at all leaves it to the fallback', async () => {
  const failed = async (markup) => {
    const avatar = await mount(markup);
    await fire(avatar.querySelector('img'), 'error');
    return fallbackOf(avatar);
  };
  const both = await failed('<vera-avatar name="Ada Lovelace"><img src="/a.png" alt="Portrait of Ada"></vera-avatar>');
  assert.equal(both.textContent, 'AL');
  assert.deepEqual(spoken(both), { role: null, label: null, hidden: 'true' });
  const decorative = await failed('<vera-avatar name="Ada Lovelace"><img src="/a.png" alt=""></vera-avatar>');
  assert.equal(decorative.textContent, 'AL');
  assert.deepEqual(spoken(decorative), { role: null, label: null, hidden: 'true' });
  const mute = await failed('<vera-avatar name="Ada Lovelace"><img src="/a.png"></vera-avatar>');
  assert.deepEqual(spoken(mute), { role: 'img', label: 'Ada Lovelace', hidden: null });
});

test('which <img>: inside a <picture> yes; inside the status or another custom element no; one that arrives later is served, and the swapped one released', async () => {
  const avatar = await mount(
    '<vera-avatar name="Ada"><span data-vera-part="status"><img src="/dot.png" alt="Online"></span><x-other><img src="/x.png" alt="x"></x-other></vera-avatar>',
  );
  assert.equal(avatar.querySelectorAll('img[data-vera-avatar]').length, 0);
  assert.ok(fallbackOf(avatar), 'CONTROL: no picture of its own, so the initials');
  avatar.insertAdjacentHTML('afterbegin', '<picture><source srcset="/a.webp"><img alt="Ada"></picture>');
  /** jsdom reads no <picture>, so it calls an <img> with no src complete; an engine is still loading the source's. */
  const first = avatar.querySelector('picture img');
  Object.defineProperty(first, 'complete', { value: false });
  await settle();
  assert.equal(first.getAttribute('data-vera-avatar'), 'loading', "its <picture>'s source is something to load");
  assert.equal(fallbackOf(avatar), null);
  const second = document.createElement('img');
  second.alt = 'Ada';
  second.src = '/b.png';
  first.replaceWith(second);
  await settle();
  assert.equal(first.hasAttribute('data-vera-avatar'), false);
  assert.equal(second.getAttribute('data-vera-avatar'), 'loading');
  await fire(first, 'error');
  assert.equal(fallbackOf(avatar), null, "the old picture's event is not heard");
});

test("hostile names are text: no element and no handler beyond the fallback's own", async () => {
  for (const name of ['"><img src=x onerror=alert(1)>', '<script>alert(1)</script>', '{label}{count}', '‮<b>x']) {
    const avatar = await mount('<vera-avatar></vera-avatar>');
    avatar.setAttribute('name', name);
    await settle();
    assert.equal(avatar.querySelectorAll('*').length, 1, avatar.innerHTML);
    assert.equal(fallbackOf(avatar).getAttribute('aria-label'), name.trim());
  }
});

test('development says: no name and no picture, an <img> with no alt, a status with no word; aria-hidden quiets all three', async () => {
  await mount('<vera-avatar></vera-avatar>');
  assert.deepEqual(codes(), isProduction ? [] : ['avatar-no-name']);
  if (!isProduction) assert.match(said[0], /^\[vera\] /);
  await mount('<vera-avatar name="Ada"><img src="/a.png"></vera-avatar>');
  assert.deepEqual(codes(), isProduction ? [] : ['avatar-no-alt']);
  await mount('<vera-avatar name="Ada"><span data-vera-part="status"></span></vera-avatar>');
  assert.deepEqual(codes(), isProduction ? [] : ['avatar-status-silent']);
  await mount('<vera-avatar aria-hidden="true"><img src="/a.png"><span data-vera-part="status"></span></vera-avatar><vera-avatar aria-hidden="true"></vera-avatar>');
  assert.deepEqual(codes(), []);
  await mount('<vera-avatar><img src="/a.png" alt=""><span data-vera-part="status">Online</span></vera-avatar>');
  assert.deepEqual(codes(), [], 'CONTROL: the correct markup says nothing');
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<span data-vera-avatar/);
});
