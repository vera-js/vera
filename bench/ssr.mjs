/**
 * SSR throughput: vera-native vs react-dom/server vs vue/server-renderer vs @lit-labs/ssr.
 *
 * Methodology (house style): contenders run in a balanced Williams order from a printed seed (`./order.mjs`:
 * every contender in every slot and beside every other equally often), so GC pressure spreads evenly;
 * the headline is the FASTEST round (noise is one-sided), the median is shown alongside.
 * Two fixtures: a small component (hero + form state) and a 100-row table.
 *
 * Fairness notes:
 * - Server throughput only. Hydration is client-side work and is excluded for everyone alike
 *   (React/Vue markup is hydratable by their clients; vera's client takeover is currently a
 *   re-render — renderer `hydrate()` is a known TODO and does not affect these numbers).
 * - `vera-native` renders a REAL web component (instantiate + store + hooks + shadow serialization)
 *   into declarative shadow DOM. **No other row does** — react/vue serialize a vdom, lit renders a
 *   lit-html template with hydration markers. `vera templates` is the row that compares like for
 *   like against them; reading `vera-native` against `lit ssr` is reading a component pipeline
 *   against a template render, and 94% of the former is core's lifecycle rather than serialization.
 *   The `lit element` row (a real LitElement, measured in its own process by `bench/lit-element-ssr.mjs`) is the
 *   honest comparison for `vera-native`.
 * - Vue compiles templates once (its global compile cache) — its numbers are its compiled path.
 *
 *   node bench/ssr.mjs        (BENCH_SEED=<n> replays a run's order)
 */
import { execFileSync } from 'node:child_process';
import { renderToString as veraRender, serializeTemplate } from '@verajs/ssr';
import { fsPath } from '../scripts/fs-path.mjs';
import { blockSize, createOrder, runSeed } from './order.mjs';
/** Resolved once, at load, exactly as every other contender's renderer is. */
const { html } = await import('@verajs/core');
import { cpus, loadavg } from 'node:os';
import { createElement as h } from 'react';
import { renderToString as reactRender } from 'react-dom/server';
import { createSSRApp } from 'vue';
import { renderToString as vueRender } from 'vue/server-renderer';

/** vera's shims are installed above; lit's SSR needs one extra stub on our minimal document. */
import './lit-tree-walker-stub.mjs';
import { render as litRender } from '@lit-labs/ssr';
import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';
import { html as litHtml } from 'lit-html';

/** At least this many rounds; a size runs the smallest whole number of balanced blocks of its contenders at or above it. */
const MIN_ROUNDS = 7;
const roundsFor = (n) => blockSize(n) * Math.ceil(MIN_ROUNDS / blockSize(n));
const seed = runSeed();
console.log(`  order seed ${seed} (BENCH_SEED=${seed} replays it)`);
const roundsBySize = {};
const SMALL_N = 1500;
const LARGE_N = 200;

const rows = Array.from({ length: 100 }, (_, i) => ({ id: i, label: `row ${i} <safe>` }));

const CONTENDERS = {
  /**
   * Template flattening alone — the symmetrical comparison to the lit/react/vue rows, which also
   * measure template/vdom serialization without any component lifecycle.
   *
   * The two `await import()`s these bodies used to carry were **inside the timed function**, while
   * every other contender's modules were resolved at load. Node had the modules cached, but each
   * call still built two promises and yielded twice: 4.84 µs measured against 0.28 µs for the same
   * work with the lookups hoisted. The row was reporting seventeen times its own cost and losing to
   * lit on a number that was almost entirely benchmark overhead.
   */
  'vera templates': {
    small: () =>
      serializeTemplate(
        html`<section class="wrap"><h1>${'hello from the server'}</h1><output>count: ${3}</output><input .value=${'hello from the server'} /></section>`
      ),
    large: () =>
      serializeTemplate(
        html`<table><tbody>${rows.map(
          (row) => html`<tr class=${row.id % 2 ? 'odd' : 'even'}><td>${row.id}</td><td>${row.label}</td></tr>`
        )}</tbody></table>`
      ),
  },
  /** The full pipeline: instantiate the element, run init/store/hooks, serialize, scan for
   * nested registered tags — the only row here that renders an actual component. */
  'vera-native': {
    small: (() => {
      const url = new URL('../tests/fixtures/ssr/hello-ssr.js', import.meta.url);
      return () => veraRender(url);
    })(),
    large: (() => {
      const url = new URL('../tests/fixtures/ssr/rows-ssr.js', import.meta.url);
      return () => veraRender(url);
    })(),
    /** The same table with its rows in a `createStore`: 300 tracked store reads a render, the shape `static: true` is for. */
    storeRows: (() => {
      const url = new URL('../tests/fixtures/ssr/store-rows-ssr.js', import.meta.url);
      return () => veraRender(url);
    })(),
  },
  /**
   * The same pipeline with `static: true` (a page that will not be interactive: a store's reads skip tracking), on the
   * same fixtures, so the README's static-mode ratio is read from this run beside `vera-native`.
   */
  'vera-native static': {
    small: (() => {
      const url = new URL('../tests/fixtures/ssr/hello-ssr.js', import.meta.url);
      return () => veraRender(url, { static: true });
    })(),
    large: (() => {
      const url = new URL('../tests/fixtures/ssr/rows-ssr.js', import.meta.url);
      return () => veraRender(url, { static: true });
    })(),
    storeRows: (() => {
      const url = new URL('../tests/fixtures/ssr/store-rows-ssr.js', import.meta.url);
      return () => veraRender(url, { static: true });
    })(),
  },
  'react 19': {
    small: () =>
      reactRender(
        h('section', { className: 'wrap' },
          h('h1', null, 'hello from the server'),
          h('output', null, 'count: ', 3),
          h('input', { defaultValue: 'hello from the server' }))
      ),
    large: () =>
      reactRender(
        h('table', null, h('tbody', null,
          rows.map((row) =>
            h('tr', { key: row.id, className: row.id % 2 ? 'odd' : 'even' },
              h('td', null, row.id), h('td', null, row.label)))))
      ),
  },
  'vue 3.5': {
    small: () =>
      vueRender(createSSRApp({
        data: () => ({ greeting: 'hello from the server', count: 3 }),
        template: `<section class="wrap"><h1>{{ greeting }}</h1><output>count: {{ count }}</output><input :value="greeting" /></section>`,
      })),
    large: () =>
      vueRender(createSSRApp({
        data: () => ({ rows }),
        template: `<table><tbody><tr v-for="row in rows" :key="row.id" :class="row.id % 2 ? 'odd' : 'even'"><td>{{ row.id }}</td><td>{{ row.label }}</td></tr></tbody></table>`,
      })),
  },
  'lit ssr': {
    small: () =>
      collectResultSync(litRender(
        litHtml`<section class="wrap"><h1>${'hello from the server'}</h1><output>count: ${3}</output><input .value=${'hello from the server'} /></section>`
      )),
    large: () =>
      collectResultSync(litRender(
        litHtml`<table><tbody>${rows.map(
          (row) => litHtml`<tr class=${row.id % 2 ? 'odd' : 'even'}><td>${row.id}</td><td>${row.label}</td></tr>`
        )}</tbody></table>`
      )),
  },
};

/**
 * **Astro renders server-side by definition**, so it belongs here — but it is the only contender that
 * needs its source compiled before anything can run. All of that is done at load in
 * `fixtures/astro-build.mjs`, because a contender that compiles, imports or resolves inside the timed
 * function measures the benchmark rather than the framework, which this file has been caught doing
 * once already.
 *
 * Skipped rather than fatal when Astro is not installed: `bench/` is not a workspace member, so a
 * tree that has not run `cd bench && npm install` should still get every other row.
 */
try {
  const { buildAstro } = await import('./fixtures/astro-build.mjs');
  CONTENDERS['astro 7'] = await buildAstro(rows);
} catch (error) {
  console.log(`\n  (astro row skipped: ${String(error.message).split('\n')[0].slice(0, 80)})`);
}

/**
 * **A macrotask every 100 renders, outside the timing** — as a server's requests arrive. An `await` loop
 * that never yields one is a single job, and the platform keeps every `WeakRef` target alive until the
 * job ends: measured, a 15 000-render run held 109 MB that one macrotask released. Core's hook
 * subscriptions are `WeakRef`s, so vera's renders stayed live for the WHOLE benchmark, and every
 * contender after it was timed against that heap. The yield itself (~13 µs) is not timed: inside the
 * loop it would add 40% to a 0.3 µs row.
 */
const BLOCK = 100;
const nextTask = () => new Promise((resolve) => setImmediate(resolve));

/**
 * The sizes, in order. `storeRows` is vera's alone (a store-backed table, for `static: true`), so only the contenders that
 * define a size run it.
 */
const SIZES = ['small', 'large', 'storeRows'];
const TITLES = { small: 'small component', large: '100-row table', storeRows: '100-row table read from a store (vera only)' };
const results = {};
for (const size of SIZES) {
  const iterations = size === 'small' ? SMALL_N : LARGE_N;
  const names = Object.keys(CONTENDERS).filter((name) => CONTENDERS[name][size]);
  const perContender = {};
  for (const name of names) perContender[name] = [];

  /** Warmup, then balanced rounds. */
  for (const name of names) {
    for (let i = 0; i < 50; i++) await CONTENDERS[name][size]();
  }
  const rounds = (roundsBySize[size] = roundsFor(names.length));
  const arms = createOrder(names, (seed + SIZES.indexOf(size)) >>> 0);
  for (let round = 0; round < rounds; round++) {
    for (const name of arms.order(round)) {
      const run = CONTENDERS[name][size];
      let elapsed = 0;
      for (let done = 0; done < iterations; done += BLOCK) {
        await nextTask();
        const t0 = performance.now();
        for (let i = 0; i < Math.min(BLOCK, iterations - done); i++) await run();
        elapsed += performance.now() - t0;
      }
      perContender[name].push(elapsed / iterations);
    }
  }
  const balance = arms.control();
  console.log(`  ${size}: ${balance.line}`);
  if (!balance.equal) throw new Error(`[vera] the ${size} rounds were not balanced: the run is VOID`);
  results[size] = perContender;
}

/**
 * The LitElement row, measured in a process of its own — see `bench/lit-element-ssr.mjs` for why it
 * cannot share this one. It is the only row besides `vera-native` that renders an actual component,
 * so it is the comparison worth reading; everything else here serializes a template or a vdom.
 *
 * Timings come back in µs and are stored in ms to match the rest.
 */
try {
  const child = execFileSync(process.execPath, [
    fsPath(new URL('./lit-element-ssr.mjs', import.meta.url)),
    JSON.stringify({ rounds: roundsFor(Object.keys(CONTENDERS).filter((name) => CONTENDERS[name].small).length), small: SMALL_N, large: LARGE_N }),
  ], { encoding: 'utf8' });
  const litElement = JSON.parse(child);
  for (const size of ['small', 'large']) {
    results[size]['lit element'] = [litElement[size].fastest / 1000, litElement[size].median / 1000];
  }
} catch (error) {
  console.log(`\n  (lit element row skipped: ${String(error.message).split('\n')[0]})`);
}

const fmt = (ms) => (ms * 1000).toFixed(1).padStart(8);

/**
 * **The spread is printed, and it is the first thing to read.**
 *
 * A fastest-of-N hides how noisy the machine was, and this benchmark was quietly reporting swings of
 * 1.8x on identical code while eight test workers from an unrelated project saturated the CPU — long
 * enough to produce a "regression" that was nothing but contention, and to have that believed. A
 * number with no spread beside it cannot be argued with, which is exactly the problem.
 *
 * Spread alone turned out to be a poor alarm, and two attempts at thresholding it both cried wolf:
 * a sub-microsecond row spreads 3x from timer quantization, React's JIT warmup skews its small row
 * past 4x on a completely idle machine, and Astro's container spreads 2x on its own. Those are
 * properties of the contender, not of the machine, and an alarm that fires every run gets ignored.
 *
 * So the machine is measured directly instead. Load average against core count is the thing that
 * actually went wrong — eight test workers from an unrelated project, load average 30 on 8 cores,
 * while a fastest-of-7 reported swings of 1.8x on identical code as if they were signal. Per-row
 * spread is still printed, because it is the right thing to read *within* a run.
 */
const NOISE_FLOOR_US = 10;
let worst = 1;
for (const size of SIZES) {
  console.log(`\n  ${TITLES[size]} — µs/render, fastest of ${roundsBySize[size]} rounds (median, spread)`);
  const entries = Object.entries(results[size])
    .map(([name, times]) => {
      const sorted = [...times].sort((a, b) => a - b);
      return {
        name,
        best: sorted[0],
        median: sorted[Math.floor(sorted.length / 2)],
        spread: sorted[sorted.length - 1] / sorted[0],
      };
    })
    .sort((a, b) => a.best - b.best);
  const fastest = entries[0].best;
  for (const { name, best, median, spread } of entries) {
    if (best * 1000 >= NOISE_FLOOR_US) worst = Math.max(worst, spread);
    console.log(
      `  ${name.padEnd(13)} ${fmt(best)}  (${fmt(median).trim()}, ${spread.toFixed(2)}x)   ${(best / fastest).toFixed(2)}x`
    );
  }
}
const cores = cpus().length;
const load = loadavg()[0];
console.log(
  load > cores / 2
    ? `\n  ⚠ load average ${load.toFixed(1)} on ${cores} cores — something else was running, so these numbers are\n` +
        `    not comparable to anything. Widest spread ${worst.toFixed(2)}x on rows above ${NOISE_FLOOR_US} µs. Re-run on a quiet machine.`
    : `\n  load average ${load.toFixed(1)} on ${cores} cores — quiet enough to compare.` +
        ` Widest spread ${worst.toFixed(2)}x on rows above ${NOISE_FLOOR_US} µs.`
);
