/**
 * The motion showcase: the lean host and today's modules, live, each demo printing the exact markup that runs it
 * (`<demo-block>` renders its children AND prints them, so the code cannot drift from the demo).
 *
 * Motion is built on directives, never the reverse: the page imports the directives kernel and wires motion into it.
 * Nothing else is loaded: no core, no renderer, no router (the routes are `<template>`s swapped on `hashchange`), so
 * the size panel's total is the whole of what a page like this ships.
 */
import { wireDirectives } from '@verajs/directives/core';
import { motionHost, enableMotion } from '@verajs/motion/host';
import { intersection } from '@verajs/motion/intersection';
import { presets } from '@verajs/motion/presets';
import { springs } from '@verajs/motion/springs';
import { stagger } from '@verajs/motion/stagger';

const doc = document;
const development = doc.documentElement.dataset.build === 'development';
doc.documentElement.dataset.printed = '0';

/**
 * **Every `[vera]` line the page prints, kept for the Refusals route.** Read before the wiring, so a refusal printed
 * while the kernel walks the first route is caught too. The console still gets every line.
 */
const printed = [];
const warn = console.warn;
/**
 * Replaced through `Object.assign`, not `console.warn = …`: in a JS file TypeScript binds that assignment as a
 * declaration on the global `console`, and the root type-check (`tsconfig.json` includes `examples/**`) then fails
 * inside `@types/node`'s console types (TS2694, "no exported member 'Console'"). Measured on TypeScript 6.0.3 with
 * `@types/node` 26.2.0: this file with the assignment reads red, with `Object.assign` green.
 */
Object.assign(console, { warn: (...args) => {
  const text = args.map(String).join(' ');
  if (text.includes('[vera]')) {
    printed.push(text);
    /** The count on the page's root, so a test (and a curious reader's devtools) can read it without the console. */
    doc.documentElement.dataset.printed = String(printed.length);
  }
  warn.apply(console, args);
} });

/* ────────────────────────────────────────────────────────────────────────────
 * <demo-block caption="…">: children are the demo, their serialized form the displayed source.
 * ──────────────────────────────────────────────────────────────────────────── */
/** Engines serialize `>` in an attribute as `&gt;`; a reader never typed that, and a bare `>` still parses. */
const readable = (text) => text.replace(/&gt;/g, '>');

const dedent = (text) => {
  const lines = text.replace(/^\n+/, '').replace(/\s+$/, '').split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)[0].length);
  const cut = Math.min(...indents, 99);
  return lines.map((l) => l.slice(cut)).join('\n');
};

/**
 * **Replay puts every motion element in the block back at rest and plays it again.** The intersection driver plays an
 * element when `data-vm-on` is set and rests it when it is removed; the attribute is the driver's whole state, so a
 * replay is the attribute removed, one frame for the resting state to commit, then the attribute set again. An
 * element out of view is left alone: the driver sets it when it arrives.
 */
const replay = (root) => {
  const played = [...root.querySelectorAll('[data-vm-on]')];
  for (const element of played) element.removeAttribute('data-vm-on');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const element of played) element.setAttribute('data-vm-on', '');
  }));
};

customElements.define('demo-block', class extends HTMLElement {
  connectedCallback() {
    if (this.dataset.built) return;
    this.dataset.built = '1';
    const source = readable(dedent(this.innerHTML));
    const make = (tag) => doc.createElement(tag);
    const live = make('div');
    live.className = 'demo-live';
    while (this.firstChild) live.append(this.firstChild);
    const caption = make('div');
    caption.className = 'demo-caption';
    const label = make('span');
    label.textContent = this.getAttribute('caption') ?? '';
    const again = make('button');
    again.type = 'button';
    again.textContent = 'replay';
    again.addEventListener('click', () => replay(live));
    caption.append(label, again);
    const details = make('details');
    const summary = make('summary');
    summary.textContent = 'the markup that built this';
    const pre = make('pre');
    const code = make('code');
    code.textContent = source;
    pre.append(code);
    details.append(summary, pre);
    this.append(caption, live, details);
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * <size-panel modules="a b c">: what this route's wiring costs, from the size snapshot the repo keeps.
 * ──────────────────────────────────────────────────────────────────────────── */
/**
 * **Fetched at runtime, never typed in.** A buildless page has no build step to write numbers into it, and a number
 * written by hand drifts the day a module changes. `bench/size-snapshot.json` is the repo's one measured record
 * (minified, tree-shaken, gzip); the example's server sends it beside the page.
 */
let snapshot = null;
const sizes = () => (snapshot ??= fetch('/bench/size-snapshot.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));

customElements.define('size-panel', class extends HTMLElement {
  async connectedCallback() {
    const names = (this.getAttribute('modules') ?? '').split(/\s+/).filter(Boolean);
    const data = await sizes();
    if (!this.isConnected) return;
    this.className = 'panel';
    if (!data) {
      this.textContent = 'Sizes: serve the page with examples/motion/serve.js to read bench/size-snapshot.json.';
      return;
    }
    const rows = names.map((name) => [name, data.modules[name]?.gzip]);
    const total = rows.reduce((sum, [, gzip]) => sum + (gzip ?? 0), 0);
    this.innerHTML = `<strong>What this route wires</strong> (gzip, measured ${data.taken})
      <table>${rows.map(([name, gzip]) => `<tr><td>${name}</td><td class="n">${gzip ?? '?'} B</td></tr>`).join('')}
      <tr><th>total</th><th class="n" data-total>${total} B</th></tr></table>`;
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * <problem-list>: the refusals this page printed, by code.
 * ──────────────────────────────────────────────────────────────────────────── */
customElements.define('problem-list', class extends HTMLElement {
  connectedCallback() {
    this.className = 'panel';
    if (!development) {
      this.innerHTML = 'The production build prints no refusals. <a href="?dev#/refusals">Open this route on the development build</a> to see each one named.';
      return;
    }
    /** One frame: the kernel compiles the route's elements as it sees them inserted, so their lines land first. */
    requestAnimationFrame(() => {
      const codes = printed.map((line) => /motion-[a-z-]+/.exec(line)?.[0]).filter(Boolean);
      const list = doc.createElement('ul');
      list.className = 'problems';
      for (const line of printed) {
        const item = doc.createElement('li');
        const code = doc.createElement('code');
        code.textContent = /motion-[a-z-]+/.exec(line)?.[0] ?? '';
        item.append(code, ' ', line.replace(/^.*?\]\s*/, ''));
        list.append(item);
      }
      this.dataset.codes = codes.join(' ');
      this.replaceChildren(`Printed by this page (${printed.length}):`, list);
    });
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * <reduced-status>: what this reader's system asks for, and the developer's override.
 * ──────────────────────────────────────────────────────────────────────────── */
customElements.define('reduced-status', class extends HTMLElement {
  connectedCallback() {
    this.className = 'panel';
    const query = doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
    const line = doc.createElement('p');
    line.textContent = query.matches
      ? 'Your system asks for reduced motion: the box above is already in its played state.'
      : 'Your system does not ask for reduced motion. Turn it on (macOS: Accessibility › Display › Reduce motion) and reload to see the difference.';
    this.replaceChildren(line);
    if (!development) return;
    /**
     * `enableMotion()` is DEVELOPMENT ONLY: an author checking an animation on a machine set to reduce motion needs to
     * see it, and a visitor who set it must never have it switched off by markup, so production carries none of it.
     */
    const force = doc.createElement('button');
    force.type = 'button';
    force.textContent = 'show motion anyway (development only)';
    force.addEventListener('click', () => {
      enableMotion();
      force.disabled = true;
    });
    this.append(force);
  }
});

/* ────────────────────────────────────────────────────────────────────────────
 * The routes: one <template> each, swapped into <main> on hashchange.
 * ──────────────────────────────────────────────────────────────────────────── */
const view = doc.getElementById('view');
const routes = new Map([...doc.querySelectorAll('template[data-route]')].map((t) => [t.dataset.route, t]));

const show = () => {
  const path = location.hash.replace(/^#/, '') || '/';
  const template = routes.get(path) ?? routes.get('/');
  if (path === '/refusals') {
    printed.length = 0;
    doc.documentElement.dataset.printed = '0';
  }
  view.replaceChildren(template.content.cloneNode(true));
  for (const link of doc.querySelectorAll('header a')) {
    if (link.getAttribute('href') === `#${template.dataset.route}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  doc.defaultView.scrollTo(0, 0);
};

doc.querySelector('header .build').textContent = `${doc.documentElement.dataset.build} build`;
doc.defaultView.addEventListener('hashchange', show);
show();

/** The whole wiring. Order never matters: within one call the kernel runs every connector before it walks the page. */
wireDirectives([motionHost({ play: 0.6 }), intersection, presets, springs, stagger]);
