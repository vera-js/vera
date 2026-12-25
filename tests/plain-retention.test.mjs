/**
 * **An element of the page's that a plain form served is let go when the page drops it** — measured by collection, in an isolated child process. A tag is told that it leaves the page; a marked
 * element taken out by a node around it is not, and what listens for it on the document or the window would keep it, and all that is in it, for as long as the page lives.
 *
 * The instrument is gc, alone in its own process (`--expose-gc`), as `menu-retention` does. Each container is made, served, used once and taken out by its section inside its own function, so no
 * local variable keeps it. jsdom's selector engine keeps what each selector last found, so it is made anew first. Then one more of each is made the same way and stays: it must live, and work. Controls besides: a section with no mark that had the focus and a press dies, and a planted one, held by a listener on the document as the fault
 * would hold it, stays.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { isProduction } from './dist.mjs';

/** `again`: with each file of ours through a minifier once more, its comments gone first, as an app's bundler writes it: a mark in a comment is honored by a minifier that reads our file itself, and never reaches one after a bundler. */
const child = (again = false) => JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', `
  import { readFileSync } from 'node:fs';
  import { registerHooks } from 'node:module';
  import { fileURLToPath } from 'node:url';
  import { minify_sync } from 'terser';
  const minified = [];
  if (${again}) registerHooks({
    load: (url, context, next) => {
      if (!/[/]packages[/].*[/]dist[/].*[.]min[.]js$/.test(url)) return next(url, context);
      const given = readFileSync(fileURLToPath(url), 'utf8');
      const bare = minify_sync(given, { module: true, compress: false, mangle: false, format: { comments: false, preserve_annotations: false } }).code;
      const source = minify_sync(bare, { module: true }).code;
      minified.push([url.slice(url.lastIndexOf('/') + 1), source !== given && !/__NOINLINE__/.test(bare)]);
      return { format: 'module', source, shortCircuit: true };
    },
  });
  const { CONTAINERS, containersPage, task } = await import('./tests/plain-containers.mjs');
  console.warn = () => {};
  console.error = () => {};
  /** What holds an element weakly in another way: the clock of the relative times, and the window for a shadow root. */
  const OTHERS = [
    { entry: 'relative-time/plain', markup: '<time datetime="' + new Date(Date.now() - 3e6).toISOString() + '" data-vera-relative-time>then</time>', list: 'time', use: (time, { adopt }) => (adopt(time.ownerDocument), /50/.test(time.textContent)) },
    {
      entry: 'range/plain',
      markup: '<p></p>',
      list: 'p',
      use: (host, { adopt }) => {
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML = '<input type="range" data-vera-range data-vera-unit="percent" value="40" aria-label="R">';
        adopt(root);
        return root.firstChild.hasAttribute('aria-valuetext');
      },
    },
  ];
  const { document, entries, serve } = await containersPage([...CONTAINERS, ...OTHERS]);
  const sectionOf = (markup) => {
    const section = document.createElement('section');
    section.innerHTML = markup;
    document.body.append(section);
    return section;
  };
  /** A refused form too: a line of ours stands beside its list. */
  const all = [
    ...CONTAINERS,
    ...OTHERS,
    {
      entry: 'refused',
      markup: '<form><ul data-vera-listbox aria-label="L"><li><label><input type="radio" name="x" required> a</label></li></ul></form>',
      list: 'form > ul',
      use: (list) => entries.get('listbox/plain').reportValidity(list) === false && list.nextElementSibling.hasAttribute('data-vera-listbox-error'),
    },
    /** Its suggestions stay in the page, and are watched there. */
    {
      entry: 'outlived',
      markup: '<div data-vera-combobox><label>C <input list="out"></label></div><datalist id="out"><option>Oslo</option></datalist>',
      list: 'div',
      use: async (box) => {
        document.body.append(box.nextElementSibling);
        const works = await CONTAINERS.find(({ entry }) => entry === 'combobox/plain').use(box);
        return works;
      },
    },
    { entry: 'unmarked', markup: '<b><button>a</button></b>', list: 'b', use: (list) => (list.firstChild.focus(), list.firstChild.click(), true) },
    { entry: 'planted', markup: '<i></i>', list: 'i', use: (list) => (document.addEventListener('formdata', () => list.isConnected), true) },
  ];
  /** One, from its markup to its last use. What is answered holds no node. */
  const once = async ({ entry, markup, list, use }, stays) => {
    const section = sectionOf(markup);
    serve();
    await task(40);
    const works = await use(section.querySelector(list), entries.get(entry));
    const ref = new WeakRef(section.querySelector(list));
    if (!stays) section.remove();
    return { works, ref };
  };
  const run = async (stays) => {
    const made = {};
    for (const each of all) made[each.entry] = await once(each, stays);
    return made;
  };
  /** Read before the second run: what that one sends the window would let the first go, as the next thing heard does. */
  const settle = async () => {
    await task(1200);
    empty();
    for (let i = 0; i < 8; i++) { global.gc(); await new Promise((r) => setTimeout(r, 1)); }
  };
  /** No engine does this; found by a heap snapshot's path to a menu that nothing of ours held. */
  const impl = document[Object.getOwnPropertySymbols(document).find(({ description }) => description === 'impl')];
  let cached = true;
  const empty = () => {
    cached &&= impl._nwsapi !== undefined;
    delete impl._nwsapi;
  };
  const alive = (made) => Object.keys(made).filter((name) => made[name].ref.deref() !== undefined);
  const dropped = await run(false);
  await settle();
  const lived = alive(dropped);
  const kept = await run(true);
  await settle();
  const again = {};
  for (const { entry, use } of CONTAINERS) again[entry] = await use(kept[entry].ref.deref(), entries.get(entry));
  const works = (made) => Object.keys(made).filter((name) => made[name].works === true);
  process.stdout.write(JSON.stringify({ minified, cached, used: [works(dropped), works(kept)], dropped: lived, kept: alive(kept), again: Object.keys(again).filter((name) => again[name] === true) }));
  process.exit(0);
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));

const holds = ({ cached, used, dropped, kept, again }) => {
  assert.equal(cached, true, "CONTROL: jsdom's selector engine is where the test empties it");
  assert.deepEqual(used.map(({ length }) => length), [27, 27], `CONTROL: each was served, and used: ${used}`);
  assert.equal(kept.length, 27, `CONTROL: what is in the page lives: ${kept}`);
  assert.deepEqual(dropped, ['planted'], 'alive of the dropped: the planted one alone');
  assert.equal(again.length, 21, `what stays still works after the collection: ${again}`);
};

test('every container the page dropped is collected; the ones that stay work on', () => holds(child()));

/** What keeps a listener apart from what it is weak about has to be in the code: a comment to our own minifier is gone from the file an app gets. */
test("and with our files minified again by an app's own build", { skip: !isProduction }, () => {
  const seen = child(true);
  assert.ok(seen.minified.filter(([name, changed]) => changed && /-plain/.test(name)).length >= 15, `CONTROL: they were: ${seen.minified.map(([name, changed]) => `${name} ${changed}`).join(', ')}`);
  holds(seen);
});
