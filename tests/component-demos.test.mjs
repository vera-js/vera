/**
 * **Every component's demo stays in step with its surface** (`src/<name>/demo.ts`, `ComponentDemo` in shared-types).
 * The preview page is generated from these demos, so a demo that misses an attribute or part shows the reviewer less
 * than ships, and one that warns shows a misused component. Per component, in its own process (one registry each):
 * every state renders, through the real bundle, with nothing said on the console; and every attribute and part the
 * surface declares appears in some state's RENDERED DOM (present counts, hidden or not; a part the user's markup
 * writes counts), or is listed in the demo's `interactive` with how to reach it (a package with no element, an attribute,
 * is held by `tests/attribute-surfaces.test.mjs`). And none of the author's markup is
 * PARKED: wired with light-DOM slots, a light component that does not declare `ownsChildren` has its children moved
 * into `<ins hidden data-vm-unassigned>`, present but never shown (field, icon and input rendered nothing on the
 * preview page that way, 2026-11-25, while "present counts" passed them). Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load } from './dist.mjs';

const ROOT = new URL('../packages/components/', import.meta.url);
/**
 * Every component's surface, with the package it ships in and the folder it sits in (`src/<folder>/surface.ts`). A
 * package of two tags would have a folder for each, each held to its own demo (none has two today: the switch, once
 * checkbox's second tag, is its own package); a one-tag package's key is its name.
 */
const components = readdirSync(ROOT).flatMap((name) => {
  const manifest = new URL(`${name}/package.json`, ROOT);
  if (existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf8')).vera?.kind === 'attribute') return [];
  const src = new URL(`${name}/src/`, ROOT);
  /** Sorted, so the rows' order is the same on every filesystem. */
  const folders = existsSync(src) ? readdirSync(src).filter((entry) => existsSync(new URL(`${entry}/surface.ts`, src))).sort() : [];
  return folders.map((folder) => ({ name, key: folders.length > 1 ? `${name}/${folder}` : name, dir: new URL(`${folder}/`, src) }));
});

/**
 * **What a demo leaves out, pure**: the surface's attributes and parts that no state rendered and `interactive` does
 * not name. `seen` is what the rendered states held: attribute names on the component's hosts, part names anywhere in
 * the state.
 */
export const gaps = (surface, demo, seen) => {
  const reached = new Set((demo.interactive ?? []).map((entry) => entry.part));
  return {
    attributes: surface.attributes.map((a) => a.name).filter((name) => !seen.attributes.includes(name)),
    parts: surface.parts.map((p) => p.name).filter((name) => !seen.parts.includes(name) && !reached.has(name)),
    /** Listed as reached, and no part of the surface: a renamed one, or a misspelled one. */
    unknown: [...reached].filter((name) => !surface.parts.some((p) => p.name === name)),
  };
};

/** A warning every use of an attribute has with the plain entry, which is what this loads, so a demo that shows the attribute has it: by component, its code or codes. */
const BY_DESIGN = { 'date-picker': 'date-picker-tag-goes', 'time-picker': 'time-picker-tag-goes', 'rich-text-editor': 'rich-text-editor-tag-goes', 'markdown-editor': 'markdown-editor-tag-goes', 'code-editor': 'code-editor-tag-goes', combobox: 'combobox-tag-goes', 'gradient-editor': 'gradient-editor-tag-goes', 'mention-input': 'mention-input-tag-goes', 'file-input': 'file-input-tag-goes', tree: 'tree-tag-goes', listbox: 'listbox-tag-goes', 'virtual-list': 'virtual-list-tag-goes', 'tag-input': 'tag-input-tag-goes', 'sortable-list': 'sortable-list-tag-goes', toc: 'toc-tag-goes', 'chip-group': 'chip-group-tag-goes', 'radio-group': 'radio-group-tag-goes', menubar: 'menubar-tag-goes', menu: 'menu-tag-goes', 'inline-edit': 'inline-edit-tag-goes', 'otp-input': 'otp-input-tag-goes', input: 'input-tag-goes', range: 'range-tag-goes', avatar: 'avatar-tag-goes', icon: 'icon-tag-goes', rating: 'rating-tag-goes', button: 'button-tag-goes', checkbox: 'checkbox-tag-goes', spinner: 'spinner-tag-goes', progress: 'progress-tag-goes', alert: 'alert-tag-goes', kbd: 'kbd-tag-goes', 'relative-time': 'relative-time-tag-goes', 'format-number': 'format-number-tag-goes', 'local-time': 'local-time-tag-goes', switch: 'switch-tag-goes', dialog: 'dialog-tag-goes', 'signature-pad': 'signature-pad-required-drawing', 'color-picker': ['color-picker-tag-goes', 'color-picker-no-oklch'], 'data-grid': ['data-grid-tag-goes', 'data-grid-no-filter'] };

const COMPONENT = process.env.VERA_DEMO_COMPONENT;
if (COMPONENT) {
  const { JSDOM, VirtualConsole } = await import('jsdom');
  const said = [];
  /**
   * What the page's console receives, our code's and the platform's alike, except jsdom's two known limitations: it
   * cannot parse CSS a real engine accepts (anchor positioning, @scope) and has no canvas, and says so as a jsdomError. jsdom is the
   * regression net, never the oracle; every other jsdomError (a script error, a failed load) is still counted.
   */
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('error', (...args) => said.push(String(args[0])));
  virtualConsole.on('warn', (...args) => said.push(String(args[0])));
  virtualConsole.on('jsdomError', (error) => {
    if (!/^Could not parse CSS stylesheet|^Not implemented: HTMLCanvasElement/.test(error.message)) said.push(String(error.stack ?? error));
  });
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'HTMLFormElement', 'Window', 'Text', 'Range', 'getComputedStyle'])
    globalThis[key] = dom.window[key];
  /** No layout here, and CodeMirror measures. */
  dom.window.Range.prototype.getClientRects = () => [];
  dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
  /**
   * jsdom has no `@scope`, so styles says so (`no-scope`) where every engine the page targets has it: an engine
   * limitation of the net, never the demo's. Every other development message is counted.
   */
  const heard = (line) => {
    if (!/\(no-scope\)'?$/.test(line.trim()) && ![BY_DESIGN[COMPONENT]].flat().some((code) => line.trim().endsWith(`(${code})`))) said.push(line);
  };
  console.warn = (...args) => heard(String(args[0]));
  console.error = (...args) => heard(String(args[0]));
  const entry = components.find((c) => c.key === COMPONENT);
  const files = readdirSync(entry.dir);
  const surface = Object.values(await import(new URL('surface.ts', entry.dir).href))[0];
  const demo = files.includes('demo.ts') ? Object.values(await import(new URL('demo.ts', entry.dir).href))[0] : null;
  const out = { has: demo !== null, said, seen: { attributes: [], parts: [] }, restingParts: surface.parts.filter(({ name }) => !(demo?.interactive ?? []).some(({ part }) => part === name)).length, states: 0, hosts: 0, parked: [], instrument: false };
  /** The hosts of `tag` under `root` whose own children include a parked carrier holding the author's markup. */
  const parkedIn = (root, tag) =>
    [...root.querySelectorAll(tag)].filter((host) => [...host.children].some((child) => child.hasAttribute('data-vm-unassigned') && child.childNodes.length > 0));
  if (demo !== null) {
    /**
     * Wired as the preview page wires them, which is what a page using every component needs: the renderer, its
     * keyed lists and light-DOM slots (select's chips and its light mode), and styles.
     */
    const { define, flush, wire } = await load('core');
    const { lists } = await load('renderer/keyed');
    const { slots } = await load('renderer/slots');
    wire([(await load('renderer')).renderer, lists, slots, (await load('styles')).styles]);
    await load(`vera-components/${entry.name}`);
    const attributes = new Set();
    const parts = new Set();
    /**
     * The states that wire modules of their own render after the rest, the modules wired between: wiring is page-wide,
     * and a host connected before a module is wired keeps what it had (the page frames such a state for the same reason).
     */
    const render = (states) => {
      for (const state of states) {
        const holder = document.createElement('div');
        holder.innerHTML = state.markup;
        document.body.append(holder);
        out.states += 1;
      }
    };
    render(demo.states.filter((state) => !state.wires?.length));
    flush();
    await Promise.resolve();
    flush();
    const wired = demo.states.filter((state) => state.wires?.length);
    if (wired.length) {
      /** Through tests/dist.mjs like every other bundle here, so each build runs its own: '@vera-components/x/y' is 'vera-components/x/y'. */
      for (const { from, name } of wired.flatMap((state) => state.wires)) {
        if (!from.startsWith('@vera-components/')) throw new Error(`${COMPONENT}: a demo wires ${from}; only component modules are known to dist.mjs here`);
        wire([(await load(from.slice(1)))[name]]);
      }
      render(wired);
      flush();
      await Promise.resolve();
      flush();
    }
    /** Past every settle window a component waits before it speaks or warns (the spinner's is 150 ms). */
    await new Promise((resolve) => setTimeout(resolve, 300));
    /**
     * A host that loads at once (`load="eager"`) and says when it is loaded (`ready()`, markdown-editor's) is read once
     * it is: what its loaded editor draws (a table's part) came after the 300 ms above in a busy run, and the row was red
     * there only. A lazy host is read as the page shows it before any use, so it is not asked to load.
     */
    const eager = [...document.querySelectorAll(surface.tag)].filter((host) => host.getAttribute('load') === 'eager' && typeof host.ready === 'function');
    await Promise.all(eager.map((host) => host.ready()));
    /**
     * Parts by either spelling: `data-vera-part` in light DOM, and `part` inside a component's own shadow root (a
     * shadow-mode component, select today, names its parts for `::part()`). Both read from what rendered.
     */
    const read = (root) => {
      for (const node of root.querySelectorAll('[data-vera-part]')) parts.add(node.getAttribute('data-vera-part'));
      for (const node of root.querySelectorAll('[part]')) for (const name of node.getAttribute('part').split(/\s+/)) if (name) parts.add(name);
      for (const node of root.querySelectorAll('*')) if (node.shadowRoot) read(node.shadowRoot);
    };
    /**
     * Read each frame until nothing declared is missing, or 3 s have passed: loaded is not drawn. markdown-editor's
     * `ready()` says the editor is in place, and its parser parses in slices (20 ms at first, the rest on later timers),
     * so a cold, busy run drew the table after it (red once in a gate's production suite, the same bytes green twice).
     * The deadline only ends a wait for what is missing; the row then names it, so it can still fail, and a pass never
     * depends on the time.
     */
    const deadline = Date.now() + 3000;
    for (;;) {
      flush();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      attributes.clear();
      parts.clear();
      for (const host of document.querySelectorAll(surface.tag)) for (const { name } of host.attributes) attributes.add(name);
      read(document);
      out.seen = { attributes: [...attributes].sort(), parts: [...parts].sort() };
      const missing = gaps(surface, demo, out.seen);
      if ((missing.attributes.length === 0 && missing.parts.length === 0) || Date.now() > deadline) break;
    }
    out.hosts = document.querySelectorAll(surface.tag).length;
    /**
     * CONTROL, and the page's condition: a light element with children and no `ownsChildren` that renders a template
     * with no `<slot>`. Slots moves captured children out of sight at the end of a render, ANY render on the page,
     * for every host still holding them: a component that renders nothing (field) is parked by its neighbors' renders
     * on a real page, and alone in this process by none (the first reading of this check, 0 of 4 fields, where the
     * preview page in Chromium had 4 of 4). So the parked reading comes after this render ends, as on a page.
     */
    const { html } = await load('core');
    define({ tag: 'demo-parks-children' }, () => () => html`<b>its own</b>`);
    const probe = document.body.appendChild(document.createElement('div'));
    probe.innerHTML = '<demo-parks-children><span>authored</span></demo-parks-children>';
    flush();
    await Promise.resolve();
    flush();
    out.instrument = parkedIn(probe, 'demo-parks-children').length === 1;
    out.parked = parkedIn(document, surface.tag).map((host) => host.outerHTML.slice(0, 120));
    out.gaps = gaps(surface, demo, out.seen);
  }
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
} else {
  const run = (name) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_DEMO_COMPONENT: name },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test('the corpus: every component package is found (a floor, so a broken walk cannot pass by finding none)', () => {
    assert.ok(components.length >= 5, `found ${components.map((c) => c.name).join(', ')}`);
    for (const name of ['field', 'icon', 'kbd', 'select', 'spinner']) assert.ok(components.some((c) => c.name === name), name);
  });

  test('CONTROL: gaps() names an attribute and a part no state shows, and accepts an interactive part', () => {
    const surface = { attributes: [{ name: 'label' }, { name: 'tone' }], parts: [{ name: 'arc' }, { name: 'hint' }, { name: 'caps' }] };
    const demo = { interactive: [{ part: 'caps', how: 'press a key with Caps Lock on' }] };
    assert.deepEqual(gaps(surface, demo, { attributes: ['label'], parts: ['arc'] }), { attributes: ['tone'], parts: ['hint'], unknown: [] });
    assert.deepEqual(gaps(surface, { interactive: [{ part: 'cap' }] }, { attributes: ['label', 'tone'], parts: ['arc', 'hint', 'caps'] }).unknown, ['cap'], 'a part the surface does not have');
  });

  for (const { name, key } of components)
    test(`${key}: its demo exists, every state renders with nothing said, and it shows every declared attribute and part`, () => {
      const out = run(key);
      assert.equal(out.has, true, `packages/components/${name} has no demo.ts beside its surface.ts`);
      assert.ok(out.states > 0, 'CONTROL: the demo has states');
      /** A surface with no parts (checkbox's: the input and its label are the author's) has none to render, nor one whose parts all come by a key (mention-input's). */
      if (out.restingParts > 0) assert.ok(out.seen.parts.length > 0, 'CONTROL: the states rendered parts');
      assert.ok(out.hosts > 0, 'CONTROL: the states rendered hosts of the tag');
      assert.equal(out.instrument, true, 'CONTROL: an element without ownsChildren reads as parked (else the parked check sees nothing)');
      assert.deepEqual(out.parked, [], `${name}: the author's markup is parked out of sight under light-DOM slots: declare ownsChildren`);
      assert.deepEqual(out.said, [], 'a state warned: the demo shows a misused component');
      assert.deepEqual(out.gaps, { attributes: [], parts: [], unknown: [] }, 'declared and never shown: add a state, or list the part in interactive with how to reach it');
    });
}
