/**
 * The query pack — `route`, `query`, `list`: state that lives in the URL, and lists that answer
 * to it.
 *
 * The claims worth testing are the ones a hand-rolled version gets wrong: that a shared LINK
 * reproduces what the sender saw (the URL beats the markup's seed), that a search box does not
 * fill the history stack, that a stale `page` in a link is clamped rather than showing a void,
 * and that a directive which both reads and writes state reaches a FIXED POINT instead of
 * spinning. The last one is the reason `list` compares before writing, and a test that only
 * checked the visible rows would never notice it.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/list' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'location', 'history', 'PopStateEvent']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, interactions, expressions, query, settled, rejections, stateOf } =
  await load('directives');
wireDirectives([expressions, interactions, query]);

const doc = dom.window.document;
const url = (path) => dom.window.history.replaceState({}, '', path);
const mount = async (html) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  doc.body.appendChild(host);
  await settled();
  return host;
};
const shown = (host) => [...host.querySelectorAll('li')].filter((li) => !li.hidden).map((li) => li.textContent);

const LIST = `
  <ul data-vd-list="{ items: 'li', search: 'q', facets: 'tag', page: 'page', size: 2, counts: 'counts' }">
    <li data-tag="fruit">apple</li>
    <li data-tag="fruit">banana</li>
    <li data-tag="tool">chisel</li>
    <li data-tag="tool">drill</li>
    <li data-tag="fruit">elderberry</li>
  </ul>`;

test('route publishes @route, and expressions read it', async () => {
  url('/list?tab=details#notes');
  const host = await mount(`
    <div data-vd-route>
      <b data-vd-text="@route.path"></b>
      <i data-vd-text="@route.query.tab"></i>
      <u data-vd-text="@route.hash"></u>
    </div>`);
  assert.equal(host.querySelector('b').textContent, '/list');
  assert.equal(host.querySelector('i').textContent, 'details', 'the query string is walkable');
  assert.equal(host.querySelector('u').textContent, 'notes');

  /** A navigation the pack did not cause still reaches it — popstate, or the router's own event. */
  url('/other?tab=summary');
  dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
  await settled();
  assert.equal(host.querySelector('b').textContent, '/other', 'republished on navigation');
  assert.equal(host.querySelector('i').textContent, 'summary');
  host.remove();
  await settled();
});

test('THE LINK WINS: a shared URL beats the markup seed', async () => {
  url('/list?q=ban&page=3');
  const host = await mount(`
    <div data-vd-state="{ q: '', page: 1 }" data-vd-query="q page">
      <b data-vd-text="q"></b><i data-vd-text="page"></i>
    </div>`);
  assert.equal(host.querySelector('b').textContent, 'ban', 'the URL replaced the seed');
  assert.equal(host.querySelector('i').textContent, '3', 'and numbers come back as numbers');
  const carrier = host.querySelector('[data-vd-state]');
  assert.equal(typeof stateOf(carrier).page, 'number', 'so arithmetic on page works');
  host.remove();
  await settled();
});

test('a state change writes the URL — and does NOT grow the history stack', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ q: '' }" data-vd-query="q">
      <input data-vd-sync="q" />
    </div>`);
  const depth = dom.window.history.length;
  const input = host.querySelector('input');
  for (const text of ['a', 'ap', 'app']) {
    input.value = text;
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    await settled();
  }
  assert.match(dom.window.location.search, /q=app/, 'the URL followed the box');
  assert.equal(dom.window.history.length, depth,
    'replaceState, not pushState — a search box must not make the back button useless');

  /** An emptied key leaves the URL rather than sitting there as `?q=`. */
  input.value = '';
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  await settled();
  assert.equal(dom.window.location.search, '', 'empty means absent — a clean link');
  host.remove();
  await settled();
});

test('list filters by search over item text, and by facet over data fields', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ q: '', tag: '', page: 1, counts: {} }">${LIST}</div>`);
  assert.deepEqual(shown(host), ['apple', 'banana'], 'page 1 of 5 at size 2');

  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).q = 'ber';
  await settled();
  assert.deepEqual(shown(host), ['elderberry'], 'text search matched one');

  stateOf(carrier).q = '';
  stateOf(carrier).tag = 'tool';
  await settled();
  assert.deepEqual(shown(host), ['chisel', 'drill'], 'the facet matched the data field');

  /** An unset facet is not a filter — the commonest mistake in hand-rolled versions. */
  stateOf(carrier).tag = '';
  await settled();
  assert.deepEqual(shown(host), ['apple', 'banana'], 'cleared facet restored everything (page 1)');
  host.remove();
  await settled();
});

test('counts come back as state, so the page renders its own results line and controls', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ q: '', tag: '', page: 1, counts: {} }">
      ${LIST}
      <b data-vd-text="counts.matched"></b>
      <i data-vd-text="counts.pages"></i>
      <button data-vd-on-click="{ page: page + 1 }" data-vd-show="page < counts.pages">next</button>
    </div>`);
  assert.equal(host.querySelector('b').textContent, '5', 'matched');
  assert.equal(host.querySelector('i').textContent, '3', 'pages at size 2');
  assert.equal(host.querySelector('button').hidden, false, 'next is offered on page 1');

  host.querySelector('button').click();
  await settled();
  assert.deepEqual(shown(host), ['chisel', 'drill'], 'the click paged forward');

  const carrier = host.querySelector('[data-vd-state]');
  stateOf(carrier).q = 'ber';
  await settled();
  assert.equal(host.querySelector('i').textContent, '1', 'a narrower search means fewer pages');
  assert.equal(host.querySelector('button').hidden, true, 'and next stops being offered');
  host.remove();
  await settled();
});

test('a stale page in a link is CLAMPED, never an empty void — and written back', async () => {
  url('/list?page=99');
  const host = await mount(`
    <div data-vd-state="{ q: '', tag: '', page: 1, counts: {} }" data-vd-query="page">${LIST}</div>`);
  assert.deepEqual(shown(host), ['elderberry'], 'page 99 of 3 showed the last page');
  const carrier = host.querySelector('[data-vd-state]');
  assert.equal(stateOf(carrier).page, 3, 'and the clamp was written back to state');
  assert.match(dom.window.location.search, /page=3/, 'so the URL agrees with what is on screen');
  host.remove();
  await settled();
});

test('THE FIXED POINT: a directive that reads and writes state settles instead of spinning', async () => {
  url('/list');
  const host = await mount(`<div data-vd-state="{ q: '', tag: '', page: 1, counts: {} }">${LIST}</div>`);
  const carrier = host.querySelector('[data-vd-state]');
  const first = stateOf(carrier).counts;

  /** Settle repeatedly: an unguarded write-on-every-run would keep re-running for ever, and the
   *  object identity would change on each pass. */
  for (let i = 0; i < 5; i++) await settled();
  assert.equal(stateOf(carrier).counts, first,
    'counts were written once and then left alone — the compare-before-write is load-bearing');
  assert.deepEqual(shown(host), ['apple', 'banana'], 'and the view is unchanged');
  host.remove();
  await settled();
});

test('items keep their own directives — list only hides, it never rebuilds', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ q: '', tag: '', page: 1, counts: {}, taps: 0 }">
      <ul data-vd-list="{ items: 'li', search: 'q', counts: 'counts' }">
        <li data-tag="fruit"><button data-vd-on-click="{ taps: taps + 1 }">apple</button></li>
        <li data-tag="tool">chisel</li>
      </ul>
      <b data-vd-text="taps"></b>
    </div>`);
  const carrier = host.querySelector('[data-vd-state]');
  host.querySelector('button').click();
  await settled();
  assert.equal(host.querySelector('b').textContent, '1', "the item's own handler works");

  stateOf(carrier).q = 'chis';
  await settled();
  stateOf(carrier).q = '';
  await settled();
  /** The element was hidden and shown again — the same node, never re-created, so its directive
   *  instance survived and no re-activation was needed. */
  host.querySelector('button').click();
  await settled();
  assert.equal(host.querySelector('b').textContent, '2', 'and still works after being filtered out and back');
  host.remove();
  await settled();
});

test('refusals: a list without an object, a query without keys', async () => {
  url('/list');
  const host = await mount(`
    <div data-vd-state="{ n: 0 }">
      <ul id="bad" data-vd-list="oops"></ul>
      <div id="empty" data-vd-query="  "></div>
    </div>`);
  assert.ok(rejections(host.querySelector('#bad')).some((r) => r.code === 'list-not-object'));
  assert.ok(rejections(host.querySelector('#empty')).some((r) => r.code === 'query-no-keys'));
  if (!isProduction) {
    assert.ok(rejections(host.querySelector('#empty')).some((r) => /one or more state keys/.test(r.message)));
  }
  host.remove();
  await settled();
});

/* ── the shop set: sort, ranges, multi-select ────────────────────────────────────────────── */

const SHOP = `
  <div data-vd-state="{ s: '', tag: '', price-min: '', price-max: '' }" data-shop>
    <ul data-vd-list="{ items: 'li', sort: 's', facets: 'tag', ranges: 'price' }">
      <li data-tag="fruit" data-price="3" data-title="banana">banana</li>
      <li data-tag="tool" data-price="12" data-title="chisel">chisel</li>
      <li data-tag="fruit" data-price="1.5" data-title="apple">apple</li>
      <li data-tag="tool" data-title="heirloom">heirloom</li>
    </ul>
  </div>`;

test('sort: state-driven, numeric-aware, and clearing it restores the server order', async () => {
  url('/shop');
  const host = await mount(SHOP);
  const state = stateOf(host.querySelector('[data-shop]'));

  state.s = 'price';
  await settled();
  assert.deepEqual(shown(host), ['apple', 'banana', 'chisel', 'heirloom'],
    'numeric ascending — 1.5 before 3 before 12, the priceless item last');

  state.s = 'price desc';
  await settled();
  assert.deepEqual(shown(host), ['chisel', 'banana', 'apple', 'heirloom'],
    'descending flips the compared, the missing attribute still sorts last');

  state.s = 'title';
  await settled();
  assert.deepEqual(shown(host), ['apple', 'banana', 'chisel', 'heirloom'], 'strings localeCompare');

  state.s = '';
  await settled();
  assert.deepEqual(shown(host), ['banana', 'chisel', 'apple', 'heirloom'],
    'clearing the sort RESTORES the server order — the last sort must not stick in the DOM');
  host.remove();
  await settled();
});

test('ranges: a double bound over data-price; unset bounds are unbounded', async () => {
  url('/shop');
  const host = await mount(SHOP);
  const state = stateOf(host.querySelector('[data-shop]'));

  state['price-min'] = 2;
  await settled();
  assert.deepEqual(shown(host).sort(), ['banana', 'chisel'],
    'min alone: apple (1.5) is out, and so is the item with NO price once a bound is active');

  state['price-max'] = 5;
  await settled();
  assert.deepEqual(shown(host), ['banana'], 'both bounds: only 3 sits inside [2, 5]');

  state['price-min'] = '';
  state['price-max'] = '';
  await settled();
  assert.equal(shown(host).length, 4, 'an unset bound is not a filter');
  host.remove();
  await settled();
});

test('an array facet is a multi-select: any listed value matches, empty is no filter', async () => {
  url('/shop');
  const host = await mount(SHOP);
  const state = stateOf(host.querySelector('[data-shop]'));

  state.tag = ['fruit'];
  await settled();
  assert.deepEqual(shown(host).sort(), ['apple', 'banana'], 'one value selected');

  state.tag = ['fruit', 'tool'];
  await settled();
  assert.equal(shown(host).length, 4, 'OR within the facet — any listed value matches');

  state.tag = [];
  await settled();
  assert.equal(shown(host).length, 4, 'an empty array, like an unset scalar, is not a filter');
  host.remove();
  await settled();
});

test('tokens: a facet whose attribute holds several values, any of them within it and all facets across', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ tag: '', level: '' }" data-shop>
      <ul data-vd-list="{ items: 'li', facets: 'level', tokens: 'tag' }">
        <li data-tag="fruit red" data-level="easy">apple</li>
        <li data-tag="  fruit
          yellow " data-level="hard">banana</li>
        <li data-tag="tool" data-level="easy">chisel</li>
        <li data-tag="redwood" data-level="easy">plank</li>
        <li data-level="easy">plain</li>
      </ul>
    </div>`);
  const state = stateOf(host.querySelector('[data-shop]'));
  assert.equal(shown(host).length, 5, 'an unset facet is not a filter');

  state.tag = 'red';
  await settled();
  assert.deepEqual(shown(host), ['apple'], 'one value, matched whole: redwood is not red');

  state.tag = 'yellow';
  await settled();
  assert.deepEqual(shown(host), ['banana'], 'spaces and line breaks around a value are not part of it');

  state.tag = ['red', 'tool'];
  await settled();
  assert.deepEqual(shown(host), ['apple', 'chisel'], 'two chosen: an item with either, as for a facet of one value');

  state.tag = 'fruit';
  state.level = 'hard';
  await settled();
  assert.deepEqual(shown(host), ['banana'], 'across facets an item meets them all');

  state.tag = [];
  state.level = '';
  await settled();
  assert.equal(shown(host).length, 5, 'an empty array is not a filter');
  host.remove();
  await settled();
});

test('a facet not named in tokens compares the whole attribute, spaces and all; one named in both is a tokens facet', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ tag: 'New York' }" data-shop>
      <ul data-vd-list="{ items: 'li', facets: 'tag' }"><li data-tag="New York">whole</li><li data-tag="York">part</li></ul>
      <ol data-vd-list="{ items: 'li', facets: 'tag', tokens: 'tag' }"><li data-tag="New York">whole</li><li data-tag="York">part</li></ol>
    </div>`);
  const lists = [host.querySelector('ul'), host.querySelector('ol')];
  assert.deepEqual(lists.map(shown), [['whole'], []], 'a chosen value with a space is one value, which no token is');

  stateOf(host.querySelector('[data-shop]')).tag = 'York';
  await settled();
  assert.deepEqual(lists.map(shown), [['part'], ['whole', 'part']]);
  host.remove();
  await settled();
});

test('checkbox groups write the array, and a shared ?tags= link restores it', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ tags: [] }" data-vd-query="tags">
      <input type="checkbox" value="fruit" data-vd-sync="tags">
      <input type="checkbox" value="tool" data-vd-sync="tags">
    </div>`);
  const [fruit, tool] = host.querySelectorAll('input');
  const change = (box, on) => {
    box.checked = on;
    box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  };
  change(fruit, true);
  change(tool, true);
  await settled();
  assert.match(dom.window.location.search, /tags=fruit&tags=tool/,
    'membership rides the URL as SORTED repeated params — the same shape a no-JS form submit emits');
  change(fruit, false);
  await settled();
  assert.deepEqual(stateOf(host.firstElementChild).tags, ['tool'], 'unchecking removes');
  host.remove();
  await settled();

  /** The other side of the link: the seed declares the SHAPE, the URL fills it. */
  url('/shop?tags=fruit,tool');
  const second = await mount(`
    <div data-vd-state="{ tags: [] }" data-vd-query="tags">
      <input type="checkbox" value="fruit" data-vd-sync="tags">
    </div>`);
  assert.deepEqual(stateOf(second.firstElementChild).tags, ['fruit', 'tool'],
    'an array seed comes back as an array');
  assert.equal(second.querySelector('input').checked, true, 'and the box shows it');
  second.remove();
  await settled();
});

test('radio groups are single choice; a multi select is the whole array', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ pick: 'b', sizes: ['s'] }">
      <input type="radio" name="p" value="a" data-vd-sync="pick">
      <input type="radio" name="p" value="b" data-vd-sync="pick">
      <select multiple data-vd-sync="sizes">
        <option value="s">small</option><option value="m">medium</option>
      </select>
    </div>`);
  const carrier = host.firstElementChild;
  const [a, b] = host.querySelectorAll('input');
  assert.equal(b.checked, true, 'state wins at activation — the seeded radio is checked');
  assert.equal(a.checked, false);

  a.checked = true;
  a.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  await settled();
  assert.equal(stateOf(carrier).pick, 'a', 'checking a radio writes its value');

  const select = host.querySelector('select');
  assert.equal(select.options[0].selected, true, 'the seeded array selected its option');
  select.options[1].selected = true;
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  await settled();
  assert.deepEqual(stateOf(carrier).sizes, ['s', 'm'], 'a multi select syncs the whole array');
  host.remove();
  await settled();
});

test('an array literal in the seed pre-selects — the other half of shape-from-seed', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ tags: ['fruit', 'tool'] }">
      <input type="checkbox" value="fruit" data-vd-sync="tags">
      <input type="checkbox" value="tool" data-vd-sync="tags">
      <input type="checkbox" value="other" data-vd-sync="tags">
    </div>`);
  assert.deepEqual([...host.querySelectorAll('input')].map((box) => box.checked), [true, true, false],
    'the seeded values arrive checked');
  host.remove();
  await settled();
});

test('the canonical write: sorted repeated params, and the []-declared comma corner', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ tag: [] }" data-vd-query="tag" data-canon>
      <b data-vd-text="tag"></b>
    </div>`);
  const state = stateOf(host.querySelector('[data-canon]'));

  /** Clicked z-then-a: equal filter SETS must be equal URLs — one cache key, one canonical page. */
  state.tag = ['zebra', 'alpha'];
  await settled();
  assert.equal(dom.window.location.search, '?tag=alpha&tag=zebra', 'entries write SORTED');

  /** The one in-band-ambiguous corner: a single entry carrying a comma declares its shape. */
  state.tag = ['y,z'];
  await settled();
  assert.match(dom.window.location.search, /tag%5B%5D=y%2Cz|tag\[\]=y%2Cz/,
    'a lone comma-carrying entry writes the [] form, so it cannot read back as legacy comma-join');

  /** And clearing removes BOTH spellings. */
  state.tag = [];
  await settled();
  assert.equal(dom.window.location.search, '', 'empty deletes the plain and [] params alike');

  /**
   * **EMPTY ENTRIES ARE DROPPED, and DUPLICATES COLLAPSE — sorting alone does not make equal sets
   * equal URLs.** Measured before the fix: `['b','a','a']` wrote `?tag=a&tag=a&tag=b` while
   * `['a','b']` wrote `?tag=a&tag=b`, so one filter SET produced two URLs and two cache keys —
   * which is exactly what this test's own first assertion claims it prevents. And `['x','']` wrote
   * `?tag=&tag=x`, an empty entry in a shared link, in the one place the "empty means absent" rule
   * did not reach.
   */
  state.tag = ['x', ''];
  await settled();
  assert.equal(dom.window.location.search, '?tag=x', 'an empty entry is dropped, not written blank');

  state.tag = ['b', 'a', 'a'];
  await settled();
  const fromDuplicates = dom.window.location.search;
  state.tag = ['a', 'b'];
  await settled();
  assert.equal(fromDuplicates, dom.window.location.search,
    'a set written with duplicates gives the SAME url as the set without them');
  assert.equal(fromDuplicates, '?tag=a&tag=b', 'and that url is the canonical one');

  state.tag = ['', '', ''];
  await settled();
  assert.equal(dom.window.location.search, '', 'all-empty is the same as no array at all');

  /**
   * The comma corner survives de-duplication: two identical comma-carrying entries are ONE value,
   * so it must still take the `[]` spelling rather than falling through to the repeated form and
   * being split on read. This is why the collapse happens BEFORE the single-entry check.
   */
  state.tag = ['y,z', 'y,z'];
  await settled();
  assert.match(dom.window.location.search, /tag%5B%5D=y%2Cz|tag\[\]=y%2Cz/,
    'duplicates of a comma-carrying entry collapse to one, and keep the [] form');

  host.remove();
  await settled();
});

test('readers are liberal: repeated params and the []-suffixed PHP form both seed an array', async () => {
  /** A link written by the OTHER engine (conventions Law 1): entries declared repeated are
   *  never comma-split — there the commas are the value's own. */
  url('/shop?tag[]=x&tag[]=y%2Cz');
  const a = await mount(`
    <div data-vd-state="{ tag: [] }" data-vd-query="tag" data-lib1>
      <b data-vd-text="tag"></b>
    </div>`);
  assert.deepEqual(stateOf(a.querySelector('[data-lib1]')).tag, ['x', 'y,z'],
    'the [] form seeds the array, commas intact');
  a.remove();
  await settled();

  url('/shop?tag=a&tag=b');
  const b = await mount(`
    <div data-vd-state="{ tag: [] }" data-vd-query="tag" data-lib2>
      <b data-vd-text="tag"></b>
    </div>`);
  assert.deepEqual(stateOf(b.querySelector('[data-lib2]')).tag, ['a', 'b'],
    'plain repeated params seed the array too');
  b.remove();
  await settled();
});

test('a facet value containing a comma survives the URL round trip', async () => {
  url('/shop');
  const host = await mount(`
    <div data-vd-state="{ tags: [] }" data-vd-query="tags">
      <input type="checkbox" value="a,b" data-vd-sync="tags">
      <input type="checkbox" value="plain" data-vd-sync="tags">
    </div>`);
  const [comma, plain] = host.querySelectorAll('input');
  for (const box of [comma, plain]) {
    box.checked = true;
    box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  }
  await settled();
  const link = dom.window.location.search;
  host.remove();
  await settled();

  /** Open the link fresh: the entry's own comma must not read as a separator. */
  url(`/shop${link}`);
  const second = await mount(`
    <div data-vd-state="{ tags: [] }" data-vd-query="tags">
      <input type="checkbox" value="a,b" data-vd-sync="tags">
    </div>`);
  assert.deepEqual(stateOf(second.firstElementChild).tags, ['a,b', 'plain'],
    'two entries came back, not three');
  assert.equal(second.querySelector('input').checked, true);
  second.remove();
  await settled();
});

test('animate: true — the platform FLIP fires for DISCRETE changes and never for typing', async () => {
  url('/shop');
  /** A stub startViewTransition: jsdom has none, so the test provides the platform. */
  let transitions = 0;
  let namedDuringCallback = 0;
  dom.window.document.startViewTransition = (callback) => {
    transitions++;
    const host2 = dom.window.document.querySelector('[data-shop2]');
    namedDuringCallback = [...host2.querySelectorAll('li')]
      .filter((li) => li.style.getPropertyValue('view-transition-name')).length;
    callback();
    return { finished: Promise.resolve() };
  };
  const host = await mount(`
    <div data-vd-state="{ s: '', q: '' }" data-shop2>
      <ul data-vd-list="{ items: 'li', sort: 's', search: 'q', animate: true }">
        <li data-price="3">b</li><li data-price="1">a</li><li data-price="2">c</li>
      </ul>
    </div>`);
  const state = stateOf(host.querySelector('[data-shop2]'));

  state.s = 'price';
  await settled();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(transitions, 1, 'a SORT is discrete: one transition');
  assert.ok(namedDuringCallback > 0, 'movers carried transient view-transition-names');
  assert.deepEqual(shown(host), ['a', 'c', 'b'], 'and the reorder landed through the async commit');
  assert.equal([...host.querySelectorAll('li')].filter((li) => li.style.getPropertyValue('view-transition-name')).length,
    0, 'names cleared after finished — transient, measured clean');

  state.q = 'a';
  await settled();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(transitions, 1, 'TYPING never animates — the per-keystroke global transition is the jank omni measured');
  assert.deepEqual(shown(host), ['a'], 'the filter still applied, instantly');

  delete dom.window.document.startViewTransition;
  host.remove();
  await settled();
});

test('animate: true — the FIRST apply is establishment and never animates (URL-restore shape)', async () => {
  url('/shop');
  let transitions = 0;
  dom.window.document.startViewTransition = (callback) => {
    transitions++;
    callback();
    return { finished: Promise.resolve() };
  };
  /** State born already divergent from server markup — what a shared ?s=price link produces:
   *  the first apply must SETTLE the page instantly, not animate it into itself. */
  const host = await mount(`
    <div data-vd-state="{ s: 'price' }" data-shop3>
      <ul data-vd-list="{ items: 'li', sort: 's', animate: true }">
        <li data-price="3">b</li><li data-price="1">a</li><li data-price="2">c</li>
      </ul>
    </div>`);
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(shown(host), ['a', 'c', 'b'], 'the restored sort landed');
  assert.equal(transitions, 0, 'a page load is not an interaction — first apply commits instantly');

  stateOf(host.querySelector('[data-shop3]')).s = '';
  await settled();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(transitions, 1, 'the SECOND discrete change is a response, and animates');

  delete dom.window.document.startViewTransition;
  host.remove();
  await settled();
});

test("the async-commit scope pin: a DEFERRED transition callback breaks nothing (omni's trap)", async () => {
  url('/shop');
  /** The platform defers the mutation callback — directive scope is long gone when it runs.
   *  Omni's programs broke exactly here; ours must not, because commit closes over plain data. */
  /**
   * The deferral is the TEST's to release, not a timer's (2026-10-09): a 60 ms timeout and a fixed 120 ms
   * sleep flaked under a loaded full suite — `settled()` could outlast 60 ms (the commit already landed) or 120 ms could
   * fall short. Now: assert "not yet", release, await the transition's own `finished`.
   */
  let release;
  let finished;
  dom.window.document.startViewTransition = (callback) => {
    finished = new Promise((resolve) => { release = () => { callback(); resolve(); }; });
    return { finished };
  };
  const host = await mount(`
    <div data-vd-state="{ s: '', c: {} }" data-shop3>
      <ul data-vd-list="{ items: 'li', sort: 's', counts: 'c', animate: true }">
        <li data-price="2">x</li><li data-price="1">y</li>
      </ul>
      <b data-vd-text="c.matched"></b>
    </div>`);
  const state = stateOf(host.querySelector('[data-shop3]'));
  state.s = 'price';
  await settled();
  assert.equal(host.querySelector('b').textContent, '2',
    'counts wrote SYNCHRONOUSLY — state never waits on the transition');
  assert.equal(typeof release, 'function', 'CONTROL: the change asked for a transition');
  assert.deepEqual(shown(host), ['x', 'y'], 'DOM not yet committed (deferred until released)');
  release();
  await finished;
  assert.deepEqual(shown(host), ['y', 'x'], 'the deferred commit landed, no scope needed');
  assert.equal(rejections().filter((r) => r.code === 'directive-threw').length, 0, 'nothing threw');
  delete dom.window.document.startViewTransition;
  host.remove();
  await settled();
});

test('a superseded commit is a no-op: the stale transition callback cannot clobber a newer sort', async () => {
  url('/shop');
  /** VT1's callback is DEFERRED; a second (instant) change lands first. The stale callback
   *  must not re-apply its old arrays — the live shrink-and-regrow bug on quick toggles. */
  let deferred = null;
  let calls = 0;
  dom.window.document.startViewTransition = (callback) => {
    calls++;
    if (calls === 1) {
      let done;
      const finished = new Promise((resolve) => { done = resolve; });
      deferred = () => { callback(); done(); };
      return { finished };
    }
    callback();
    return { finished: Promise.resolve() };
  };
  const host = await mount(`
    <div data-vd-state="{ s: '' }" data-shop4>
      <ul data-vd-list="{ items: 'li', sort: 's', animate: true }">
        <li data-price="2">x</li><li data-price="1">y</li><li data-price="3">z</li>
      </ul>
    </div>`);
  const state = stateOf(host.querySelector('[data-shop4]'));
  state.s = 'price';           /* VT1 — its commit is DEFERRED */
  await settled();
  state.s = 'price desc';      /* lands while VT1 is in flight → guard commits INSTANTLY */
  await settled();
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(shown(host), ['z', 'x', 'y'], 'the newer sort owns the DOM');
  deferred();                  /* the stale callback finally runs */
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(shown(host), ['z', 'x', 'y'],
    'and the stale callback changed NOTHING — superseded commits are no-ops');
  delete dom.window.document.startViewTransition;
  host.remove();
  await settled();
});

/**
 * **The seed declares the type, and the URL is rewritten from state — so a guess corrupts links.**
 *
 * PROBE 3's find. The scalar read used to take anything `Number.isFinite` accepted, whatever the
 * seed said, while the array branch beside it read the seed to learn its shape. Because the writer
 * does `params.set(key, String(value))`, the guess did not stay in state: it REWROTE THE URL, on
 * load, with no interaction. `?zip=02134` arrived, became `2134`, and the address bar — and every
 * subsequent request — carried a value nobody sent.
 *
 * Every case below is a string `Number` accepts and cannot give back: a zero-padded ZIP or SKU, an
 * id past `MAX_SAFE_INTEGER`, a version like `1.10`.
 */
test('a string-declared key keeps what the URL sent, character for character', async () => {
  const survived = [];
  const corrupted = [];
  for (const value of ['02134', '0012345', '9007199254740993', '1.10', '42', 'abc', 'x-1']) {
    url(`/list?zip=${value}`);
    const host = await mount(`<div data-vd-state="{ zip: '' }" data-vd-query="zip"></div>`);
    const seeded = stateOf(host.firstElementChild)?.zip;
    const rewritten = dom.window.location.search.replace('?zip=', '');
    (seeded === value && rewritten === value ? survived : corrupted)
      .push(`${JSON.stringify(value)} -> state ${JSON.stringify(seeded)}, url ${JSON.stringify(rewritten)}`);
    host.remove();
  }
  assert.ok(survived.length > 0, 'NON-ZERO CONTROL: nothing was read, so nothing was checked');
  assert.deepEqual(corrupted, [],
    `\n  a shared link arrived as one value and became another:\n    ${corrupted.join('\n    ')}\n`);
});

test('a number-declared key still coerces, and a junk value falls back to the seed', async () => {
  for (const [value, expected] of [['3', 3], ['1.5', 1.5], ['abc', 1], ['', 1]]) {
    url(`/list?n=${value}`);
    const host = await mount(`<div data-vd-state="{ n: 1 }" data-vd-query="n"></div>`);
    assert.equal(stateOf(host.firstElementChild)?.n, expected, `?n=${JSON.stringify(value)}`);
    assert.equal(typeof stateOf(host.firstElementChild)?.n, 'number', `?n=${JSON.stringify(value)} stays a number`);
    host.remove();
  }
});

test('with no informative seed, a number is taken only when it round-trips', async () => {
  for (const [value, expected] of [['3', 3], ['02134', '02134'], ['1e3', '1e3'], ['-0', '-0']]) {
    url(`/list?u=${value}`);
    const host = await mount(`<div data-vd-state="{ other: 1 }" data-vd-query="u"></div>`);
    assert.deepEqual(stateOf(host.firstElementChild)?.u, expected, `?u=${JSON.stringify(value)}`);
    host.remove();
  }
});

test('@route.query has NO PROTOTYPE, so a link cannot name its way into one', async () => {
  /**
   * **The keys here are a visitor's to choose**, which puts the carrier's prototype on the attack
   * surface. On a `{}` carrier the absence test `out[key] === undefined` reads INHERITED members, so
   * a parameter named after one collides with it. Measured against a real URL before the fix:
   *
   *     ?toString=a     `@route.query.toString` became `[native toString, 'a']`, and this exact
   *                     binding RENDERED "function toString() { [native code] },a" into the page
   *     ?__proto__=x    the carrier's PROTOTYPE was replaced by an array (`.length` 2)
   *
   * A null-prototype carrier ends it: nothing is inherited, so `prev` is `undefined` exactly when
   * the key is absent, and `__proto__` becomes an ordinary own key that sets no prototype.
   *
   * Odd names are KEPT rather than refused — a link's parameter names are the visitor's, and on this
   * carrier they reach nothing. Walking them is separately impossible: the expression tier refuses
   * `__proto__`, `constructor` and `prototype` as path SEGMENTS, asserted below.
   */
  const shown = async (search, expr) => {
    url(search);
    const host = await mount(`<div data-vd-route></div><b data-vd-text="${expr}"></b>`);
    const text = host.querySelector('b').textContent;
    host.remove();
    await settled();
    return text;
  };

  /** CONTROLS FIRST: ordinary keys must still work, or every assertion below is vacuous. */
  assert.equal(await shown('/list?tab=a', '@route.query.tab'), 'a', 'a plain key reads');
  assert.equal(await shown('/list?tag=a&tag=b', '@route.query.tag'), 'a,b', 'a repeated key is an array');

  /** The inherited-member collisions: data now, not the prototype's member. */
  assert.equal(await shown('/list?toString=a', '@route.query.toString'), 'a',
    'a parameter named `toString` is its own value — no native function reaches the page');
  assert.equal(await shown('/list?valueOf=v', '@route.query.valueOf'), 'v',
    'and the same for any other Object.prototype member');
  assert.equal(await shown('/list?hasOwnProperty=h', '@route.query.hasOwnProperty'), 'h');

  /** `?__proto__=x` sets no prototype: the carrier stays empty of inherited members. */
  assert.equal(await shown('/list?__proto__=x', '@route.query.length'), '',
    'no array prototype was installed by a crafted link');
  assert.equal(await shown('/list?__proto__=x&tab=ok', '@route.query.tab'), 'ok',
    'and an ordinary key beside it is unaffected');

  /** The grammar declines to WALK the dangerous spellings, independently of the carrier. */
  const before = rejections().length;
  await shown('/list?constructor=x', '@route.query.constructor');
  assert.ok(rejections().slice(before).some((r) => r.code === 'name-forbidden'),
    '`constructor` is refused as a path segment, whatever the carrier holds');
});

test('A SEEDED VALUE IS DECODED ONCE, because URLSearchParams already did it', async () => {
  /**
   * `params.getAll(key)` returns DECODED values, so the comma branch's extra `decodeURIComponent`
   * was a second decode. Measured before the fix, through the engine:
   *
   *     ?tag=100%25        THREW `URIError: URI malformed` — caught as `directive-threw`, so the
   *                        state stayed `[]` and the page was silently unfiltered
   *     ?tag=50%25%20off   the same
   *     ?tag=a%252Cb       `["a","b"]` — the author's literal `%2C` decoded twice into a separator
   *
   * A shared link carrying a filter value like "100%" was enough to do it. The repeated branch never
   * decoded, so the two halves of this reader disagreed with each other as well.
   *
   * **A percent-encoded comma is still a separator, and that is the documented ambiguity rather
   * than fallout from this fix**: once `URLSearchParams` has decoded, `%2C` and `,` are the same
   * character. The `[]` spelling exists for a value that must keep its own comma, and is asserted
   * here beside it.
   */
  const seeded = async (search) => {
    url(search);
    const host = await mount(`<div data-vd-state="{ tag: [] }" data-vd-query="tag" data-dec></div>`);
    const value = stateOf(host.querySelector('[data-dec]')).tag;
    host.remove();
    await settled();
    return value;
  };

  /** CONTROLS FIRST: the three shapes that already worked must keep working. */
  assert.deepEqual(await seeded('/list?tag=a,b'), ['a', 'b'], 'the legacy comma form still splits');
  assert.deepEqual(await seeded('/list?tag[]=y%2Cz'), ['y,z'], 'the declared-repeated form keeps its comma');
  assert.deepEqual(await seeded('/list?tag=y&tag=z'), ['y', 'z'], 'plain repeated params still read');

  /** The crashes. A percent sign is an ordinary character in a filter value. */
  assert.deepEqual(await seeded('/list?tag=100%25'), ['100%'], 'a lone percent no longer throws');
  assert.deepEqual(await seeded('/list?tag=50%25%20off'), ['50% off'], 'nor a percent with a space');

  /** The silent corruption: a literal %2C must stay literal. */
  assert.deepEqual(await seeded('/list?tag=a%252Cb'), ['a%2Cb'],
    'an encoded percent-two-C stays the author\'s text, rather than decoding into a separator');

  /** Both together, which is the shape that exercises split and percent at once. */
  assert.deepEqual(await seeded('/list?tag=a%2Cb%25c'), ['a', 'b%c'],
    'a decoded comma separates and a percent survives in the same value');
});
