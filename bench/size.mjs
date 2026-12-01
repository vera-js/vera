/**
 * Bundle-size comparison against competing libraries.
 *
 * Sizes are measured the way a consumer actually gets them: a minimal but *working* app is bundled
 * per framework with esbuild (minified, `NODE_ENV=production`, tree-shaken), then gzipped. Gzipping
 * a raw `dist` file instead would be unfair in both directions — it ignores tree-shaking, and it
 * ignores the fact that some libraries need two packages to render anything.
 *
 * Every entry below imports *and uses* what it needs to put reactive state on screen, so nothing is
 * shaken away that a real app would keep.
 *
 *   npm run build && node bench/size.mjs
 */
import { gzipSync } from 'node:zlib';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
/** esbuild ships nested under vite here; resolve by path since vite does not export it. */
const esbuild = require(process.cwd() + '/node_modules/esbuild/lib/main.js');

/**
 * A second app shape, measured the same way.
 *
 * The counter below is the shape that flatters a directive-first design: everything a list needs
 * sits in a separate import that a counter never pulls in. Quoting only a counter therefore reports
 * the comparison at its least representative point for *both* sides, so this set renders a keyed
 * list — the thing every real app does and the thing reconciliation exists for.
 */
const LIST_CONTENDERS = [
  {
    name: 'VeraJS + own renderer',
    note: 'core + @verajs/renderer + /keyed',
    code: `
      import { init, createStore, wire, html } from '@verajs/core';
      import { renderer } from '@verajs/renderer';
      import { keyed } from '@verajs/renderer/keyed';
      wire([renderer]);
      customElements.define('x-list', class extends HTMLElement {
        connectedCallback() {
          init({ host: this, shadow: 'open' }, () => {
            const s = createStore({ rows: [{ id: 1, label: 'a' }] });
            return () => html\`<ul>\${s.rows.map((r) => keyed(r.id, html\`<li @click=\${() => (r.label += '!')}>\${r.label}</li>\`))}</ul>\`;
          });
        }
      });`,
  },
  {
    name: 'Lit',
    note: 'lit + directives/repeat',
    code: `
      import { LitElement, html } from 'lit';
      import { repeat } from 'lit/directives/repeat.js';
      class XList extends LitElement {
        static properties = { rows: {} };
        constructor() { super(); this.rows = [{ id: 1, label: 'a' }]; }
        render() {
          return html\`<ul>\${repeat(this.rows, (r) => r.id, (r) => html\`<li @click=\${() => (r.label += '!')}>\${r.label}</li>\`)}</ul>\`;
        }
      }
      customElements.define('x-list', XList);`,
  },
];

/**
 * **The same framework, measured without reactive state.**
 *
 * Kept out of the comparative table on purpose, for two reasons. It is not the same app as the rows
 * there — it renders once and updates nothing, where every one of those renders reactive state — so
 * listing it beside them would compare a page to an application. And it would push this project's
 * own entry down a rank by competing with itself, which is a worse kind of wrong than being
 * unmeasured.
 *
 * It is measured because the comparative row uses the *full* entry, which is the only number this
 * project has published and understates what most pages load: `createProxy` is 37% of core's
 * minified bytes, and a bundler drops it here with nothing asked of the author.
 */
const VARIANTS = [
  {
    name: 'VeraJS, no reactive state',
    note: 'core + @verajs/renderer, tree-shaken — renders once, updates nothing',
    code: `
      import { init, wire, html } from '@verajs/core';
      import { renderer } from '@verajs/renderer';
      wire([renderer]);
      customElements.define('x-static', class extends HTMLElement {
        connectedCallback() {
          init({ host: this, shadow: 'open' }, () => {
            const items = ['a', 'b', 'c'];
            return () => html\`<ul>\${items.map((i) => html\`<li>\${i}</li>\`)}</ul>\`;
          });
        }
      });`,
  },
];

/** Each entry renders reactive state, so the measurement covers a usable app rather than an import. */
const CONTENDERS = [
  {
    name: 'VeraJS + own renderer',
    note: 'core + @verajs/renderer',
    code: `
      import { init, createStore, wire, html } from '@verajs/core';
      import { renderer } from '@verajs/renderer';
      wire([renderer]);
      // core's built-in html tag produces the shape the renderer accepts
      customElements.define('x-app', class extends HTMLElement {
        connectedCallback() {
          init({ host: this, shadow: 'open' }, () => {
            const s = createStore({ n: 0 });
            return () => html\`<button @click=\${() => s.n++}>\${s.n}</button>\`;
          });
        }
      });`,
  },
  {
    name: 'VeraJS + lit-html',
    note: 'core + lit-html',
    code: `
      import { init, createStore, wire } from '@verajs/core';
      import { html, render as litRender } from 'lit-html';
      wire({ on: 'render', fn: litRender, priority: 50 });
      customElements.define('x-app', class extends HTMLElement {
        connectedCallback() {
          init({ host: this, shadow: 'open' }, () => {
            const s = createStore({ n: 0 });
            return () => html\`<button @click=\${() => s.n++}>\${s.n}</button>\`;
          });
        }
      });`,
  },
  {
    name: 'Lit',
    note: 'lit (LitElement + lit-html)',
    code: `
      import { LitElement, html } from 'lit';
      class XApp extends LitElement {
        static properties = { n: {} };
        constructor() { super(); this.n = 0; }
        render() { return html\`<button @click=\${() => this.n++}>\${this.n}</button>\`; }
      }
      customElements.define('x-app', XApp);`,
  },
  {
    name: 'Van.js',
    note: 'vanjs-core',
    code: `
      import van from 'vanjs-core';
      const { button } = van.tags;
      const n = van.state(0);
      van.add(document.body, button({ onclick: () => n.val++ }, n));`,
  },
  {
    name: 'Preact + signals',
    note: 'preact + @preact/signals-core',
    code: `
      import { h, render } from 'preact';
      import { signal, effect } from '@preact/signals-core';
      const n = signal(0);
      effect(() => { render(h('button', { onClick: () => n.value++ }, n.value), document.body); });`,
  },
  {
    name: 'Solid',
    note: 'solid-js runtime + web (needs a compiler)',
    code: `
      import { createSignal, createEffect } from 'solid-js';
      import { render, template, insert } from 'solid-js/web';
      const [n, setN] = createSignal(0);
      render(() => {
        const el = template('<button></button>')();
        el.addEventListener('click', () => setN(n() + 1));
        insert(el, n);
        return el;
      }, document.body);`,
  },
  {
    name: 'Vue',
    note: 'vue runtime + reactivity',
    code: `
      import { createApp, ref, h } from 'vue';
      createApp({
        setup() { const n = ref(0); return () => h('button', { onClick: () => n.value++ }, n.value); },
      }).mount(document.body);`,
  },
  {
    name: 'Alpine.js',
    note: 'alpinejs — attribute-driven, not components',
    code: `
      import Alpine from 'alpinejs';
      window.Alpine = Alpine;
      Alpine.start();`,
  },
  {
    name: 'petite-vue',
    note: 'petite-vue — buildless Vue subset',
    code: `
      import { createApp } from 'petite-vue';
      createApp({ count: 0, inc() { this.count++; } }).mount();`,
  },
  {
    name: 'React',
    note: 'react + react-dom',
    code: `
      import { useState, createElement } from 'react';
      import { createRoot } from 'react-dom/client';
      function App() {
        const [n, setN] = useState(0);
        return createElement('button', { onClick: () => setN(n + 1) }, n);
      }
      createRoot(document.body).render(createElement(App));`,
  },
];

/**
 * Entries live inside the repo, not the OS temp dir: esbuild resolves bare specifiers relative to
 * the importing file, so an entry outside the project cannot see `node_modules`.
 */
const dir = mkdtempSync(join(process.cwd(), 'bench', '.size-'));
const results = [];
const listResults = [];

/** One contender, bundled the way a consumer would get it. Shared by both app shapes. */
const measure = async (c, into, tag) => {
  const entry = join(dir, `${tag}-${c.name.replace(/[^a-z0-9]+/gi, '-')}.js`);
  writeFileSync(entry, c.code);
  try {
    const out = await esbuild.build({
      entryPoints: [entry],
      /** Bypass root tsconfig `paths` so @verajs/* resolves to the shipped dist min, not TS source. */
      tsconfigRaw: '{}',
      bundle: true,
      minify: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      write: false,
      absWorkingDir: process.cwd(),
      define: { 'process.env.NODE_ENV': '"production"' },
      logLevel: 'silent',
    });
    const bytes = out.outputFiles[0].contents;
    into.push({ ...c, raw: bytes.length, gzip: gzipSync(bytes).length });
  } catch (err) {
    into.push({ ...c, error: err.message.split('\n')[0].slice(0, 70) });
  }
};

for (const c of CONTENDERS) await measure(c, results, 'counter');
for (const c of LIST_CONTENDERS) await measure(c, listResults, 'list');
const variantResults = [];
for (const c of VARIANTS) await measure(c, variantResults, 'variant');
rmSync(dir, { recursive: true, force: true });

const ok = results.filter((r) => !r.error).sort((a, b) => a.gzip - b.gzip);
const smallest = ok[0]?.gzip ?? 1;
const pad = Math.max(...results.map((r) => r.name.length));

console.log('\n  Minimal working app: reactive counter, bundled + minified + gzipped\n');
console.log(`  ${'Framework'.padEnd(pad)}  ${'raw'.padStart(8)}  ${'gzip'.padStart(8)}  vs smallest`);
console.log(`  ${'-'.repeat(pad)}  ${'-'.repeat(8)}  ${'-'.repeat(8)}  ${'-'.repeat(11)}`);
for (const r of ok) {
  const x = (r.gzip / smallest).toFixed(1);
  console.log(
    `  ${r.name.padEnd(pad)}  ${String(r.raw).padStart(8)}  ${String(r.gzip).padStart(8)}  ${(x + 'x').padStart(11)}`
  );
}
for (const r of results.filter((r) => r.error)) {
  console.log(`  ${r.name.padEnd(pad)}  FAILED: ${r.error}`);
}
console.log('');
for (const r of ok) console.log(`  ${r.name.padEnd(pad)}  ${r.note}`);
console.log('');

const listOk = listResults.filter((r) => !r.error).sort((a, b) => a.gzip - b.gzip);
if (listOk.length) {
  const lpad = Math.max(...listResults.map((r) => r.name.length));
  const variantOk = variantResults.filter((r) => !r.error);
  if (variantOk.length) {
    console.log('  The same framework without reactive state — a page, not an application\n');
    const vpad = Math.max(...variantOk.map((r) => r.name.length));
    console.log(`  ${'Variant'.padEnd(vpad)}  ${'raw'.padStart(8)}  ${'gzip'.padStart(8)}`);
    console.log(`  ${'-'.repeat(vpad)}  ${'-'.repeat(8)}  ${'-'.repeat(8)}`);
    for (const r of variantOk)
      console.log(`  ${r.name.padEnd(vpad)}  ${String(r.raw).padStart(8)}  ${String(r.gzip).padStart(8)}`);
    console.log('');
  }

  console.log('  Same measurement, keyed list — the shape reconciliation exists for\n');
  console.log(`  ${'Framework'.padEnd(lpad)}  ${'raw'.padStart(8)}  ${'gzip'.padStart(8)}`);
  console.log(`  ${'-'.repeat(lpad)}  ${'-'.repeat(8)}  ${'-'.repeat(8)}`);
  for (const r of listOk)
    console.log(`  ${r.name.padEnd(lpad)}  ${String(r.raw).padStart(8)}  ${String(r.gzip).padStart(8)}`);
  for (const r of listResults.filter((r) => r.error))
    console.log(`  ${r.name.padEnd(lpad)}  FAILED: ${r.error}`);
  console.log('');
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(ok.map(({ name, note, raw, gzip }) => ({ name, note, raw, gzip })), null, 2));
}

/**
 * `--snapshot` commits these results so the docs can be generated without the nine competing
 * frameworks installed. The per-module sizes are recorded alongside, so `sync-size-claims.mjs`
 * can tell whether the snapshot still describes the current build: if `dist` has moved and the
 * snapshot has not, the comparative table is stale and CI says so.
 */
if (process.argv.includes('--snapshot')) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  /** Refused before anything is written: a failed contender would leave the snapshot one row short (`snapshot-guard.mjs`). */
  const { failedContenders } = await import('./snapshot-guard.mjs');
  const failed = failedContenders({ apps: results, lists: listResults, variants: variantResults });
  if (failed.length) {
    console.error('  REFUSED: the snapshot would leave out every contender that failed to measure:');
    for (const line of failed) console.error(`    ${line}`);
    console.error('  Run `cd bench && npm install` (the competitors) and `npm run build` (the Vera entries), then retry.');
    process.exit(1);
  }
  /**
   * Taken from `scripts/size-modules.mjs` rather than restated here. The two lists must match exactly —
   * that script's staleness check compares every module it claims against this snapshot, so one it
   * claims and this omits reads as stale on every run, which no rebuild can clear. It was written
   * out twice until enrolling `@verajs/directives` added eight entries to one copy.
   */
  const { MODULES } = await import('../scripts/size-modules.mjs');
  const modules = {};
  for (const m of MODULES) {
    const buf = readFileSync(m.dist);
    modules[m.pkg] = { raw: buf.length, gzip: gzipSync(buf).length };
  }
  /**
   * Transitive runtime dependency count per contender. Walks `dependencies` only — devDependencies
   * are irrelevant to what a consumer installs. Resolution checks bench/node_modules first, then
   * the repo root, matching how the bundler above resolves them.
   */
  const { existsSync } = await import('node:fs');
  const { join, dirname } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const BENCH = dirname(fileURLToPath(import.meta.url));
  const manifest = (name) => {
    for (const base of [join(BENCH, 'node_modules', name), join(process.cwd(), 'node_modules', name)]) {
      const pj = join(base, 'package.json');
      if (existsSync(pj)) return JSON.parse(readFileSync(pj, 'utf8'));
    }
    return null;
  };
  const countDeps = (roots) => {
    const stack = [...roots];
    const seen = new Set();
    let unresolved = 0;
    while (stack.length) {
      const n = stack.pop();
      if (seen.has(n)) continue;
      const pj = manifest(n);
      if (!pj) {
        // Never report a count that silently skipped a package it could not find.
        unresolved++;
        continue;
      }
      if (!roots.includes(n)) seen.add(n);
      stack.push(...Object.keys(pj.dependencies ?? {}));
    }
    /**
     * First-party packages are split out. `@verajs/core` depends on `@verajs/inserts`, so a bare
     * total would read as "1 dependency" and invite exactly the correction the claim is trying to
     * survive. Third-party count is the number that means anything to a consumer auditing a tree.
     */
    const thirdParty = [...seen].filter((n) => !n.startsWith('@verajs/')).sort();
    return { count: seen.size, thirdParty, unresolved };
  };

  /** Bare specifiers each contender's app imports, i.e. what a consumer installs. */
  const ROOTS = {
    'VeraJS + own renderer': ['@verajs/core', '@verajs/renderer'],
    'VeraJS + lit-html': ['@verajs/core', 'lit-html'],
    Lit: ['lit'],
    'Van.js': ['vanjs-core'],
    'Preact + signals': ['preact', '@preact/signals-core'],
    Solid: ['solid-js'],
    Vue: ['vue'],
    'Alpine.js': ['alpinejs'],
    'petite-vue': ['petite-vue'],
    React: ['react', 'react-dom'],
  };

  const out = {
    taken: new Date().toISOString().slice(0, 10),
    method: 'esbuild bundle, minified, NODE_ENV=production, tree-shaken, zlib.gzipSync',
    modules,
    apps: ok.map(({ name, note, raw, gzip }) => {
      const d = ROOTS[name] ? countDeps(ROOTS[name]) : null;
      return {
        name, note, raw, gzip,
        deps: d?.count ?? null,
        depsThirdParty: d?.thirdParty?.length ?? null,
        depsThirdPartyNames: d?.thirdParty ?? null,
        depsUnresolved: d?.unresolved ?? 0,
      };
    }),
    /**
     * The second app shape. Kept separate from `apps` rather than merged, because the contender set
     * is deliberately smaller — only the two libraries that ship keyed reconciliation as a first-
     * class feature — and a merged table would imply the others were measured on it too.
     */
    lists: listOk.map(({ name, note, raw, gzip }) => ({ name, note, raw, gzip })),
    variants: variantResults.filter((r) => !r.error).map(({ name, note, raw, gzip }) => ({ name, note, raw, gzip })),
  };
  const bad = out.apps.filter((a) => a.depsUnresolved > 0);
  if (bad.length) {
    console.error('  WARNING: unresolved packages while counting dependencies for:');
    for (const a of bad) console.error(`    ${a.name} (${a.depsUnresolved} unresolved)`);
    console.error('  The counts would understate. Run `cd bench && npm install`, then retry.');
    process.exit(1);
  }
  writeFileSync('bench/size-snapshot.json', JSON.stringify(out, null, 2) + '\n');
  console.log('  wrote bench/size-snapshot.json');
}
