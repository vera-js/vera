/**
 * THE MONEY TEST — one <vera-select>, both modes. In light mode, with @verajs/renderer/slots
 * wired, a user's slotted trigger is captured, distributed, and wired with the SAME handlers and
 * ARIA as the built-in one — with ZERO changes to the component beyond its assignedElements()
 * reads becoming slotted() (which answers in either mode). This is the whole point of the light-
 * slots project: one component version, four corners.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window','document','HTMLElement','customElements','CSSStyleSheet','Node','Element','DocumentFragment','requestAnimationFrame','cancelAnimationFrame','Event','CustomEvent','KeyboardEvent','MouseEvent','FormData','MutationObserver','Comment','Text'])
  globalThis[key] = dom.window[key];

const { wire } = await load('core');
const { renderer } = await load('renderer');
const { styles } = await load('styles');
const { slots, slotted } = await load('renderer/slots');
const { hydration } = await load('renderer/hydration');
const { hydrateSlots } = await load('renderer/hydrate-slots');
/**
 * The app opts into light-DOM slots — and hydrates, because one row below serves the component and hydrates it: a page
 * that does not hydrate server markup either re-renders it or, holding light content, leaves it as served
 * (`hydration-unwired`). Client-made instances carry no light-tree statement and render on the client as before.
 */
wire([renderer, styles, slots, hydration, hydrateSlots]);

await load('vera-components/select');
const frame = () => new Promise((r) => dom.window.requestAnimationFrame(r));
const OPTS = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }];

test('light + user-slotted trigger: captured, distributed, wired — zero component change', async () => {
  const el = dom.window.document.createElement('vera-select');
  el.setAttribute('light', '');
  el.setAttribute('aria-label', 'Flavor');
  const trigger = dom.window.document.createElement('button');
  trigger.setAttribute('slot', 'trigger');
  trigger.className = 'my-page-trigger';
  const value = dom.window.document.createElement('span');
  value.setAttribute('slot', 'value');
  value.textContent = 'Pick…';
  trigger.append(value);
  el.append(trigger);
  dom.window.document.body.append(el);
  el.options = OPTS;
  await frame();

  // no shadow root (light mode); a slot with content steps out of the page, one with none stays, showing its
  // fallback (Brian, 2026-10-02) — the trigger slot, which the user filled, is gone
  assert.equal(el.shadowRoot, null, 'light mode');
  assert.equal(el.querySelector('slot[name="trigger"]'), null, 'the filled slot stepped out; its content stands in its place');

  // the user's own button was distributed into the trigger position AND wired by the component
  const wired = el.querySelector('.my-page-trigger');
  assert.ok(wired, 'the page trigger is in the rendered tree');
  assert.equal(wired, trigger, 'and it is the SAME node the user supplied (identity kept)');
  assert.equal(wired.getAttribute('role'), 'combobox', 'wired with combobox ARIA, like the built-in trigger');
  assert.equal(wired.getAttribute('aria-haspopup'), 'listbox');

  // it drives the same behavior: clicking opens the menu
  wired.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  await frame();
  assert.equal(el.querySelector('[part="menu"]').getAttribute('data-state'), 'open', 'the slotted trigger opens the menu');

  // pick commits and the slotted value node is stamped (nested [slot=value] inside the trigger)
  el.querySelector('[part="option"]').click();
  await frame();
  assert.equal(el.value, 'a', 'a pick through the slotted trigger commits');
  assert.equal(value.getAttribute('data-label'), 'Alpha', 'the nested slotted value node is stamped, its children untouched');
  assert.equal(value.textContent, 'Pick…', 'you slot it, you own it');
  el.remove();
});

test('the SAME markup in SHADOW mode also works (native slots) — one component, both corners', async () => {
  const el = dom.window.document.createElement('vera-select'); // no light attr = shadow
  el.setAttribute('aria-label', 'Flavor');
  const trigger = dom.window.document.createElement('button');
  trigger.setAttribute('slot', 'trigger');
  trigger.className = 'shadow-trigger';
  el.append(trigger);
  /**
   * jsdom has no `adoptedStyleSheets`, so `styles` writes a `<style>` into the fresh shadow root before its first render
   * — and hydration, wired here, took that for server output and warned a fallback on a page no server rendered.
   */
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  try {
    dom.window.document.body.append(el);
    el.options = OPTS;
    await frame();
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(said, [], 'a client-made shadow root is rendered, not hydrated — no fallback warning');
  assert.ok(el.shadowRoot, 'shadow mode');
  assert.equal(trigger.getAttribute('role'), 'combobox', 'the slotted trigger wired via native assignment + slotted()');
  trigger.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  await frame();
  assert.equal(el.shadowRoot.querySelector('[part="menu"]').getAttribute('data-state'), 'open');
  el.remove();
});

/**
 * **Same behavior is not the same PLACE.** The test above proves the slotted trigger is wired in
 * both modes — role stamped, click opens the menu — and every one of those assertions would still
 * pass if light mode distributed the node to the wrong position entirely, because none of them
 * looks at where it ended up. A trigger that works but renders in the wrong part of the component
 * is a defect nothing else here can see.
 *
 * The oracle is the platform: in shadow mode the trigger's `<slot>` sits at the top level of the
 * shadow root (`parentElement` is null — a DocumentFragment is not an element), so the light-mode
 * equivalent is a direct child of the host. Depth from the render root is the comparable quantity,
 * and asserting it against the shadow answer rather than against a hard-coded `0` means the day
 * the component nests its trigger, this test follows it instead of failing.
 */
test('the slotted trigger lands at the same DEPTH in both modes, measured against the platform', async () => {
  /** Depth of a node below the render root — the host in light mode, the shadow root in shadow. */
  const depthBelow = (node, root) => {
    let depth = 0;
    for (let parent = node.parentNode; parent !== null && parent !== root; parent = parent.parentNode) depth++;
    return depth;
  };
  const build = async (light) => {
    const el = dom.window.document.createElement('vera-select');
    if (light) el.setAttribute('light', '');
    el.setAttribute('aria-label', 'Flavor');
    const trigger = dom.window.document.createElement('button');
    trigger.setAttribute('slot', 'trigger');
    el.append(trigger);
    dom.window.document.body.append(el);
    el.options = OPTS;
    await frame();
    return { el, trigger };
  };

  const shadow = await build(false);
  const nativeSlot = shadow.trigger.assignedSlot;
  assert.ok(nativeSlot, 'CONTROL: the platform assigned it, so there is an oracle to compare against');
  /** The slot stands where the content renders, so the slot's depth IS the content's depth. */
  const want = depthBelow(nativeSlot, shadow.el.shadowRoot);

  const light = await build(true);
  assert.deepEqual(slotted(light.el, 'trigger'), [light.trigger], 'CONTROL: light mode assigned it too');
  assert.equal(depthBelow(light.trigger, light.el), want,
    'light distribution put the trigger somewhere the platform would not have');

  shadow.el.remove();
  light.el.remove();
});

/**
 * **Replacing a slotted trigger, live, in LIGHT mode.** This is the case the component could not
 * handle here until `<slot>` bindings started working in light DOM: `vera-select` keeps itself in
 * step through `@slotchange` on each of its slots, which fired only in shadow mode, so a light-mode
 * app that swapped its trigger was left with an unwired one — no role, no ARIA, no keyboard.
 *
 * The component was not changed for this. It already bound `@slotchange`; the event simply reaches
 * it now.
 */
test('light: swapping the slotted trigger re-wires it, and removing it restores the built-in one', async () => {
  const el = dom.window.document.createElement('vera-select');
  el.setAttribute('light', '');
  el.setAttribute('aria-label', 'Flavor');
  const first = dom.window.document.createElement('button');
  first.setAttribute('slot', 'trigger');
  first.textContent = 'FIRST';
  el.append(first);
  dom.window.document.body.append(el);
  el.options = OPTS;
  await frame();
  await frame();

  const wiring = (node) => ({
    role: node?.getAttribute('role'),
    haspopup: node?.getAttribute('aria-haspopup'),
  });
  assert.deepEqual(wiring(el.querySelector('button')), { role: 'combobox', haspopup: 'listbox' },
    'CONTROL: the first slotted trigger is wired');

  /** Swap it for a different element entirely. */
  const second = dom.window.document.createElement('button');
  second.setAttribute('slot', 'trigger');
  second.textContent = 'SECOND';
  first.remove();
  el.append(second);
  await frame();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await frame();

  assert.equal(el.querySelector('button'), second, 'the new trigger is the one on screen');
  assert.deepEqual(wiring(second), { role: 'combobox', haspopup: 'listbox' },
    'and it was wired — this is what did not happen before slot bindings worked in light mode');

  /** It is not merely decorated: it drives the component. */
  second.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  await frame();
  await frame();
  assert.ok(el.querySelector('[role="listbox"]'), 'the replaced trigger opens the listbox');
  assert.equal(second.getAttribute('aria-expanded'), 'true');

  /** Remove it, and the component's OWN trigger comes back — a <div role="combobox">, not a button. */
  second.remove();
  await frame();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await frame();
  const built = el.querySelector('[role="combobox"]');
  assert.ok(built, 'the fallback trigger returned');
  assert.equal(built.localName, 'div', "the component's own trigger, not the user's");
  assert.equal(el.querySelector('button'), null, 'and nothing of the user\'s is left behind');
  assert.equal(built.getAttribute('aria-haspopup'), 'listbox', 'wired like any other');
  el.remove();
});

/**
 * **Two light-mode selects on one page must not share ids.** A shadow root is its own id scope; a
 * LIGHT host's ids land in the page document beside every other component's. Both instances wrote
 * `id="listbox"` and `id="opt-0"`, so the second one's `aria-controls` and `aria-activedescendant`
 * resolved to the FIRST one's listbox and options — every light-mode select after the first pointed
 * a screen reader at another widget, and nothing failed.
 *
 * Two instances is the smallest case that can show it, which is why one instance passed everything.
 */
test('light: two selects on a page keep their ARIA pointing at their own parts', async () => {
  const made = [];
  for (let index = 0; index < 2; index++) {
    const el = dom.window.document.createElement('vera-select');
    el.setAttribute('light', '');
    el.setAttribute('aria-label', `S${index}`);
    dom.window.document.body.append(el);
    el.options = OPTS;
    made.push(el);
  }
  await frame();
  await frame();

  /** Open both, so each renders its listbox and options into the page. */
  for (const el of made) {
    el.querySelector('[role="combobox"]').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    await frame();
    await frame();
  }
  assert.equal(made[1].querySelectorAll('[role="option"]').length, OPTS.length,
    'CONTROL: the second select really did render its own options');

  /** No id may appear twice anywhere in the document. */
  const ids = [...dom.window.document.querySelectorAll('[id]')].map((node) => node.id);
  const duplicated = ids.filter((id, at) => ids.indexOf(id) !== at);
  assert.deepEqual([...new Set(duplicated)], [], 'two instances wrote the same id');

  /** And every ARIA id reference resolves INSIDE the component that wrote it. */
  for (const el of made)
    for (const attribute of ['aria-controls', 'aria-activedescendant'])
      for (const node of el.querySelectorAll(`[${attribute}]`)) {
        const id = node.getAttribute(attribute);
        const target = dom.window.document.getElementById(id);
        assert.ok(target, `${attribute}="${id}" points at nothing`);
        assert.ok(el.contains(target),
          `${attribute}="${id}" resolves to another component's element — the reader is sent elsewhere`);
      }
  for (const el of made) el.remove();
});

/**
 * **HTML-authored options AND a slotted trigger, together.** Both are supported, and in light mode
 * they collided: seeding options from `<option>` children cleared the host wholesale, which took
 * the slotted trigger with it. The same markup worked in shadow mode, so the component looked
 * correct anywhere anyone was likely to test it.
 *
 * Only the nodes the parse actually claimed are removed now. The comparison is the point — identical
 * markup, both modes, same result.
 */
test('light: authored options do not eat a slotted trigger', async () => {
  const readings = {};
  for (const mode of ['light', 'shadow']) {
    const el = dom.window.document.createElement('vera-select');
    if (mode === 'light') el.setAttribute('light', '');
    el.setAttribute('aria-label', 'Flavor');
    el.innerHTML =
      '<option value="a">Alpha</option><option value="b" selected>Beta</option>' +
      '<button slot="trigger" class="mine">MY TRIGGER</button>';
    dom.window.document.body.append(el);
    await frame();
    await frame();

    const trigger = el.querySelector('button.mine');
    readings[mode] = {
      options: el.options.length,
      seeded: el.value?.value ?? el.value,
      triggerKept: trigger !== null,
      triggerWired: trigger?.getAttribute('role') ?? null,
      slotted: slotted(el, 'trigger').length,
      /** The authored <option>s must NOT be left showing as stray text. */
      strayOptions: el.querySelectorAll('option').length,
    };
    el.remove();
  }

  assert.equal(readings.shadow.triggerKept, true, 'CONTROL: shadow mode keeps the slotted trigger');
  assert.equal(readings.light.triggerKept, true, 'and light mode must not eat it');
  assert.equal(readings.light.triggerWired, 'combobox', 'the slotted trigger is wired, not merely present');
  assert.equal(readings.light.slotted, 1, 'and it is in the capture map');
  assert.equal(readings.light.options, 2, 'while the authored options still seeded the list');
  assert.equal(readings.light.strayOptions, 0, 'and were consumed, not left as stray visible text');
});

/**
 * **The server's ids do NOT have to match the client's.**
 *
 * Ids are scoped per instance with a counter — `vs1`, `vs2` — rather than a random value. The
 * counter is the library's one, which the server restarts at each render, so every page serves the
 * same ids; a client has usually minted others before it hydrates, so its next ids are not those.
 *
 * That turns out to be fine, and this pins WHY, because the reasoning is not obvious and a future
 * change to random ids would break it silently. These ids are only ever referenced from inside the
 * same component — `aria-controls` pointing at that instance's own listbox — so what matters is
 * that each side is internally consistent, not that they match each other. Attributes are not
 * compared structurally during adoption either, so the client simply commits its own values over
 * the server's without a mismatch.
 */
/** A light-mode select as the server serves its third page, slots wired: with the children given, or none. */
const servedLight = async (children) => {
  const { execFileSync } = await import('node:child_process');
  const script = `
    import { renderToString } from '@verajs/ssr';
    import { wire } from '@verajs/core';
    const { styles } = await import('@verajs/styles');
    const { slots } = await import('@verajs/renderer/slots');
    wire([styles, slots]);
    const page = () => renderToString(process.getBuiltinModule('node:url').pathToFileURL(process.cwd() + '/tests/fixtures/ssr/select-ssr.js'), {
      tag: 'vera-select', attributes: { light: '', 'aria-label': 'Flavor' }${children === undefined ? '' : `, children: ${JSON.stringify(children)}`} });
    await page(); await page();
    process.stdout.write((await page()).html);`;
  return execFileSync(process.execPath, ['--conditions', 'development', '--input-type=module', '-e', script], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  });
};

/** Served with no option of its own: what this row is about is the ids, and a select that holds options is the row after it. */
test('a served page whose ids are not the client\'s next ones still hydrates cleanly', async () => {
  const serverHtml = await servedLight();

  const prefixes = (markup) => [
    ...new Set([...markup.matchAll(/(?:id|aria-controls)="(vs\d+)-/g)].map(([, prefix]) => prefix)),
  ];
  /** The third page serves the first page's ids: the server restarts the counter at each render. */
  const served = prefixes(serverHtml);
  assert.deepEqual(served, ['vs1'], 'CONTROL: one prefix on the page, the same on every page');
  assert.ok(globalThis[Symbol.for('vera.uid')].n >= 1, 'CONTROL: the client has minted ids already, so its next one is not vs1');

  const holder = dom.window.document.createElement('div');
  holder.innerHTML = serverHtml;
  const servedTrigger = holder.querySelector('[role="combobox"]');
  assert.ok(servedTrigger, 'CONTROL: the server rendered the built-in trigger');
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  try {
    dom.window.document.body.append(holder);
    await frame();
    await frame();
  } finally {
    console.warn = warn;
  }
  const element = holder.querySelector('vera-select');
  assert.deepEqual(said, [], 'hydrated without a fallback');
  assert.equal(element.querySelector('[role="combobox"]'), servedTrigger, 'ADOPTED: the server\'s trigger is the live one');

  const after = prefixes(element.outerHTML);
  assert.equal(after.length, 1, 'the client settled on exactly one prefix for this instance');
  assert.notDeepEqual(after, served,
    'and it is the client\'s own, not the one the server happened to be up to');
  const trigger = element.querySelector('[role="combobox"]');
  assert.match(trigger.getAttribute('aria-controls'), /^vs\d+-listbox$/,
    'and the reference is still well formed');
  assert.ok(trigger.getAttribute('aria-controls').startsWith(after[0]),
    'pointing at THIS instance — internal consistency is the property that matters, not agreement');
  holder.remove();
});

/**
 * **A light-mode select that holds `<option>`s is served with its list, and the client does not take that up.** The
 * server's select reads its options as the browser's does, so the page shows them before any script runs (it showed
 * "No options", with the authored option in the hidden element for unassigned content). In light mode the select
 * consumes its `<option>`s, so the served page holds none for the client's select to read: it draws an empty list,
 * meets the server's option, and says hydration fell back. Said here as it is, not as it should be: after scripts the
 * list is empty, as it was before this server read the options at all. The shadow select keeps its `<option>`s as
 * light children and is taken up whole.
 */
test('a light-mode select with an option: served in the list, and the client falls back and says so', async () => {
  const serverHtml = await servedLight('<option value="a">Alpha</option>');
  assert.equal((serverHtml.match(/role="option"/g) ?? []).length, 1, 'the served list holds the option');
  assert.match(serverHtml, /part="option-label">\s*Alpha\s*</, 'by its label');
  assert.doesNotMatch(serverHtml, /<option\b|data-vm-unassigned/, 'and no authored <option> is left, hidden or otherwise');
  const holder = dom.window.document.createElement('div');
  holder.innerHTML = serverHtml;
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  try {
    dom.window.document.body.append(holder);
    await frame();
    await frame();
  } finally {
    console.warn = warn;
  }
  assert.equal(said.length, 1, `one thing is said: ${said.join(' | ').slice(0, 300)}`);
  /** Development says it in words, production by its code. */
  assert.match(said[0], /\[vera\] hydration: .*(fell back to a client render|hydration-fallback)/);
  assert.equal(holder.querySelectorAll('[role="option"]').length, 0, 'KNOWN: the client has no option to read, so its list is empty');
  holder.remove();
});
