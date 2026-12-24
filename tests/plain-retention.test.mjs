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

const child = () => JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', `
  import { CONTAINERS, containersPage, task } from './tests/plain-containers.mjs';
  console.warn = () => {};
  console.error = () => {};
  const { document, entries, serve } = await containersPage();
  const sectionOf = (markup) => {
    const section = document.createElement('section');
    section.innerHTML = markup;
    document.body.append(section);
    return section;
  };
  /** A refused form too: a line of ours stands beside its list. */
  const all = [
    ...CONTAINERS,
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
  process.stdout.write(JSON.stringify({ cached, used: [works(dropped), works(kept)], dropped: lived, kept: alive(kept), again: Object.keys(again).filter((name) => again[name] === true) }));
  process.exit(0);
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));

test('every container the page dropped is collected; the ones that stay work on', () => {
  const { cached, used, dropped, kept, again } = child();
  assert.equal(cached, true, "CONTROL: jsdom's selector engine is where the test empties it");
  assert.deepEqual(used.map(({ length }) => length), [20, 20], `CONTROL: each was served, and used: ${used}`);
  assert.equal(kept.length, 20, `CONTROL: what is in the page lives: ${kept}`);
  assert.deepEqual(dropped, ['planted'], 'alive of the dropped: the planted one alone');
  assert.equal(again.length, 16, `what stays still works after the collection: ${again}`);
});
