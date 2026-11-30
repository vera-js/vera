/**
 * THE HONEST PLAY-ONCE PAGE TOTAL — what one page pays for one animation, in one bundle.
 *
 * The number the play-once page's size target is about: kernel, motion core and transition, one bundle.
 * It has never been measurable, because the parts have never existed as separate lean entries: the
 * only figures we have are per-entry sizes, and **a page total is not their sum**. Bundling kernel +
 * motion core + transition together dedupes whatever they share, so adding the entries up overstates
 * the page, while quoting any one of them understates it. This measures the bundle a page actually
 * downloads.
 *
 * `npm run build && node bench/page-total.mjs`   (from the repo root — esbuild resolves via cwd)
 *
 * **THE SCALE IS THE HOUSE SCALE AND THAT IS LOAD-BEARING.** esbuild, minified,
 * `NODE_ENV=production`, tree-shaken, then `zlib.gzipSync` at its DEFAULT level — exactly
 * `bench/size.mjs`. `gzip -9` reports a different number for the same bytes (measured: 565 vs 579 on
 * the probe kernel), and mixing the two has already produced a confident wrong figure in this repo.
 * Never compare a number from here against one taken with `gzip -9`.
 *
 * **WHAT THIS REFUSES TO DO IS THE POINT.** A harness that bundles three parts, silently drops two,
 * and prints a delightful total is the exact failure this repo keeps hitting: an artifact that reads
 * as a measurement while resting on nothing. So every part must demonstrate a NON-ZERO marginal
 * cost, and a part that does not fails the run. A tree-shaken import contributes zero and would
 * otherwise look like a small page.
 *
 * **AND IT NAMES ITS SUBSTITUTES.** The lean motion core and its standalone transition do not exist
 * yet (the kernel does). Until they do, this measures what stands in for them and says so in the output, loudly,
 * because the resulting figure is an UPPER BOUND and reporting it as the target would be a false
 * claim about the number this tool exists to report.
 */
import { gzipSync } from 'node:zlib';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
/** esbuild ships nested under vite here; resolve by path since vite does not export it. */
const esbuild = require(process.cwd() + '/node_modules/esbuild/lib/main.js');

/**
 * The three parts of a play-once page, each with the code that USES it.
 *
 * `use` matters as much as `from`: an import with no use is tree-shaken to nothing, and the harness
 * would then be measuring an empty bundle while naming three modules. Each snippet touches the part
 * in a way a real page would, and the marginal-cost guard below is what proves it did.
 *
 * `standsIn` is non-null when this is NOT the lean entry. Set it to null the moment the real entry
 * exists — that is the one edit this file should need.
 */
const PARTS = [
  process.env.PAGE_TOTAL_SET === 'engine'
    ? {
      name: 'kernel',
      from: '@verajs/directives/standalone',
      row: 'directives-standalone',
      provides: ['kernel', 'engine'],
      standsIn:
        'PAGE_TOTAL_SET=engine: today\'s FULL engine, `@verajs/directives/standalone` (the engine with core inlined), '
        + 'in the kernel\'s place, the set today\'s motion pack can run on.',
      use: `
        import { wireDirectives } from '@verajs/directives/standalone';
        globalThis.__wire = wireDirectives;
      `,
    }
    : {
      name: 'kernel',
      from: '@verajs/directives/kernel',
      row: 'directives-kernel',
      provides: ['kernel'],
      standsIn: null,
      use: `
        import { wireDirectives } from '@verajs/directives/kernel';
        globalThis.__wire = wireDirectives;
      `,
    },
  {
    name: 'motion core',
    from: '@verajs/directives/motion',
    row: 'directives-motion',
    /** Today's pack is wired through the ENGINE's seams (its parser and expression tier), so a set without the engine
     *  cannot run it. The lean core needs only the kernel; this line changes when it lands. */
    needs: ['engine'],
    standsIn:
      "The LEAN core does not exist. This is today's FULL motion pack, `@verajs/directives/motion` — the whole "
      + 'compiler, every vocabulary, the property table — so the total below is an UPPER BOUND and not the target. '
      + 'And this pack runs on the ENGINE (its parser and expression seams), not on the kernel: until the lean core '
      + 'wires into the kernel, this page could not run as bundled, and the engine it needs is not counted.',
    use: `
      import { motion } from '@verajs/directives/motion';
      globalThis.__wire?.([motion]);
      globalThis.__motion = motion;
    `,
  },
  {
    name: 'transition',
    from: '@verajs/directives/motion',
    absorbedBy: 'motion core',
    standsIn:
      'There is no standalone transition entry. Transition lives INSIDE the motion pack today, so this part adds '
      + 'nothing of its own and its marginal cost is expected to be 0 until it is split out. That is why a zero here '
      + 'is REPORTED rather than treated as the guard firing.',
    use: '',
  },
  ...(process.env.PAGE_TOTAL_GHOST ? [{ name: 'ghost', from: '(plant)', standsIn: null, use: 'const _ghost = 1;' }] : []),
];

const DEFINE = { 'process.env.NODE_ENV': '"production"', __DEV__: 'false' };

/** INSIDE the repo, exactly as `bench/size.mjs` does: esbuild resolves a bare specifier relative to
 *  the IMPORTING file, so an entry in the system temp dir cannot see the workspace at all. */
const dir = mkdtempSync(join(process.cwd(), 'bench', '.page-total-'));

/** Bundle exactly these parts together and weigh the result. */
const weigh = async (parts, label) => {
  const entry = join(dir, `${label}.js`);
  writeFileSync(entry, parts.map((p) => p.use).join('\n'));
  const out = await esbuild.build({
    entryPoints: [entry],
    /** Bypass root tsconfig `paths` so @verajs/* resolves to the shipped dist, not TS source. */
    tsconfigRaw: '{}',
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    write: false,
    absWorkingDir: process.cwd(),
    define: DEFINE,
    logLevel: 'silent',
  });
  const bytes = out.outputFiles[0].contents;
  return { raw: bytes.length, gzip: gzipSync(bytes).length };
};

const active = PARTS.filter((p) => p.use.trim());

/** Everything that can throw runs inside the try, so a failed build still cleans up after itself. */
let total, marginals, alone, whole;
try {
total = await weigh(PARTS, 'all');

/**
 * Marginal cost per part: the page total MINUS the same page without that part.
 *
 * Attributing shared code by marginal cost rather than by standalone size is the honest split — two
 * parts that share a helper would otherwise each be charged for it, and the columns would sum to
 * more than the page.
 */
marginals = [];
for (const part of active) {
  const without = await weigh(PARTS.filter((p) => p !== part), `without-${part.name.replace(/\W/g, '')}`);
  marginals.push({ part, gzip: total.gzip - without.gzip, raw: total.raw - without.raw });
}

/**
 * Standalone sizes, only so the OVERLAP is visible — never as the page figure, and **never compared
 * against `bench/size-snapshot.json`**. That file weighs a whole published `.min.js`; this column
 * weighs the TREE-SHAKEN subset one page actually reaches, so the kernel reads ~1742 here against
 * ~1788 there and neither is wrong. They answer different questions, and mistaking one for the other
 * is the same "which artifact is this a measurement of" error that has cost this repo a revert, three
 * false version claims and a wrong byte report.
 */
alone = [];
for (const part of active) alone.push({ part, ...(await weigh([part], `only-${part.name.replace(/\W/g, '')}`)) });

/**
 * **Each stand-in's WHOLE FILE, beside the snapshot row that names it, and the gap is method, not error.** The
 * snapshot's module rows gzip the shipped `.min.js` itself (terser's output); this tool re-bundles through esbuild,
 * which weighs the same file 2–5% heavier (measured 2026-11-29: 12,715 vs 12,440 for the engine, 28,512 vs 27,160 for
 * the motion pack). Printed so a stand-in that is not the file its row weighs shows as a gap far outside that band.
 */
whole = [];
for (const part of PARTS.filter((p) => p.row)) {
  whole.push({ part, ...(await weigh([{ use: `import * as all from '${part.from}'; globalThis.__all = all;` }], `whole-${part.row}`)) });
}
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const pad = Math.max(...PARTS.map((p) => p.name.length)) + 2;
console.log('\n  PLAY-ONCE PAGE TOTAL — kernel + motion core + transition, one bundle');
console.log('  esbuild, minified, NODE_ENV=production, tree-shaken, zlib.gzipSync (house scale)\n');
console.log(`  ${'part'.padEnd(pad)}  ${'marginal'.padStart(9)}  ${'alone'.padStart(9)}`);
console.log(`  ${'-'.repeat(pad)}  ${'-'.repeat(9)}  ${'-'.repeat(9)}`);
for (const m of marginals) {
  const solo = alone.find((a) => a.part === m.part);
  console.log(`  ${m.part.name.padEnd(pad)}  ${String(m.gzip).padStart(9)}  ${String(solo.gzip).padStart(9)}`);
}
const naive = alone.reduce((n, a) => n + a.gzip, 0);
const snapshot = JSON.parse(readFileSync(join(process.cwd(), 'bench', 'size-snapshot.json'), 'utf8')).modules;
console.log(`  ${'-'.repeat(pad)}  ${'-'.repeat(9)}  ${'-'.repeat(9)}`);
/**
 * **A total is printed only for a set that can run together.** A part that needs something no other part provides
 * makes the bundle a page that cannot work, and its size is then not a page's size: with the real kernel and today's
 * motion pack (which runs on the engine) it read 27,097 B gz for a page that could not animate anything.
 */
const provided = new Set(PARTS.flatMap((p) => p.provides ?? []));
const unmet = PARTS.flatMap((p) => (p.needs ?? []).filter((n) => !provided.has(n)).map((n) => `${p.name} needs the ${n}`));
if (unmet.length) console.log(`  NOT A WORKING PAGE: ${unmet.join('; ')} (${total.gzip} B gz bundled, not a page total)`);
else console.log(`  ${'PAGE TOTAL'.padEnd(pad)}  ${String(total.gzip).padStart(9)}  ${String(naive).padStart(9)}  <- naive sum`);
console.log(`  ${''.padEnd(pad)}  ${String(total.raw).padStart(9)}  raw`);
if (whole.length) {
  console.log('\n  Stand-ins as whole files (esbuild re-bundle) beside the snapshot row (the .min.js gzipped as shipped):');
  for (const w of whole) {
    const row = snapshot[w.part.row]?.gzip;
    console.log(`    ${w.part.name.padEnd(pad)} ${String(w.gzip).padStart(7)}  row ${w.part.row} ${row ?? '?'}  (${row ? `${(((w.gzip - row) / row) * 100).toFixed(2)}%` : 'no row'}, method)`);
  }
}
if (!unmet.length && naive !== total.gzip) {
  console.log(`\n  Adding the entries up ${naive > total.gzip ? 'OVERSTATES' : 'UNDERSTATES'} the page by `
    + `${Math.abs(naive - total.gzip)} B gz — which is why a page total is measured, not summed.`);
}

/**
 * THE GUARD. A part with no marginal cost was tree-shaken away, and every figure above is then a
 * claim about a bundle that does not contain what it names.
 *
 * `transition` is exempt BY NAME and only while it has no entry of its own — an exemption that
 * disappears with its `standsIn`, so it cannot silently outlive the substitution.
 *
 * **PROVEN IN BOTH DIRECTIONS, because a check never seen to fail is not a check.** A part with
 * `use: 'const _ghost = 1;'` exits 1 and names it; the real set exits 0. Verified by reading node's
 * OWN exit code — `node … | tail` hands back `tail`'s status and reports 0 on a failing run, which
 * is how this very check first appeared to pass while failing.
 *
 * **WHAT IT CANNOT CATCH, measured rather than assumed.** An import that is never EXERCISED is not
 * necessarily tree-shaken: replacing motion's `use` with a bare
 * `import { parseMotion } from '@verajs/motion/core';` still produced a large marginal cost, because
 * esbuild keeps a module it cannot prove side-effect-free. So the guard catches "this part
 * contributed nothing", which is the symptom that makes the TOTAL wrong — it does not catch "this
 * part was imported but not used", which makes the total right and the *attribution* generous.
 *
 * **What to do about that second case, since a limit with no remedy is just a disclaimer:** make the
 * `use` EXERCISE the part the way the fixture page does — call the function whose output the page
 * renders, not merely import it — and check the marginal cost MOVES when you do. If exercising a
 * part does not change its marginal cost, the bundler was already keeping the whole module and the
 * attribution was never earned; say so beside the figure rather than quoting it. The guard is the
 * floor, not the standard.
 */
/** A part also measured nothing when it bundles ALONE to an empty output (the gzip of zero bytes, 20 B). The marginal
 *  alone cannot show it: a tree-shaken `const _ghost = 1;` still read +1 B gz marginal (measured 2026-11-29, esbuild's
 *  minified renaming shifts by its dropped binding), so a `<= 0` test let the ghost through and the run exited 0. */
const EMPTY = gzipSync(new Uint8Array(0)).length;
const vanished = marginals.filter((m) => !m.part.absorbedBy
  && (m.gzip <= 0 || alone.find((a) => a.part === m.part).gzip <= EMPTY));
const substitutes = PARTS.filter((p) => p.standsIn);

/**
 * THE EXEMPTION'S OWN GUARD. `absorbedBy` says "this part has no entry of its own yet", which is
 * only ever true while it is standing in. Clearing `standsIn` without clearing `absorbedBy` would
 * leave a part permanently excused from the check — so that combination is an error here rather than
 * a silence there.
 */
const stranded = PARTS.filter((p) => p.absorbedBy && !p.standsIn);
if (stranded.length) {
  console.error(`\n  ✗ STRANDED EXEMPTION: ${stranded.map((p) => p.name).join(', ')} is excused from the`
    + '\n    zero-marginal guard by `absorbedBy`, but no longer declares a `standsIn`. If it now has an'
    + '\n    entry of its own, delete `absorbedBy` so the guard covers it; the exemption must not'
    + '\n    outlive the substitution that justified it.');
  process.exitCode = 1;
}

if (substitutes.length) {
  console.log('\n  ⚠︎ SUBSTITUTES ARE STANDING IN — THIS IS AN UPPER BOUND, NOT THE TARGET:');
  for (const p of substitutes) console.log(`      ${p.name}: ${p.standsIn}`);
  console.log('      Clear each `standsIn` as its real entry lands; the number is the target\'s only when none remain.');
}

if (vanished.length) {
  console.error(`\n  ✗ MEASURED NOTHING for: ${vanished.map((v) => v.part.name).join(', ')}.`
    + '\n    A zero marginal cost, or a part that bundles alone to an empty output, means the import was'
    + '\n    tree-shaken out, so the total above describes'
    + '\n    a bundle that does not contain that part. Give it a `use` that a real page would run.');
  process.exitCode = 1;
} else {
  console.log(`\n  Every part demonstrated a non-zero marginal cost — the total contains what it names.`);
}
console.log();
