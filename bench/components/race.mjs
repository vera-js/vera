/**
 * **Component creation against the leading component libraries** (Brian, 2026-11-25: "if we beat competitors it's
 * fine"). One harness, one race per component (`RACES` below): each arm mounts the same control N times, Vera's own
 * arms, the libraries' equivalents (MUI with React 19 and emotion's default cache, Chakra v3 inside its Provider,
 * Shoelace's cherry-picked element with its light theme linked, each as its docs say), and hand-written HTML with no
 * script (the floor; drawn with the component's own look where bar (a) reads it, below).
 *
 * Timed, after the library has loaded and the page has settled (two frames and 100 ms, for every arm: an arm whose
 * script runs inline starts before the page's first render and reads about 3x cheap, measured) and then spun busy
 * for `RAMP_MS` (100 ms, so the window times a running core, not one slowed by the settle's idle): mounting the N, until
 * the library says it is done (React's first commit by `flushSync`, Shoelace's `updateComplete` on every element,
 * Vera's `flush()`), then one forced layout. Each sample is a fresh page, the arms in a balanced order. Production
 * builds: the React arms bundled by esbuild with NODE_ENV=production and minified; Vera's arms load the bundles a
 * checkout built (`VERA_ROOT`, its `dist/*.min.js`, through the import map its components page writes).
 *
 * BAR (written before the data): per engine, each Vera arm's median <= the fastest competitor's median. A race with a
 * `shell` (an empty custom element around the same markup, never counted as a competitor) also reads bar (a),
 * 2026-12-01: the Vera arm's median minus the empty Vera element's (or the shell's) <= 10% of that empty element's own
 * (Brian, 2026-12-07; it was 10% of the floor's). CONTROL, every
 * sample: when the clock stops, N of the race's controls are already rendered (counted in that same task, through
 * shadow roots), and afterwards the page holds N controls of the race's role whose accessible name is the race's name (Playwright's own
 * computation, across shadow roots), so an arm that rendered nothing cannot read as fast.
 *
 * Run (from bench/): node components/race.mjs <field|checkbox|avatar|inline-edit|tree|tree-form|tree-select|toolbar|button|icon|spinner|select|listbox|select-long|select-long-grouped|select-long-fonts|dialog|dialog-open> [samples per arm|auto] [chromium|firefox|webkit]
 *   VERA_ROOT=<a vera checkout with built dist> (default: this one)
 *   VERA_RACE_CANDIDATE=<another built checkout>: each Vera arm runs three times in the same shuffled race, as the base
 *   (`VERA_ROOT`), a byte-identical copy of it (`A/A`) and the candidate (`cand`, its bundles served under `/cand/`), so
 *   a change is read against the spread between two arms loading the same bytes, interleaved, never against a run minutes
 *   apart. Each plain arm also runs as `/aa` and its copy `/aa2`, the base's bytes on prefixed routes as the candidate's are, and the
 *   verdict reads `CAND <arm>: cand - /aa = point [95% lo, hi], cap: PASSES | UNCLEAR | FAILS` from a seeded bootstrap of that
 *   difference (bundled arms: `cand - base`, every bundle loading from /out/); the A/A pair is printed as the instrument's check.
 *   The candidate has its own copy too, `cand2` (its bytes on `/cand2`; bundled, the same file under another name), and
 *   the CAND line prints `cand2 - cand` beside `A/A - base`, so the spread between two arms loading the candidate's bytes
 *   is measured in the same run, not taken to be the base's.
 *   Bar (a)'s floor and empty element carry the component's look (Brian, 2026-12-06), captured from the base's bytes at
 *   start (`LOOK:` says from what, or why a race keeps its floor); the floor and empty element without it run beside, as
 *   `(bare)`, and each BAR(a) line is followed by its `bare:` reading. VERA_RACE_BARE=1 races the old floor alone;
 *   VERA_RACE_LOOK_PLANT=1 has the floor and the empty element adopt nothing, which the LOOK controls must void.
 *   Under a candidate its instance is read the same way and must draw as the base's (`LOOK cand:`), else the CAND
 *   lines read VOID: a cut that drops part of the look saves the look's work, not the component's.
 *   VERA_RACE_BASE_LOAD=<module>=<module>[,…]: the base checkout ships an arm's module under another package (a split,
 *   switch=checkbox when the switch left checkbox's package), so the base's page, map and bundled entry load the second
 *   name where the arm says the first; the candidate and the plant load what the arm says.
 *   VERA_RACE_CAND_LOOK_PLANT=1 outlines the candidate's instance, which that control must void; it needs a candidate
 *   whose bundles differ from the base's (a byte copy is refused as a candidate), so it runs on the cut it vouches for. A race may declare
 *   `candLookAllows: [property, …]`, written before the data: the candidate's computed style is compared without those
 *   properties (a write it defers from setup), each printed as `allowed, differs` or `allowed, unchanged`. A race may
 *   declare `candLookSelectors: 'counts'`, written before the data, for a cut that rewrites the look's selectors and
 *   not what they match: the rules' match counts are compared by position, the same number of rules and the same
 *   count at each, without their selector text, and each rewritten selector is printed beside the base's. The
 *   computed style of every element is still compared in full, so a rule that matches other elements still voids.
 *   `candLookDropped: [selector, …]`, written before the data, names a rule of the base's look that the cut removes: it
 *   must be in the base's look and match nothing there, and be gone from the candidate's, else the CAND lines are void;
 *   it leaves the base's list before the comparison by position. A name the base's look does not hold refuses the run.
 *   Every candidate race, whatever its floor, also asks whether each candidate arm DRAWS as its base (`DRAWS <arm>:`, bench/drawing.mjs):
 *   each runs the race's own mount once on a page that is never timed, and the elements, their text, boxes and computed styles are
 *   compared through shadow roots. The base against its own copy first: if those differ the run is VOID, by name. A race may declare
 *   `drawsAllows: [{ element, property, why }, …]`, written before the data, for a change that means to change the look.
 *   VERA_RACE_DRAWS_ONLY=1 stops after it. VERA_RACE_DRAWS_PLANT=style|pseudo|shadow|missing|text|box makes one such difference on
 *   each candidate's page, which must void its CAND lines.
 *   VERA_RACE_ARMS=all|verdict|direct: a candidate race's arms; `verdict`, the default with a candidate (see ARMS_MODE below).
 *   VERA_RACE_PLANT_IN_RUN_MS=<ms> adds the plant to the verdict's own run (`P`, see PLANT_IN_RUN_MS below).
 *   VERA_RACE_ROUNDS=1 prints every arm's samples in the order they were taken; a candidate race always does, because
 *   bench/race-verdict.mjs reads its verdict from them (the CAND lines here are not the verdict).
 *   VERA_RACE_FRAME_LIMIT_MS=<ms> bounds the sample's ready wait (Playwright polls it on frames) and its first frame
 *   (30000): a page that draws none stops the run VOID, naming the arm. VERA_RACE_FRAME_PLANT=1 makes every sampled
 *   page's requestAnimationFrame never call back once the page is ready, =ready from before it loads (and the page
 *   never says ready), =look on the
 *   LOOK capture's pages once ready; each must stop the run VOID by its own message. Every ready wait and every frame
 *   wait outside a sample's own bound goes through readyWithin or lookWithin (tests/race-frame-waits.test.mjs). The run holds the machine awake itself (scripts/heavy-batch.mjs), whatever launches it.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { posix } from '../../scripts/fs-path.mjs';
import { heavyBatch, thermalWaitAsync } from '../../scripts/heavy-batch.mjs';
import { launchGuard } from '../launch.mjs';
import { assertWholeBlocks, blockSize, createOrder, runSeed } from '../order.mjs';
import { exitCodeOf } from '../race-verdict.mjs';
import { apart, EACH, keepRoots, readDrawing, said as saidApart } from '../drawing.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const BENCH = join(HERE, '..');
const REPO = join(BENCH, '..');
const VERA_ROOT = process.env.VERA_ROOT ?? REPO;
const CANDIDATE = process.env.VERA_RACE_CANDIDATE;
const RACE = process.argv[2];
/** Samples per arm as asked; by default the smallest whole number of balanced blocks at or above 15 (set once the arms are known). */
const SAMPLES_ASKED = process.argv[3] === 'auto' ? undefined : process.argv[3];
const ENGINE = process.argv[4] ?? 'chromium';
/**
 * A busy spin between the settle and t0, in ms (2026-11-26): on the Apple Silicon laptop these tables are taken on, an
 * idle before a cold sample makes it time a slowed core (a cold window read 27.8 ms after a 30 ms idle, 36.2 ms after
 * 100 ms, 55.3 ms after a second, and 23.7 ms after a 100 ms spin; BROWSER-LEDGER), and a real page does not begin its
 * work after idle. `RAMP_MS=0` times the settled page as before.
 */
const RAMP_MS = Number(process.env.RAMP_MS ?? 100);
/** A control for the candidate's bar: a busy-wait of this many ms added to the candidate's timed mount only (0: none). */
const PLANT_MS = Number(process.env.VERA_RACE_PLANT_MS ?? 0);
/**
 * **A planted build in the same rotation**, for a race whose arms time their own mount (the open races), which the
 * busy-wait above cannot reach. VERA_RACE_PLANTED=<a built checkout>: the candidate plus a burn at each timed call site
 * (a loop of `window.__veraPlantN` integer steps, read once a call), served under /plant/ as each Vera arm's `P`,
 * rotating with base, A/A, /aa and cand, and read as P − cand against the burn it was given: it must arrive (×0.5 to
 * ×1.5) and P − cand must read FAILS (the loss the bar exists to see, seen against the bytes it rides on; P − /aa and
 * P − base are printed beside it, and need not fail when the candidate is itself faster), or that arm's CAND line is VOID. The burn is sized by WORK, never by a clock: at the
 * start, the same loop runs a fixed count on this engine and is timed over tens of ms (coarse clocks are a step in that,
 * not in a sample), which gives the steps a ms; VERA_RACE_PLANT_TOTAL_MS (the burn a sample, written in the bar) over
 * VERA_RACE_PLANT_OPENS (the call sites a sample runs) then sets the count. VERA_RACE_PLANT_COUNT gives the count
 * outright: 0 is the zero control, a P that must read as cand.
 */
const PLANTED = process.env.VERA_RACE_PLANTED;
const PLANT_TOTAL_MS = Number(process.env.VERA_RACE_PLANT_TOTAL_MS ?? 0);
const PLANT_OPENS = Number(process.env.VERA_RACE_PLANT_OPENS ?? 0);
const PLANT_COUNT_GIVEN = process.env.VERA_RACE_PLANT_COUNT === undefined ? undefined : Number(process.env.VERA_RACE_PLANT_COUNT);
if (PLANTED !== undefined) {
  if (CANDIDATE === undefined) throw new Error('VERA_RACE_PLANTED: a planted build is read against a candidate (VERA_RACE_CANDIDATE)');
  if (!(PLANT_OPENS > 0) || (PLANT_COUNT_GIVEN === undefined && !(PLANT_TOTAL_MS > 0)) || (PLANT_COUNT_GIVEN !== undefined && !(Number.isInteger(PLANT_COUNT_GIVEN) && PLANT_COUNT_GIVEN >= 0)))
    throw new Error('VERA_RACE_PLANTED needs VERA_RACE_PLANT_OPENS > 0 and either VERA_RACE_PLANT_TOTAL_MS > 0 or a whole VERA_RACE_PLANT_COUNT >= 0');
}
/**
 * **The plant in the verdict's own run** (VERA_RACE_PLANT_IN_RUN_MS=<ms>), for a race whose arms use the shared timed
 * call: each plain Vera arm also runs as `P`, the candidate's own bundles under /plant/ with this busy-wait after its
 * flush, rotating with base, A/A, /aa and cand. It is read as the planted build is (P − cand must arrive, ×0.5 to ×1.5,
 * and read FAILS, or that arm's CAND line is VOID), so one run carries both the verdict and the proof that it could
 * see a loss, where a second run with the busy-wait on cand took as long again (the select landing of 2026-12-19:
 * two phases of up to 30 min).
 */
const PLANT_IN_RUN_MS = Number(process.env.VERA_RACE_PLANT_IN_RUN_MS ?? 0);
if (PLANT_IN_RUN_MS > 0 && (CANDIDATE === undefined || PLANTED !== undefined || PLANT_MS > 0))
  throw new Error('VERA_RACE_PLANT_IN_RUN_MS: read against a candidate (VERA_RACE_CANDIDATE), and not with VERA_RACE_PLANTED or VERA_RACE_PLANT_MS');
/** Whether a P arm runs: a planted build, or the candidate planted in this run. */
const HAS_PLANT = PLANTED !== undefined || PLANT_IN_RUN_MS > 0;
/**
 * **Which arms a candidate race times** (VERA_RACE_ARMS): `verdict`, the default whenever a candidate is set (Brian, 2026-12-19:
 * landings race only what their verdict reads; the scoreboard races, run without a candidate, carry the rivals), only the arms a CAND
 * line reads, so every rival arm (as VERA_RACE_VERA_ONLY=1), bar (a)'s floor, empty element and shell, their bare and A/A
 * copies, its bar plant and the race's own Vera A/A are left out of the rotation (on a Firefox select cell 6 of 13 arms, read by no CAND line; bar (a) is in no
 * verdict against the base, and its plant guards only bar (a)); `direct` also leaves out every bundled arm, for a
 * machine whose bundled cells another one decides (select, Firefox: 30 min a phase with them). Their pages are still
 * written, so the LOOK controls read as before. `all` times every arm (a candidate race that wants the rivals too); it is
 * the default without a candidate, where bar (a) and bar (b) are read.
 */
const ARMS_MODE = process.env.VERA_RACE_ARMS ?? (CANDIDATE === undefined ? 'all' : 'verdict');
if (!['all', 'verdict', 'direct'].includes(ARMS_MODE)) throw new Error(`VERA_RACE_ARMS must be all, verdict or direct, got ${ARMS_MODE}`);
if (ARMS_MODE !== 'all' && CANDIDATE === undefined) throw new Error(`VERA_RACE_ARMS=${ARMS_MODE}: only a candidate race leaves arms out (bar (a) is read without one)`);
/**
 * **Every page is cross-origin isolated** (COOP same-origin + COEP require-corp, 2026-11-27), and Firefox is launched with
 * `privacy.reduceTimerPrecision` off: isolated, an engine gives `performance.now()` its fine resolution instead of whole
 * milliseconds (on this laptop: Firefox's step 1 ms without it, under 0.1 µs with it; WebKit's 20 µs with it), so a
 * ~30 ms sample is read in far more than thirty steps. Everything the pages load is served from this origin, so the policy blocks nothing. Each sample
 * asserts `crossOriginIsolated`, and the race prints the smallest step the clock took, as `bench/dom/race.mjs --coi` does.
 */
const ISOLATION = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' };
const LAUNCH = {
  headless: false,
  /**
   * VERA_FIREFOX_NO_A11Y=1 also turns Firefox's accessibility engine off (`accessibility.force_disabled`): the control
   * for whether a cost is accessible-tree updates, which on Windows something (an IME, a UIA client) often has on, as it
   * would for a real user there. The race's role count is Playwright's own computation, unaffected.
   */
  ...(ENGINE === 'firefox'
    ? {
        firefoxUserPrefs: {
          'privacy.reduceTimerPrecision': false,
          'privacy.reduceTimerPrecision.unconditional': false,
          ...(process.env.VERA_FIREFOX_NO_A11Y === '1' ? { 'accessibility.force_disabled': 1 } : {}),
        },
      }
    : {}),
};
const OUT = join(HERE, '.out');
mkdirSync(OUT, { recursive: true });
/** The settle before t0 in ms (100; VERA_RACE_SETTLE_MS to drain work a page leaves pending). */
const SETTLE_MS = Number(process.env.VERA_RACE_SETTLE_MS ?? 100);
/**
 * The longest the sample's first frame may take, in ms (30000; VERA_RACE_FRAME_LIMIT_MS). The sample waits on two frames
 * before it times anything, and a page that draws none waited there for ever: an unattended Firefox run once sat ten
 * minutes on its first sampled page with nothing printed. Past the limit the sample returns that it saw no frame and the
 * run stops VOID, naming the arm.
 */
const FRAME_LIMIT_MS = Number(process.env.VERA_RACE_FRAME_LIMIT_MS ?? 30000);
/** The whole sample's call, in ms: a page frozen past its own timers, which cannot report the missing frame, stops here. */
const SAMPLE_LIMIT_MS = FRAME_LIMIT_MS + 90000;
/** `work`, or a refusal with `why` once `ms` have passed; the timer goes when the work settles first. */
const within = (work, ms, why) => {
  let timer;
  const late = new Promise((_, refused) => {
    timer = setTimeout(() => refused(new Error(why)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};
/** Every ready wait: Playwright polls it on frames, so a page that draws none stalls here. Bounded at the frame limit and
 *  named, with whatever the page threw (a page that failed to start is not ready either). */
const readyWithin = async (page, arm, said, where = '') => {
  try {
    await page.waitForFunction(() => window.ready === true, null, { timeout: FRAME_LIMIT_MS });
  } catch (error) {
    if (error?.name !== 'TimeoutError') throw error;
    throw new Error(`VOID: ${where}the page drew no frame during the ready wait: ${arm}, ${ENGINE} (${FRAME_LIMIT_MS / 1000} s: display off, session locked, window hidden, or the page failed; page errors: ${said.join(' | ') || 'none'})`);
  }
};
/** The LOOK capture's reads each wait two frames: bounded at the frame limit, by name. */
const lookWithin = (work, arm) => within(work, FRAME_LIMIT_MS, `VOID: LOOK ${arm}: the page drew no frame in ${FRAME_LIMIT_MS / 1000} s while its look was read: display off, session locked or window hidden`);
/** A LOOK page, ready: its errors kept for the ready wait's message; VERA_RACE_FRAME_PLANT=look stalls its frames after. */
const lookPage = async (browser, origin, arm) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const said = [];
  page.on('pageerror', (e) => said.push(e.message));
  await page.addInitScript(keepRoots);
  await page.goto(`${origin}/page/${encodeURIComponent(arm)}`);
  await readyWithin(page, arm, said, 'LOOK ');
  if (process.env.VERA_RACE_FRAME_PLANT === 'look') await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  return page;
};
/** Foreign bytes: a module of about 60 KB that defines and exports, and calls nothing. */
/** The icon race's image, as a file for the arm whose docs load an icon by URL (Shoelace's `src`). */
const CHECK_PATH = 'M4 10l4 4 8-8';
/** The select race's five options, as every arm writes them. */
const FLAVORS = ['Vanilla', 'Chocolate', 'Strawberry', 'Pistachio', 'Mango'];
const NATIVE_OPTIONS = FLAVORS.map((f) => `<option value="${f.toLowerCase()}">${f}</option>`).join('');
/** The radio-group race's three choices, the first checked, as every arm writes them. */
const VIEWS = ['List', 'Grid', 'Board'];
const RADIOS = VIEWS.map((v, j) => `<label><input type="radio" name="view§" value="${v.toLowerCase()}"${j ? '' : ' checked'}> ${v}</label>`).join('');
/** The listbox race's 200 rows. */
const ROWS = Array.from({ length: 200 }, (_, i) => `Row ${i + 1}`);
/** <vera-select>'s declared attributes: the select race's empty element and the listbox race's declare the same. */
const SELECT_ATTRIBUTES = ['multi', 'placeholder', 'disabled', 'searchable', 'creatable', 'remote', 'loading', 'required', 'name', 'required-message', 'search-placeholder', 'empty-message', 'overflow-message', 'results-message', 'results-message-zero', 'results-message-one', 'results-message-two', 'results-message-few', 'results-message-many', 'results-message-other', 'loading-message', 'create-message', 'remove-message', 'clearable', 'clear-message', 'aria-label', 'aria-labelledby'];
/** The listbox race's timing of its opens, shared by its floor page and its empty element. */
const OPEN_TIMING = `/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
`;
/** The dialog race's form, inside every closed dialog. */
const DIALOG_BODY = '<h2>Edit profile</h2><form method="dialog"><label>Name <input name="name" autofocus></label><button value="cancel" formnovalidate>Cancel</button><button value="save">Save</button></form>';
/** The popover open race's trigger and popover, as the popover's README writes one. */
const POPOVER_PARTS = '<button type="button" popovertarget="filters§" data-race-trigger>Filters</button><div id="filters§" data-race-layer popover data-vera-popover aria-label="Filters"><label><input type="checkbox" name="stock"> In stock</label><label><input type="checkbox" name="sale"> On sale</label><button type="button" popovertarget="filters§" popovertargetaction="hide">Done</button></div>';
/**
 * The open races' loop (after OPEN_TIMING, whose `until` and `shown` it uses): trigger i's open timed, the one before
 * closed first. Each race sizes its count so its floor sums to about 20 ms or more on Chromium, above every engine's
 * clock step (Chromium samples: 0.14 to 0.20 ms a popover, 0.06 to 0.09 ms a tooltip).
 */
const EACH_TIMING = `const timedEach = async (open, close, layerAt) => {
  let sum = 0;
  for (let i = 0; i < triggers.length; i++) {
    if (i > 0) {
      await close(i - 1);
      await until(() => !shown(() => layerAt(i - 1)));
    }
    const t = performance.now();
    await open(i);
    await until(() => shown(() => layerAt(i)));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};`;
/** The tooltip open race's trigger and tooltip, as the tooltip's README writes one. */
const TOOLTIP_PARTS = '<button type="button" aria-describedby="save-tip§" data-race-trigger>Save</button><span id="save-tip§" data-race-layer data-vera-tooltip popover="manual">Saves a draft</span>';
/**
 * The open races' floors (Brian, 2026-12-08: the floor is the platform doing the same job, and a popover's or a
 * tooltip's job includes standing at its trigger), looked as every floor is (Brian, 2026-12-06): the platform's own
 * opening and anchor positioning, no script, drawn and placed by the very sheet the package adopts. That sheet is
 * linked from the package's dist file, which is the text its built bundle hands `replaceSync`, and the page is ready
 * only once it has loaded. The popover's trigger names an anchor inline, its copy's own (one name on many elements is
 * slow to lay out on Chromium), that its layer is positioned against, as the popover package's stand-in does; the
 * tooltip opens with `showPopover({ source })`, whose implicit anchor the tooltip package uses too.
 */
const lookedFloor = (name) => `await new Promise((loaded, failed) => { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = '/packages/components/${name}/dist/vera-${name}.css'; link.onload = loaded; link.onerror = () => failed(new Error('[vera] the ${name} floor could not load its look')); document.head.append(link); });`;
const POPOVER_FLOOR_PARTS = POPOVER_PARTS.replace(' data-race-trigger>', ' data-race-trigger style="anchor-name: --race-filters§">').replace(' data-race-layer ', ' data-race-layer style="position-anchor: --race-filters§" ');
if (POPOVER_FLOOR_PARTS.split('style=').length !== 3) throw new Error('[vera] the popover floor did not reach its trigger and layer');
/**
 * A package with no element, imported by its bundle's URL beside core's (the import map lists only packages with a
 * demo), so a candidate's page, whose map moves core under /cand/, loads the candidate's bundle too.
 */
/** renderer-prepare's attribute counts per tag, each its own row (L190's bar). */
const PREP_COUNTS = [1, 10, 40];
/** The names a tag's `<p>` carries: distinct, `a0` … `a<A-1>`. */
const PREP_NAMES = (a) => Array.from({ length: a }, (_, j) => `a${j}`);
/** A name is bound when it is odd, or the only one; the rest are static. */
const prepBound = (a, j) => a === 1 || j % 2 === 1;
/** The `<p>` as it renders (bound values are 'b', static 's'): the floor's markup. */
const prepParagraph = (a) => `<p ${PREP_NAMES(a).map((name, j) => `${name}="${prepBound(a, j) ? 'b' : 's'}"`).join(' ')}>x</p>`;
/**
 * The arm's setup, off the clock: n tags, each with its own template literal source (a `new Function` apiece, so each has
 * its own strings and prepares once), defined as light elements whose render is that literal.
 */
const prepDefine = (a, n) => {
  const literal = `<p ${PREP_NAMES(a).map((name, j) => (prepBound(a, j) ? `${name}=\${v}` : `${name}="s"`)).join(' ')}>x</p>`;
  return `const { define, html } = await import('@verajs/core');
const LITERAL = ${JSON.stringify(literal)};
for (let i = 0; i < ${n}; i++) {
  const draw = new Function('html', 'v', 'return html\`' + LITERAL + '\`;');
  define('x-prep-' + i, () => () => draw(html, 'b'));
}`;
};
const bundleOf = (name) => `await import(new URL('../../components/${name}/dist/vera-${name}.min.js', import.meta.resolve('@verajs/core')).href);`;
/**
 * An open race's page body: `count` copies of `parts` (`§` their index), then each trigger opened once, in order, each
 * open timed to its layer drawn and laid out, the one before closed first, off the clock (`open` and `close` are
 * statements on the index `i`). `head` goes first: a Vera arm's bundle.
 */
const openPage = (count, parts, open, close, head = '') => `${head ? `${head}\n` : ''}document.body.insertAdjacentHTML('beforeend', Array.from({ length: ${count} }, (_, i) => ${JSON.stringify(parts)}.replaceAll('§', i)).join(''));
const triggers = [...document.querySelectorAll('[data-race-trigger]')];
const layers = [...document.querySelectorAll('[data-race-layer]')];
${OPEN_TIMING}
${EACH_TIMING}
window.mount = () => timedEach((i) => { ${open} }, (i) => { ${close} }, (i) => layers[i]);`;
/** The menu race's trigger and items, as the menu's README writes them; `§` makes each menu's id its own. */
const MENU_PARTS = '<button slot="trigger" popovertarget="actions§" data-race-trigger>Actions</button><div slot="menu" id="actions§" popover="auto"><button value="rename">Rename <kbd>F2</kbd></button><a href="/export">Export…</a><hr><button role="menuitemcheckbox" aria-checked="true" value="wrap">Word wrap</button><button value="delete" aria-disabled="true">Delete</button></div>';
const ALERT_PARTS = '<h3 data-race-title>Storage almost full</h3><p>2% left. <a href="/plans">See plans</a></p><button type="button" data-vera-part="close" aria-label="Dismiss">×</button>';
const TOAST_PARTS = '<div data-variant="success" data-race-toast>Order placed</div>';
const CAROUSEL_PARTS = '<ul data-race-list><li>Garden room</li><li>Sea room</li><li>Attic</li><li>Cellar</li></ul><button type="button" data-vera-part="previous" hidden>Previous</button><button type="button" data-vera-part="next" hidden>Next</button><div data-vera-part="pages"></div>';
/** The menu-open race's menus: the menu race's, each in its element, its popover marked as the layer each open waits for. */
const MENU_OPEN_PARTS = `<vera-menu>${MENU_PARTS.replace('popover="auto"', 'popover="auto" data-race-layer')}</vera-menu>`;
/** Its floor: the same markup with no script, anchored at its trigger as the platform does it. */
const MENU_OPEN_FLOOR_PARTS = MENU_PARTS.replace(' data-race-trigger>', ' data-race-trigger style="anchor-name: --race-actions§">').replace('popover="auto"', 'popover="auto" data-race-layer style="position-anchor: --race-actions§"');
writeFileSync(join(OUT, 'check.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg>`);
writeFileSync(join(OUT, 'foreign.js'), Array.from({ length: 700 }, (_, i) => `export function f${i}(a, b) { const c = a * ${i} + b; return c > ${i} ? [c, a] : { a, b, c }; }`).join('\n'));

/**
 * The otp-input race's field, as the otp-input README writes it but named by `aria-label`: the README's label wraps the
 * element, and the look control captures one instance from its custom element's root.
 */
const OTP_FIELD = '<input aria-label="Code from the text message" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required>';
/** The tag-input race's parts, as the tag-input README writes them: one chosen tag and the field that adds one. */
const TAG_PARTS = '<fieldset><legend>Topics</legend><ul data-vera-part="list"><li><label><input type="checkbox" name="topic" value="css" checked> css</label></li></ul><label>Add a topic <input name="topic"></label></fieldset>';
/** The file-input race's field, as the file-input README writes it. */
const FILE_FIELD = '<label>Photos, up to 3 of 5 MB <input type="file" name="photos" accept="image/*" multiple></label>';
/** One textarea as the textarea README writes it, auto-growing, marked for the CONTROL (`§` makes each id its own). */
const TEXTAREA_ONE = '<div data-race-trigger><label for="notes§">Notes</label><textarea id="notes§" name="notes" rows="4" data-vera-textarea data-vera-autosize></textarea></div>';
/** One slider as the range README writes it: the author's labeled `<input type="range">` and a value text (`§` makes each id its own). */
const RANGE_PARTS = '<label for="volume§">Volume</label> <span data-vera-part="value"></span><input id="volume§" name="volume" type="range" value="40">';
/** The combobox race's suggestions, as the combobox demo writes them. */
const CITIES = ['Oslo', 'Paris', 'Porto', 'Prague', 'São Paulo', 'Zürich'];
/** One combobox as the combobox README writes it: the author's labeled `<input list>` and its `<datalist>` (`§` makes each id its own). */
const COMBOBOX_PARTS = `<label>City <input name="city" list="cities§"></label><datalist id="cities§">${CITIES.map((c) => `<option>${c}</option>`).join('')}</datalist>`;
/** The disclosure race's accordion: three questions, each closed, as the disclosure README writes them. */
const DISCLOSURE_ITEMS = [
  ['When does it ship?', 'The next working day.'],
  ['Can I send it back?', 'For 30 days.'],
  ['Is gift wrap free?', 'Yes, at checkout.'],
];
/** Vera's accordion and the floor: the platform's `<details>`, one open at a time by a shared `name` (`§` makes it each group's own). */
const DISCLOSURE_GROUP = `<div data-vera-accordion data-race-trigger>${DISCLOSURE_ITEMS.map(([q, a]) => `<details name="faq§"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
/** A React arm's entry: `items(h, n)` builds the n elements, `wrap(h, items)` the root they render in. */
const reactEntry = (imports, items, wrap = 'h("div", null, items)') => `import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
${imports}
window.mount = (n) => {
  const box = document.createElement('div');
  document.body.append(box);
  const items = [];
  for (let i = 0; i < n; i++) items.push(${items});
  flushSync(() => createRoot(box).render(${wrap}));
};
window.ready = true;`;

/** A Shoelace arm's entry: `make` sets up one element `el`. */
const shoelaceEntry = (path, tag, make) => `import '@shoelace-style/shoelace/dist/components/${path}';
await customElements.whenDefined('${tag}');
window.mount = async (n) => {
  const box = document.createElement('div');
  for (let i = 0; i < n; i++) {
    const el = document.createElement('${tag}');
    ${make}
    box.append(el);
  }
  document.body.append(box);
  await Promise.all([...box.children].map((el) => el.updateComplete));
};
window.ready = true;`;

/** The tabs race's sample: three tabs, each over a short panel; only the first panel shows. */
const TAB_NAMES = ['Overview', 'Specs', 'Reviews'];
const TAB_TEXT = ['A light frame and a long battery.', 'Weight 1.2 kg, 14 hours.', 'Four and a half stars from 210 buyers.'];
const TAB_PANELS = TAB_NAMES.map((t, j) => `<section data-value="${t.toLowerCase()}"${j ? ' hidden' : ''}>${TAB_TEXT[j]}</section>`).join('');

/** The tree race's sample: three folders of four files, then two files; ids unique within one tree. */
const FILE_TREE = [
  ...['src', 'tests', 'docs'].map((folder) => ({
    id: folder,
    name: folder,
    children: ['index.ts', 'a.ts', 'b.ts', 'c.ts'].map((file) => ({ id: `${folder}/${file}`, name: file })),
  })),
  { id: 'README.md', name: 'README.md' },
  { id: 'LICENSE', name: 'LICENSE' },
];
/** FILE_TREE as markup: `open` and `close` wrap the top level, `leaf(name)` and `branch(name, kids)` write each node. */
const fileList = (open, close, leaf, branch) => {
  const write = (nodes) => nodes.map((node) => (node.children ? branch(node.name, write(node.children)) : leaf(node.name))).join('');
  return open + write(FILE_TREE) + close;
};
const VERA_TREE = `<vera-tree>${fileList('<ul aria-label="Files">', '</ul>', (name) => `<li><span>${name}</span></li>`, (name, kids) => `<li aria-expanded="true"><span>${name}</span><ul>${kids}</ul></li>`)}</vera-tree>`;

/** The toolbar race's five buttons, the same names in every arm. */
const TOOL_NAMES = ['Bold', 'Italic', 'Underline', 'Undo', 'Redo'];
const TOOL_BUTTONS = TOOL_NAMES.map((name) => `<button type="button">${name}</button>`).join('');

/**
 * Each race: N, the control (role and name every sample must hold N of), Vera's arms (markup, the components they
 * load, and `ran`: the marks each element's setup writes, N of each, so an arm whose script never ran fails, since its
 * plain inputs alone hold the role and name), the competitors' entries, and the floor's markup (`§` is the element's index, for ids
 * and names, in the floor and in a Vera arm's markup alike: 200 radio groups sharing one name would be one group).
 */
/**
 * **A long select against its own base** (`vsBase`): no floor, no empty element, no competitors, so bar (a) and bar (b)
 * are not read; the verdict is the candidate's CAND line against the base. One select of 1,500 options, built and settled
 * before the clock; the timed sample is one sequence, each step to its own stop, summed: (1) the open, to row 0 shown;
 * (2) the list scrolled to its end, to row 1499 shown; (3) "z" typed, to the one "Zeta" row (index 1200) active and shown,
 * its `aria-activedescendant` naming that row; (4) with `searchable` set between steps, off the clock, "Row 14" searched,
 * to its first match shown at index 0. Each step's time is kept and its median printed under the verdict, read, not
 * judged: a sum can hide a step that loses beside one that wins. A step that never arrives gives up after 5 s and the
 * CONTROL reads it; a wrong active row is a page error, which the CONTROL also reads.
 */
const LONG_COUNT = 1500;
const LONG_ZETA = 1200;
const longSelect = (variant) => ({
  n: 1,
  role: null,
  atStop: '[role="option"][data-index="0"]',
  visible: true,
  name: null,
  look: false,
  vsBase: true,
  competitors: {},
  vera: {
    [`vera select (${variant})`]: {
      load: variant === 'fonts' ? ['select', 'select/fonts'] : ['select'],
      ran: [],
      mountOwn: true,
      define: `${OPEN_TIMING}
document.body.insertAdjacentHTML('beforeend', '<vera-select aria-label="Rows"></vera-select>');
const select = document.querySelector('vera-select');
let options = Array.from({ length: ${LONG_COUNT} }, (_, i) => ({ label: i === ${LONG_ZETA} ? 'Zeta' : 'Row ' + i, value: 'r' + i${variant === 'grouped' ? ", group: 'Group ' + Math.floor(i / 500)" : ''} }));
${variant === 'fonts' ? "const { fontOptions } = await import('@vera-components/select/fonts');\noptions = fontOptions(options.map((option) => ({ ...option, value: '\"Vera ' + option.value + '\", serif' })));" : ''}
select.options = options;
flush();
/** Off the clock: the window (a candidate's) loads and draws, and the page settles. */
await new Promise((settled) => setTimeout(settled, 300));
await new Promise((framed) => requestAnimationFrame(() => requestAnimationFrame(framed)));
const root = select.shadowRoot;
const row = (at) => () => root.querySelector('[role="option"][data-index="' + at + '"]');
const list = () => root.querySelector('[part="list"]');
const trigger = () => root.querySelector('[part="trigger"]');
const step = async (act, ready, into) => {
  const t = performance.now();
  act();
  await until(ready);
  void document.body.offsetHeight;
  into.push(performance.now() - t);
};
window.mount = async () => {
  const steps = [];
  /** A planted build counts its burn's call sites: the timed sequence's count sizes VERA_RACE_PLANT_OPENS. */
  const calls = globalThis.__veraPlantCalls ?? 0;
  await step(() => select.open(), () => shown(row(0)), steps);
  /** Whether this page's select drew a window: read by the CONTROL, so a page that raced the fallback is seen. */
  window.raceWindowed = root.querySelector('[part="gap"]') !== null;
  await step(() => { list().scrollTop = list().scrollHeight; }, () => shown(row(${LONG_COUNT - 1})), steps);
  await step(
    () => trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true, cancelable: true })),
    () => row(${LONG_ZETA})()?.hasAttribute('data-active') === true && shown(row(${LONG_ZETA})),
    steps,
  );
  const zeta = row(${LONG_ZETA})();
  if (zeta === null || trigger().getAttribute('aria-activedescendant') !== zeta.id)
    reportError(new Error('[race] type-ahead: the active row is not Zeta (' + trigger().getAttribute('aria-activedescendant') + ')'));
  select.setAttribute('searchable', '');
  await new Promise((framed) => requestAnimationFrame(() => requestAnimationFrame(framed)));
  const search = root.querySelector('[part="search"]');
  await step(() => { search.value = 'Row 14'; search.dispatchEvent(new Event('input', { bubbles: true })); }, () => shown(row(0)) && row(0)().textContent.includes('Row 14'), steps);
  window.raceSteps = steps;
  window.raceCalls = (globalThis.__veraPlantCalls ?? 0) - calls;
  return steps.reduce((sum, ms) => sum + ms, 0);
};`,
    },
  },
});
/** What each step of a long-select sample times, for its medians. */
const LONG_STEPS = ['open', 'scroll to end', 'type-ahead', 'search'];

/**
 * **A directive moving with its element, against its own base** (`vsBase`, DIR-MOVE): the directives engine's and the
 * kernel's own work, with a probe directive whose setup does nothing but note the root it ran under, so what is timed is
 * the engine's path. N elements `<p data-vd-probe>`; each sample one of three things, to the observer's records run
 * (the timed function returns after a microtask turn, and the harness stops after another):
 *   - add: N fresh elements appended to the document (every first activation writes its home);
 *   - reorder: N live elements reversed within the document (the removal path's one root compare a node, no restart);
 *   - move: N live elements moved from the document into an activated shadow root (the candidate restarts each one
 *     there; main has done so since DIR-MOVE landed, so the base does too).
 * CONTROL, on every page: `add` and `reorder` end with N setups in the document and none elsewhere; `move` ends
 * with N setups in the shadow root on every page (a page error otherwise).
 */
const DIRMOVE_N = 300;
const dirMovePage = (kind, kernel) => `const base = import.meta.resolve('@verajs/core');
const { wireDirectives, ${kernel ? 'observe' : 'activate'} } = await import(new URL('../../directives/dist/${kernel ? 'vera-directives-core' : 'vera-directives'}.min.js', base).href);
const homes = new Map();
const note = (el) => { const root = el.getRootNode(); homes.set(root, (homes.get(root) ?? 0) + 1); };
wireDirectives(${kernel ? "{ name: 'probe', init: (el) => { note(el); } }" : "[{ name: 'probe', value: 'literal', setup: (el) => { note(el); } }]"});
const CAND = /( cand2?| P)$/.test(decodeURIComponent(location.pathname));
const html = '<p data-vd-probe><span class="label">x</span></p>'.repeat(${DIRMOVE_N});
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
let box = null;
let shadow = null;
${kind === 'add' ? '' : `box = document.createElement('div');
box.innerHTML = html;
document.body.append(box);
${kind === 'move' ? `const host = document.createElement('div');
shadow = host.attachShadow({ mode: 'open' });
document.body.append(host);
${kernel ? '' : 'activate(shadow);'}` : ''}
await turn();
await turn();`}
homes.clear();
window.mount = async () => {
  const s = [performance.now()];
  ${kind === 'add' ? `box = document.createElement('div');
  box.innerHTML = html;
  document.body.append(box);` : kind === 'reorder' ? `for (let i = 1; i < ${DIRMOVE_N}; i++) box.insertBefore(box.children[i], box.firstElementChild);` : 'shadow.append(...box.children);'}
  s.push(performance.now());
  await null;
  s.push(performance.now());
  window.steps = s;
  const want = ${kind === 'move' ? `[[shadow, ${DIRMOVE_N}]]` : kind === 'add' ? `[[document, ${DIRMOVE_N}]]` : '[]'};
  queueMicrotask(() => {
    const got = [...homes].map(([root, count]) => (root === document ? 'document' : 'shadow') + ' ' + count).sort().join(', ');
    const expected = want.map(([root, count]) => (root === document ? 'document' : 'shadow') + ' ' + count).sort().join(', ');
    if (got !== expected) throw new Error('[vera] CONTROL ' + ${JSON.stringify(kind)} + ': setups ' + (got || 'none') + ', expected ' + (expected || 'none'));
  });
};`;
const dirMove = (kind, kernel) => ({
  n: 1,
  role: null,
  atStop: '[data-vd-probe]',
  atStopEach: DIRMOVE_N,
  name: null,
  look: false,
  vsBase: true,
  competitors: {},
  vera: { [`${kernel ? 'kernel' : 'engine'} ${kind}`]: { load: [], ran: [], mountOwn: true, markup: '', define: dirMovePage(kind, kernel) } },
});

/**
 * The scoped-css race's 20 texts, and for its served arm each one's hash and rules, from the checkout's own pipeline (a
 * server or build step would write them so). Computed for that race only.
 */
const SCOPED_TEXTS = Array.from({ length: 20 }, (_, k) => `:scope { padding-top: ${k}px } .label { color: rgb(${k * 10} 0 0) }`);
const SCOPED_SERVED =
  RACE === 'scoped-css'
    ? await (async () => {
        const { scopeCss } = await import(pathToFileURL(join(VERA_ROOT, 'packages/shared-utils/dist/vera-shared-utils.min.js')).href);
        return SCOPED_TEXTS.map((text) => scopeCss(text, 'vd'));
      })()
    : [];
/** The scoped-css plant: a busy-wait after the work, sized from a pilot's V/V2 spread (3x), set by hand per engine. */
const SCOPED_PLANT_MS = Number(process.env.VERA_RACE_SCOPED_PLANT_MS ?? 0);
/** A scoped-css arm's timed window: the 200 elements built and appended, then `work` (activation, a busy-wait). */
const scopedMount = (head, element, work) => `window.mount = (n) => {
  const s = [performance.now()];
  ${head}
  const box = document.createElement('div');
  let html = '';
  for (let i = 0; i < n; i++) html += ${element};
  box.innerHTML = html;
  s.push(performance.now());
  document.body.append(box);
  s.push(performance.now());
  ${work}
  s.push(performance.now());
  window.steps = s;
};`;
const SCOPED_DIRECTIVES = (entry, name) => `const base = import.meta.resolve('@verajs/core');
const { wireDirectives, activate } = await import(new URL('../../directives/dist/vera-directives.min.js', base).href);
const { ${name} } = await import(new URL('../../styles/dist/${entry}.min.js', base).href);
wireDirectives([${name}]);`;
const scopedFull = (plantMs) => ({
  load: [],
  ran: ['[data-race-css][data-vd-css]:not([data-vd-css*=" "])'],
  mountOwn: true,
  define: `${SCOPED_DIRECTIVES('vera-styles-css', 'scopedCss')}
const TEXTS = ${JSON.stringify(SCOPED_TEXTS)};
${scopedMount('', `'<p data-race-css data-vd-css="' + TEXTS[i % 20] + '"><span class="label">x</span></p>'`, `activate(box);
  flush();${plantMs > 0 ? `
  { const e = performance.now() + ${plantMs}; while (performance.now() < e); }` : ''}`)}`,
  markup: '<p data-race-css data-vd-css=":scope { padding-top: 1px }"><span class="label">x</span></p>',
});

/**
 * **The engine's attribute-record path, against its own base** (`vsBase`): N elements, each with one live directive,
 * timed to the observer's records run (three microtask turns inside the timed function, so a record queued by a write
 * made during the first run is run too, and the harness stops after one more):
 *   - set: the author writes a new value on N live elements; each record rebuilds its instance (one setup each, on
 *     every arm);
 *   - echo: N fresh elements carry a directive whose apply writes its value back as `#<value>` (as the css directive
 *     writes its hash); the base takes that write for a new value and applies again from it, the candidate keeps the
 *     instance it has.
 * CONTROL, on every page: `set` ends with N setups; `echo` ends with N applies on a candidate or planted page and
 * 2N on a base page, and every element's attribute starts with `#` (a page error otherwise).
 */
const DIRATTR_N = 300;
const dirAttrPage = (kind) => `const base = import.meta.resolve('@verajs/core');
const { wireDirectives } = await import(new URL('../../directives/dist/vera-directives.min.js', base).href);
let count = 0;
wireDirectives([
  { name: 'probe', value: 'literal', setup: () => { count++; } },
  { name: 'echo', value: 'literal', apply: (el, value) => { count++; if (!value.startsWith('#')) el.setAttribute('data-vd-echo', '#' + value); } },
]);
const CAND = /( cand2?| P)$/.test(decodeURIComponent(location.pathname));
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
let box = null;
let round = 0;
${kind === 'set' ? `box = document.createElement('div');
box.innerHTML = '<p data-vd-probe="a0"><span class="label">x</span></p>'.repeat(${DIRATTR_N});
document.body.append(box);
await turn();
await turn();` : ''}
window.mount = async () => {
  count = 0;
  round++;
  const s = [performance.now()];
  ${kind === 'set' ? `for (const p of box.children) p.setAttribute('data-vd-probe', 'a' + round);` : `box = document.createElement('div');
  box.innerHTML = '<p data-vd-echo="t"><span class="label">x</span></p>'.repeat(${DIRATTR_N});
  document.body.append(box);`}
  s.push(performance.now());
  await null;
  await null;
  await null;
  s.push(performance.now());
  window.steps = s;
  const want = ${kind === 'set' ? `${DIRATTR_N}` : `CAND ? ${DIRATTR_N} : ${2 * DIRATTR_N}`};
  queueMicrotask(() => {
    if (count !== want) throw new Error('[vera] CONTROL ' + ${JSON.stringify(kind)} + ': ' + count + ' setups, expected ' + want);
    ${kind === 'echo' ? `for (const p of box.children) if (!p.getAttribute('data-vd-echo').startsWith('#')) throw new Error('[vera] CONTROL echo: a value not written back');` : ''}
  });
};`;
const dirAttr = (kind) => ({
  n: 1,
  role: null,
  atStop: `[data-vd-${kind === 'set' ? 'probe' : 'echo'}]`,
  atStopEach: DIRATTR_N,
  name: null,
  look: false,
  vsBase: true,
  competitors: {},
  vera: { [`engine attr ${kind}`]: { load: [], ran: [], mountOwn: true, markup: '', define: dirAttrPage(kind) } },
});

/** An avatar around the author's image: a 40 px square of one color, in the address itself. */
const AVATAR = `<vera-avatar name="Ada Lovelace"><img alt="Ada Lovelace" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40'/%3E%3C/svg%3E"></vera-avatar>`;
const RACES = {
  'dirmove-add': dirMove('add', false),
  'dirmove-reorder': dirMove('reorder', false),
  'dirmove-move': dirMove('move', false),
  'dirmove-add-kernel': dirMove('add', true),
  'dirmove-reorder-kernel': dirMove('reorder', true),
  'dirmove-move-kernel': dirMove('move', true),
  'dirattr-set': dirAttr('set'),
  'dirattr-echo': dirAttr('echo'),
  field: {
    n: 300,
    role: 'textbox',
    /** What the clock must already see rendered when it stops: N of these, in light DOM or any shadow root. */
    atStop: 'input[type="email"]',
    name: 'Email',
    vera: {
      'vera field+input': {
        load: ['field', 'input'],
        ran: ['vera-field[data-vera-field]', 'input[data-vera-input]'],
        markup: `<vera-field><label>Email</label><vera-input><input type="email"></vera-input><small data-vera-part="hint">We'll never share it.</small></vera-field>`,
      },
      'vera field': { load: ['field', 'input'], ran: ['vera-field[data-vera-field]'], markup: `<vera-field><label>Email</label><input type="email"><small data-vera-part="hint">We'll never share it.</small></vera-field>` },
    },
    competitors: {
      'mui TextField': reactEntry(`import TextField from '@mui/material/TextField';`, `h(TextField, { key: i, label: 'Email', type: 'email', helperText: "We'll never share it." })`),
      'chakra Field': reactEntry(
        `import { ChakraProvider, defaultSystem, Field, Input } from '@chakra-ui/react';`,
        `h(Field.Root, { key: i }, h(Field.Label, null, 'Email'), h(Input, { type: 'email' }), h(Field.HelperText, null, "We'll never share it."))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-input': shoelaceEntry('input/input.js', 'sl-input', `el.label = 'Email'; el.type = 'email'; el.helpText = "We'll never share it.";`),
    },
    floor: `<div><label for="e§">Email</label><input id="e§" type="email"><small>We'll never share it.</small></div>`,
  },
  checkbox: {
    n: 200,
    role: 'checkbox',
    atStop: 'input[type="checkbox"]',
    name: 'Email me the newsletter',
    vera: {
      'vera checkbox': { load: ['checkbox'], ran: ['input[data-vera-checkbox]'], markup: `<vera-checkbox><label><input type="checkbox" name="news"> Email me the newsletter</label></vera-checkbox>` },
    },
    competitors: {
      'mui Checkbox': reactEntry(
        `import Checkbox from '@mui/material/Checkbox';\nimport FormControlLabel from '@mui/material/FormControlLabel';`,
        `h(FormControlLabel, { key: i, control: h(Checkbox, { name: 'news' }), label: 'Email me the newsletter' })`,
      ),
      'chakra Checkbox': reactEntry(
        `import { ChakraProvider, defaultSystem, Checkbox } from '@chakra-ui/react';`,
        `h(Checkbox.Root, { key: i, name: 'news' }, h(Checkbox.HiddenInput), h(Checkbox.Control), h(Checkbox.Label, null, 'Email me the newsletter'))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-checkbox': shoelaceEntry('checkbox/checkbox.js', 'sl-checkbox', `el.name = 'news'; el.textContent = 'Email me the newsletter';`),
    },
    floor: `<label><input type="checkbox" name="news"> Email me the newsletter</label>`,
  },
  /**
   * A labeled switch, as each library writes one. Vera's wraps the author's own checkbox and writes the platform's
   * `switch` attribute where the engine has it, else `role="switch"`; MUI's Switch and Chakra's hidden input render a
   * plain checkbox (Chakra's read as 0 switches on all three engines), so those arms pass `role="switch"`, as MUI's
   * documentation writes a switch. The control counts N switches named "Wi-Fi".
   */
  switch: {
    n: 200,
    role: 'switch',
    /**
     * Where the engine has the platform's switch, Vera writes `switch` and no role, and the looked floor and empty element
     * carry the same markup; Playwright's role query does not count such a checkbox as a switch, so it is counted here.
     */
    roleAlso: { selector: 'input[type="checkbox"][switch]', where: "'switch' in HTMLInputElement.prototype" },
    atStop: 'input[type="checkbox"]',
    name: 'Wi-Fi',
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: `<x-vera-empty><label><input type="checkbox" role="switch" name="wifi"> Wi-Fi</label></x-vera-empty>` },
    vera: {
      'vera switch': { load: ['switch'], ran: ['input[data-vera-switch]'], markup: `<vera-switch><label><input type="checkbox" name="wifi"> Wi-Fi</label></vera-switch>` },
      'vera switch (A/A)': { load: ['switch'], ran: ['input[data-vera-switch]'], markup: `<vera-switch><label><input type="checkbox" name="wifi"> Wi-Fi</label></vera-switch>` },
    },
    shell: `customElements.define('x-switch-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = '<x-switch-shell><label><input type="checkbox" role="switch" name="wifi"> Wi-Fi</label></x-switch-shell>'.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui Switch': reactEntry(
        `import Switch from '@mui/material/Switch';\nimport FormControlLabel from '@mui/material/FormControlLabel';`,
        `h(FormControlLabel, { key: i, control: h(Switch, { name: 'wifi', slotProps: { input: { role: 'switch' } } }), label: 'Wi-Fi' })`,
      ),
      'chakra Switch': reactEntry(
        `import { ChakraProvider, defaultSystem, Switch } from '@chakra-ui/react';`,
        `h(Switch.Root, { key: i, name: 'wifi' }, h(Switch.HiddenInput, { role: 'switch' }), h(Switch.Control, null, h(Switch.Thumb)), h(Switch.Label, null, 'Wi-Fi'))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-switch': shoelaceEntry('switch/switch.js', 'sl-switch', `el.name = 'wifi'; el.textContent = 'Wi-Fi';`),
    },
    floor: `<label><input type="checkbox" role="switch" name="wifi"> Wi-Fi</label>`,
  },
  /**
   * A fieldset of three radios named "View", the first checked, as each library writes one. Vera's wraps the author's
   * own fieldset and writes role="radiogroup" on it; MUI's RadioGroup, Chakra's RadioGroup.Root and Shoelace's
   * sl-radio-group each render a radiogroup. Each group's radios share a name of their own (`§`), so the N groups are N
   * groups to the form, as on a page. The control counts N radiogroups named View.
   */
  'radio-group': {
    n: 200,
    role: 'radiogroup',
    atStop: '[role="radiogroup"]',
    name: 'View',
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: {
      define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});",
      markup: `<x-vera-empty><fieldset role="radiogroup"><legend>View</legend>${RADIOS}</fieldset></x-vera-empty>`,
    },
    vera: {
      'vera radio-group': { load: ['radio-group'], ran: ['vera-radio-group[data-vera-radio-group]'], markup: `<vera-radio-group><fieldset><legend>View</legend>${RADIOS}</fieldset></vera-radio-group>` },
      'vera radio-group (A/A)': { load: ['radio-group'], ran: ['vera-radio-group[data-vera-radio-group]'], markup: `<vera-radio-group><fieldset><legend>View</legend>${RADIOS}</fieldset></vera-radio-group>` },
    },
    shell: `customElements.define('x-radio-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  let html = '';
  for (let i = 0; i < n; i++) html += ${JSON.stringify(`<x-radio-shell><fieldset role="radiogroup"><legend>View</legend>${RADIOS}</fieldset></x-radio-shell>`)}.replaceAll('§', i);
  box.innerHTML = html;
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui RadioGroup': reactEntry(
        `import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import Radio from '@mui/material/Radio';
import FormControlLabel from '@mui/material/FormControlLabel';
const VIEWS = ${JSON.stringify(VIEWS)};`,
        `h(FormControl, { key: i }, h(FormLabel, { id: 'view-' + i }, 'View'), h(RadioGroup, { 'aria-labelledby': 'view-' + i, name: 'view' + i, defaultValue: 'list' }, VIEWS.map((v) => h(FormControlLabel, { key: v, value: v.toLowerCase(), control: h(Radio), label: v }))))`,
      ),
      'chakra RadioGroup': reactEntry(
        `import { ChakraProvider, defaultSystem, RadioGroup } from '@chakra-ui/react';
const VIEWS = ${JSON.stringify(VIEWS)};`,
        `h(RadioGroup.Root, { key: i, name: 'view' + i, defaultValue: 'list' }, h(RadioGroup.Label, null, 'View'), VIEWS.map((v) => h(RadioGroup.Item, { key: v, value: v.toLowerCase() }, h(RadioGroup.ItemHiddenInput), h(RadioGroup.ItemIndicator), h(RadioGroup.ItemText, null, v))))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      // Shoelace: the group and the radio are two cherry-picked modules; shoelaceEntry imports one, so the radio's goes first.
      'shoelace sl-radio-group': `import '@shoelace-style/shoelace/dist/components/radio/radio.js';
${shoelaceEntry('radio-group/radio-group.js', 'sl-radio-group', `el.label = 'View'; el.name = 'view' + i; el.value = 'list'; el.innerHTML = ${JSON.stringify(VIEWS.map((v) => `<sl-radio value="${v.toLowerCase()}">${v}</sl-radio>`).join(''))};`)}`,
    },
    floor: `<fieldset role="radiogroup"><legend>View</legend>${RADIOS}</fieldset>`,
  },
  /**
   * A file tree of 17 items (three folders of four files, then two files), every folder open, so each library renders
   * the same nodes. N counts trees; the control asks for N named trees.
   */
  tree: {
    n: 50,
    role: 'tree',
    /** 50 trees of 17 items, every folder open, so every item is in the accessibility tree. */
    items: { role: 'treeitem', count: 50 * 17 },
    atStop: '[role="tree"]',
    name: 'Files',
    vera: {
      'vera tree': { load: ['tree'], ran: ['ul[data-vera-part="tree"]'], markup: VERA_TREE },
      /** The A/A: the same arm on its own pages, so the noise between two identical arms is read in the same run. */
      'vera tree (A/A)': { load: ['tree'], ran: ['ul[data-vera-part="tree"]'], markup: VERA_TREE },
    },
    competitors: {
      'chakra TreeView': reactEntry(
        `import { ChakraProvider, defaultSystem, TreeView, createTreeCollection } from '@chakra-ui/react';
const FILES = ${JSON.stringify(FILE_TREE)};
const collection = createTreeCollection({ nodeToValue: (node) => node.id, nodeToString: (node) => node.name, rootNode: { id: 'root', name: '', children: FILES } });
const OPEN = FILES.filter((node) => node.children).map((node) => node.id);
const node = ({ node, nodeState }) => nodeState.isBranch
  ? h(TreeView.BranchControl, null, h(TreeView.BranchText, null, node.name))
  : h(TreeView.Item, null, h(TreeView.ItemText, null, node.name));`,
        `h(TreeView.Root, { key: i, collection, defaultExpandedValue: OPEN }, h(TreeView.Label, null, 'Files'), h(TreeView.Tree, null, h(TreeView.Node, { render: node })))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-tree': shoelaceEntry(
        'tree/tree.js',
        'sl-tree',
        `el.setAttribute('aria-label', 'Files'); el.innerHTML = ${JSON.stringify(fileList('', '', (name) => `<sl-tree-item>${name}</sl-tree-item>`, (name, kids) => `<sl-tree-item expanded>${name}${kids}</sl-tree-item>`))};`,
      ).replace(`import '@shoelace-style/shoelace/dist/components/tree/tree.js';`, `import '@shoelace-style/shoelace/dist/components/tree/tree.js';\nimport '@shoelace-style/shoelace/dist/components/tree-item/tree-item.js';`),
    },
    /** The platform has no tree, so the floor is the same list with the roles written by hand. */
    floor: fileList('<ul role="tree" aria-label="Files">', '</ul>', (name) => `<li role="treeitem"><span>${name}</span></li>`, (name, kids) => `<li role="treeitem" aria-expanded="true"><span>${name}</span><ul role="group">${kids}</ul></li>`),
  },
  /**
   * The same 50 trees from the opt-in form entry, each a named field that selects one item: what taking part in a form
   * costs over the plain tree. The plain tree is an arm here too, so the two read in one run.
   */
  get 'tree-form'() {
    const named = VERA_TREE.replace('<vera-tree>', '<vera-tree name="file" selection="single">');
    return {
      ...this.tree,
      vera: {
        'vera tree form': { load: ['tree/form'], ran: ['ul[data-vera-part="tree"]'], markup: named },
        'vera tree form (A/A)': { load: ['tree/form'], ran: ['ul[data-vera-part="tree"]'], markup: named },
        'vera tree': { load: ['tree'], ran: ['ul[data-vera-part="tree"]'], markup: VERA_TREE },
      },
    };
  },
  /**
   * A formatting toolbar of five buttons, N of them. Radix and React Aria have real toolbars (roving focus, the role);
   * Chakra's and MUI's button groups and Shoelace's `sl-button-group` are layout and a group role, so each of those is
   * given `role="toolbar"` and the name as its docs allow, and the bar reads against what they cost to create. The empty
   * shell is bar (a): a custom element with no work around the same buttons, so ours minus it is
   * Vera's own cost.
   */
  toolbar: {
    n: 100,
    role: 'toolbar',
    /** Per control: the five buttons, so the count follows the race's N. */
    items: { role: 'button', each: TOOL_NAMES.length },
    atStop: '[role="toolbar"]',
    name: 'Formatting',
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['orientation', 'toggles'], ownsChildren: true }, () => {});", markup: `<x-vera-empty role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-vera-empty>` },
    vera: {
      'vera toolbar': { load: ['toolbar'], ran: ['[data-vera-toolbar]'], markup: `<vera-toolbar aria-label="Formatting">${TOOL_BUTTONS}</vera-toolbar>` },
      'vera toolbar (A/A)': { load: ['toolbar'], ran: ['[data-vera-toolbar]'], markup: `<vera-toolbar aria-label="Formatting">${TOOL_BUTTONS}</vera-toolbar>` },
      ...(process.env.VERA_RACE_LOOK_NONE === '1'
        ? {
            /** The template shell: Vera's own page (import map, core, renderer, styles, flush) around an empty custom element, so the runtime is paid and cancels. */
            'shell (vera page)': {
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            /** The template shell after one untimed mount and flush (a warm flush): first execution paid before t0. */
            'shell (vera page, warm)': {
              warm: true,
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            /** Vera's three modules imported and evaluated, nothing called (no wire, no flush). */
            'shell (vera imports only)': {
              importsOnly: true,
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            /** The bare page plus ~60 KB of foreign module code, evaluated, nothing called. */
            'shell (bare + foreign)': {
              bare: true,
              foreign: true,
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            /** Vera's same modules by direct URL, NO import map on the page: the map, or a multi-module graph. */
            'shell (vera direct, no map)': {
              direct: true,
              noMap: true,
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            /** The foreign module on a page with no import map. */
            'shell (foreign, no map)': {
              bare: true,
              foreign: true,
              noMap: true,
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            /** The same inline-module page with NO Vera import: the page's shape without the runtime (flush is a no-op). */
            'shell (bare page)': {
              bare: true,
              load: [],
              ran: ['x-toolbar-shell:defined'],
              define: "customElements.define('x-toolbar-shell', class extends HTMLElement {});",
              markup: `<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`,
            },
            'vera toolbar (look none)': { load: ['toolbar'], ran: ['[data-vera-toolbar]'], markup: `<vera-toolbar aria-label="Formatting" data-vera-look="none">${TOOL_BUTTONS}</vera-toolbar>` },
          }
        : {}),
    },
    shell: `customElements.define('x-toolbar-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<x-toolbar-shell role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</x-toolbar-shell>`)}.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      /** The two with a real toolbar (roving focus, the toolbar role). */
      'radix Toolbar': reactEntry(
        `import * as Toolbar from '@radix-ui/react-toolbar';\nconst NAMES = ${JSON.stringify(TOOL_NAMES)};`,
        `h(Toolbar.Root, { key: i, 'aria-label': 'Formatting' }, NAMES.map((name) => h(Toolbar.Button, { key: name }, name)))`,
      ),
      'react-aria Toolbar': reactEntry(
        `import { Toolbar, Button } from 'react-aria-components';\nconst NAMES = ${JSON.stringify(TOOL_NAMES)};`,
        `h(Toolbar, { key: i, 'aria-label': 'Formatting' }, NAMES.map((name) => h(Button, { key: name }, name)))`,
      ),
      'mui ButtonGroup': reactEntry(
        `import Button from '@mui/material/Button';\nimport ButtonGroup from '@mui/material/ButtonGroup';\nconst NAMES = ${JSON.stringify(TOOL_NAMES)};`,
        `h(ButtonGroup, { key: i, role: 'toolbar', 'aria-label': 'Formatting' }, NAMES.map((name) => h(Button, { key: name }, name)))`,
      ),
      'chakra Group': reactEntry(
        `import { ChakraProvider, defaultSystem, Button, Group } from '@chakra-ui/react';\nconst NAMES = ${JSON.stringify(TOOL_NAMES)};`,
        `h(Group, { key: i, attached: true, role: 'toolbar', 'aria-label': 'Formatting' }, NAMES.map((name) => h(Button, { key: name }, name)))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-button-group': `import '@shoelace-style/shoelace/dist/components/button-group/button-group.js';
import '@shoelace-style/shoelace/dist/components/button/button.js';
await customElements.whenDefined('sl-button-group');
await customElements.whenDefined('sl-button');
window.mount = async (n) => {
  const box = document.createElement('div');
  for (let i = 0; i < n; i++) {
    const el = document.createElement('sl-button-group');
    el.setAttribute('role', 'toolbar');
    el.setAttribute('aria-label', 'Formatting');
    el.innerHTML = ${JSON.stringify(TOOL_NAMES.map((name) => `<sl-button>${name}</sl-button>`).join(''))};
    box.append(el);
  }
  document.body.append(box);
  /** The group and every button inside it: a button renders its own native button in its shadow root. */
  await Promise.all([...box.querySelectorAll('sl-button-group, sl-button')].map((el) => el.updateComplete));
};
window.ready = true;`,
    },
    floor: `<div role="toolbar" aria-label="Formatting">${TOOL_BUTTONS}</div>`,
  },
  /**
   * Three tabs over three short panels, the first selected, as each library writes a tab set. Vera's is the author's
   * buttons and sections; the floor is the same markup with the roles and wiring written by hand and no script. The
   * tablist is not named: Shoelace's sits in its shadow root, where no attribute reaches it, so the control counts N
   * tablists and 3N tabs.
   */
  tabs: {
    n: 100,
    role: 'tablist',
    name: null,
    items: { role: 'tab', each: 3 },
    atStop: '[role="tablist"]',
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['value', 'activation', 'orientation', 'findable'], ownsChildren: true }, () => {});", markup: `<x-vera-empty><div slot="tabs" role="tablist">${TAB_NAMES.map((t, i) => `<button type="button" role="tab" value="${t.toLowerCase()}" aria-selected="${i === 0}">${t}</button>`).join('')}</div>${TAB_PANELS}</x-vera-empty>` },
    vera: {
      'vera tabs': {
        load: ['tabs'],
        ran: ['[role="tablist"][data-vera-part="tablist"]'],
        markup: `<vera-tabs><div slot="tabs">${TAB_NAMES.map((t) => `<button type="button" value="${t.toLowerCase()}">${t}</button>`).join('')}</div>${TAB_PANELS}</vera-tabs>`,
      },
      /** The A/A: the same arm on its own pages, so bar (a) reads plain AND copy (a miss only when both miss). */
      'vera tabs (A/A)': {
        load: ['tabs'],
        ran: ['[role="tablist"][data-vera-part="tablist"]'],
        markup: `<vera-tabs><div slot="tabs">${TAB_NAMES.map((t) => `<button type="button" value="${t.toLowerCase()}">${t}</button>`).join('')}</div>${TAB_PANELS}</vera-tabs>`,
      },
    },
    shell: `customElements.define('x-tabs-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<x-tabs-shell><div slot="tabs" role="tablist">${TAB_NAMES.map((t, i) => `<button type="button" role="tab" aria-selected="${i === 0}">${t}</button>`).join('')}</div>${TAB_PANELS}</x-tabs-shell>`)}.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui Tabs': reactEntry(
        `import Tabs from '@mui/material/Tabs';\nimport Tab from '@mui/material/Tab';`,
        `h('div', { key: i }, h(Tabs, { value: 0 }, ${JSON.stringify(TAB_NAMES)}.map((t) => h(Tab, { key: t, label: t }))), ${JSON.stringify(TAB_TEXT)}.map((p, j) => h('div', { key: j, role: 'tabpanel', hidden: j !== 0 }, p)))`,
      ),
      'chakra Tabs': reactEntry(
        `import { ChakraProvider, defaultSystem, Tabs } from '@chakra-ui/react';`,
        `h(Tabs.Root, { key: i, defaultValue: 'overview' }, h(Tabs.List, null, ${JSON.stringify(TAB_NAMES)}.map((t) => h(Tabs.Trigger, { key: t, value: t.toLowerCase() }, t))), ${JSON.stringify(TAB_NAMES)}.map((t, j) => h(Tabs.Content, { key: t, value: t.toLowerCase() }, ${JSON.stringify(TAB_TEXT)}[j])))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-tab-group': `import '@shoelace-style/shoelace/dist/components/tab-group/tab-group.js';
import '@shoelace-style/shoelace/dist/components/tab/tab.js';
import '@shoelace-style/shoelace/dist/components/tab-panel/tab-panel.js';
await Promise.all(['sl-tab-group', 'sl-tab', 'sl-tab-panel'].map((t) => customElements.whenDefined(t)));
const ONE = ${JSON.stringify(`${TAB_NAMES.map((t) => `<sl-tab slot="nav" panel="${t.toLowerCase()}">${t}</sl-tab>`).join('')}${TAB_NAMES.map((t, j) => `<sl-tab-panel name="${t.toLowerCase()}">${TAB_TEXT[j]}</sl-tab-panel>`).join('')}`)};
window.mount = async (n) => {
  const box = document.createElement('div');
  for (let i = 0; i < n; i++) {
    const el = document.createElement('sl-tab-group');
    el.innerHTML = ONE;
    box.append(el);
  }
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('sl-tab-group, sl-tab, sl-tab-panel')].map((el) => el.updateComplete));
};
window.ready = true;`,
    },
    floor: `<div><div role="tablist">${TAB_NAMES.map((t, i) => `<button type="button" role="tab" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${t}</button>`).join('')}</div>${TAB_TEXT.map((p, j) => `<section role="tabpanel"${j ? ' hidden' : ''}>${p}</section>`).join('')}</div>`,
  },
  /**
   * A filled brand button, as each library writes its primary action. Vera's wraps the author's own `<button>`; the
   * floor is that `<button>` with no look and no script, and the shell is an empty custom element around it.
   */
  button: {
    n: 300,
    role: 'button',
    atStop: 'button',
    name: 'Save changes',
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['variant', 'appearance', 'scale', 'shape', 'pending', 'pending-label', 'done-label', 'data-vera-look'], foreignNodes: 'preserve', ownsChildren: true }, () => {});", markup: `<x-vera-empty variant="brand" appearance="filled"><button type="button">Save changes</button></x-vera-empty>` },
    vera: {
      'vera button': {
        load: ['button'],
        ran: ['vera-button[data-vera-button-host]', 'button[data-vera-button]'],
        markup: `<vera-button variant="brand" appearance="filled"><button type="button">Save changes</button></vera-button>`,
      },
      /** The A/A: the same arm on its own pages, so the noise between two identical arms is read in the same run. */
      'vera button (A/A)': {
        load: ['button'],
        ran: ['vera-button[data-vera-button-host]', 'button[data-vera-button]'],
        markup: `<vera-button variant="brand" appearance="filled"><button type="button">Save changes</button></vera-button>`,
      },
      ...(process.env.VERA_RACE_LOOK_NONE === '1'
        ? {
            /** The template shell: Vera's own page around an empty custom element, so the runtime is paid and cancels. */
            'shell (vera page)': {
              load: [],
              ran: ['x-button-shell:defined'],
              define: "customElements.define('x-button-shell', class extends HTMLElement {});",
              markup: `<x-button-shell><button type="button">Save changes</button></x-button-shell>`,
            },
          }
        : {}),
    },
    shell: `customElements.define('x-button-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = '<x-button-shell><button type="button">Save changes</button></x-button-shell>'.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui Button': reactEntry(`import Button from '@mui/material/Button';`, `h(Button, { key: i, variant: 'contained' }, 'Save changes')`),
      'chakra Button': reactEntry(
        `import { ChakraProvider, defaultSystem, Button } from '@chakra-ui/react';`,
        `h(Button, { key: i, colorPalette: 'purple', variant: 'solid' }, 'Save changes')`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-button': shoelaceEntry('button/button.js', 'sl-button', `el.variant = 'primary'; el.textContent = 'Save changes';`),
    },
    floor: `<button type="button">Save changes</button>`,
  },
  /**
   * A named icon ("Saved"), as each library writes one: Vera's two sources (the author's own `<svg>` child, and `src` to a
   * sprite already in the page), MUI's `SvgIcon` with `titleAccess`, Chakra's `Icon` around an `<svg>` with a role and
   * label, Shoelace's `sl-icon` by URL (its docs' way: it fetches the file, so its mount waits for `sl-load`). The floor
   * is the `<svg>` named by hand; the shell an empty custom element around it, named the same way.
   */
  /**
   * **Core's cost of one effect per element** (a diagnosis race, never a bar against rivals): the empty element's own
   * button with N effects in its setup, each reading the host's `variant` signal and writing nothing. Each arm's time
   * over N = 0's, divided by N, is what one standing effect costs an element at creation. A floor, not a ceiling: a
   * component's effects track more signals and register cleanups. Run with VERA_RACE_VERA_ONLY=1.
   */
  effects: {
    n: 300,
    role: 'button',
    atStop: 'button',
    name: 'Save changes',
    look: false,
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['variant'], ownsChildren: true }, () => {});", markup: '<x-vera-empty variant="brand"><button type="button">Save changes</button></x-vera-empty>' },
    vera: Object.fromEntries(
      [0, 1, 2, 4, 8].map((count) => [
        `vera effects ${count}`,
        {
          load: [],
          define: `const { define, effect } = await import('@verajs/core'); define({ tag: 'x-vera-e${count}', attributes: ['variant'], ownsChildren: true }, (host) => {${'effect(() => { host.variant; });'.repeat(count)}});`,
          ran: [`x-vera-e${count}:defined`],
          markup: `<x-vera-e${count} variant="brand"><button type="button">Save changes</button></x-vera-e${count}>`,
        },
      ]),
    ),
    competitors: {},
    floor: '<button type="button">Save changes</button>',
  },
  /**
   * **<vera-date-picker> creation**: a labeled `<input type="date">`, served with its button and its closed popover
   * (the calendar is made at the first opening, so none is here). Rivals: react-aria's DatePicker and Chakra's, each in
   * its documented composition, closed (MUI's is in @mui/x-date-pickers, not installed; Shoelace has none).
   */
  'date-picker': {
    n: 200,
    role: null,
    /**
     * One field per picker: the author's date input (Vera, the floors), Chakra's input part, react-aria's segmented
     * field (react-aria also renders a hidden date input of its own for forms, outside any label, so the
     * author's is counted as the one inside its label). The bare floor has no button of ours to count.
     */
    atStop: 'label > input[type="date"], input[data-scope="date-picker"][data-part="input"], .react-aria-DateInput',
    name: null,
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: '<x-vera-empty><label>Departure <input type="date" name="departure"></label></x-vera-empty>' },
    vera: {
      'vera date-picker': {
        load: ['date-picker'],
        ran: ['vera-date-picker:is([data-vera-date-picker],[data-vera-date-picker-host])', 'button[data-vera-part="trigger"]'],
        markup: '<vera-date-picker><label>Departure <input type="date" name="departure"></label></vera-date-picker>',
      },
      /** The A/A: the same arm on its own pages. */
      'vera date-picker (A/A)': {
        load: ['date-picker'],
        ran: ['vera-date-picker:is([data-vera-date-picker],[data-vera-date-picker-host])', 'button[data-vera-part="trigger"]'],
        markup: '<vera-date-picker><label>Departure <input type="date" name="departure"></label></vera-date-picker>',
      },
    },
    competitors: {
      'react-aria DatePicker': reactEntry(
        `import { DatePicker, Label, Group, DateInput, DateSegment, Button, Popover, Dialog, Calendar, Heading, CalendarGrid, CalendarCell } from 'react-aria-components';`,
        `h(DatePicker, { key: i, name: 'departure' }, h(Label, null, 'Departure'), h(Group, null, h(DateInput, null, (segment) => h(DateSegment, { segment })), h(Button, null, '▾')), h(Popover, null, h(Dialog, null, h(Calendar, null, h('header', null, h(Button, { slot: 'previous' }, '◀'), h(Heading), h(Button, { slot: 'next' }, '▶')), h(CalendarGrid, null, (date) => h(CalendarCell, { date }))))))`,
      ),
      'chakra DatePicker': reactEntry(
        `import { ChakraProvider, defaultSystem, DatePicker, Portal } from '@chakra-ui/react';`,
        `h(DatePicker.Root, { key: i, name: 'departure' }, h(DatePicker.Label, null, 'Departure'), h(DatePicker.Control, null, h(DatePicker.Input), h(DatePicker.IndicatorGroup, null, h(DatePicker.Trigger, null, '▾'))), h(Portal, null, h(DatePicker.Positioner, null, h(DatePicker.Content, null, h(DatePicker.View, { view: 'day' }, h(DatePicker.Header), h(DatePicker.DayTable))))))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
    },
    floor: '<label>Departure <input type="date" name="departure"></label>',
  },
  icon: {
    /** No look sheet: bar (a)'s floor stays as written (the looked floor has nothing to carry). */
    look: false,
    n: 300,
    role: 'img',
    /** Every arm draws one visible `<svg>` per icon (the sprite is `hidden`), in light DOM or a shadow root. */
    atStop: 'svg:not([hidden])',
    name: 'Saved',
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['label', 'src'], ownsChildren: true }, () => {});", markup: `<x-vera-empty role="img" aria-label="Saved"><svg viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg></x-vera-empty>` },
    vera: {
      'vera icon (child svg)': {
        load: ['icon'],
        ran: ['vera-icon[role="img"][aria-label="Saved"]'],
        markup: `<vera-icon label="Saved">${`<svg viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg>`}</vera-icon>`,
      },
      /** The A/A: the same arm on its own pages. */
      'vera icon (child svg, A/A)': {
        load: ['icon'],
        ran: ['vera-icon[role="img"][aria-label="Saved"]'],
        markup: `<vera-icon label="Saved">${`<svg viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg>`}</vera-icon>`,
      },
      'vera icon (src sprite)': {
        load: ['icon'],
        ran: ['vera-icon[role="img"][aria-label="Saved"] use'],
        define: `document.body.insertAdjacentHTML('afterbegin', ${JSON.stringify(`<svg hidden><symbol id="check" viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></symbol></svg>`)});`,
        markup: `<vera-icon label="Saved" src="#check"></vera-icon>`,
      },
      ...(process.env.VERA_RACE_LOOK_NONE === '1'
        ? {
            /** The template shell on Vera's own page, so the runtime is paid and cancels. */
            'shell (vera page)': {
              load: [],
              ran: ['x-icon-shell:defined'],
              define: "customElements.define('x-icon-shell', class extends HTMLElement {});",
              markup: `<x-icon-shell role="img" aria-label="Saved">${`<svg viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg>`}</x-icon-shell>`,
            },
          }
        : {}),
    },
    shell: `customElements.define('x-icon-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<x-icon-shell role="img" aria-label="Saved">${`<svg viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg>`}</x-icon-shell>`)}.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui SvgIcon': reactEntry(
        `import SvgIcon from '@mui/material/SvgIcon';`,
        `h(SvgIcon, { key: i, titleAccess: 'Saved', viewBox: '0 0 20 20' }, h('path', { d: ${JSON.stringify(CHECK_PATH)} }))`,
      ),
      /** `'aria-hidden': undefined` on purpose: Chakra's Icon writes `aria-hidden="true"` before the props, and a named icon must not be hidden. */
      'chakra Icon': reactEntry(
        `import { ChakraProvider, defaultSystem, Icon } from '@chakra-ui/react';`,
        `h(Icon, { key: i, role: 'img', 'aria-label': 'Saved', 'aria-hidden': undefined }, h('svg', { viewBox: '0 0 20 20' }, h('path', { d: ${JSON.stringify(CHECK_PATH)} })))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-icon': `import '@shoelace-style/shoelace/dist/components/icon/icon.js';
await customElements.whenDefined('sl-icon');
window.mount = async (n) => {
  const box = document.createElement('div');
  const loads = [];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('sl-icon');
    el.label = 'Saved';
    el.src = '/out/check.svg';
    loads.push(new Promise((loaded) => el.addEventListener('sl-load', loaded, { once: true })));
    box.append(el);
  }
  document.body.append(box);
  await Promise.all(loads);
  await Promise.all([...box.children].map((el) => el.updateComplete));
};
window.ready = true;`,
    },
    floor: `<svg role="img" aria-label="Saved" viewBox="0 0 20 20"><path d="${CHECK_PATH}"/></svg>`,
  },
  /**
   * 300 avatars, each an image the author wrote, in the tag. Read against the base's bytes alone: what a library's avatar does
   * with an image is not one operation across them. The image is a data: address, so no network is in the window; it
   * is still loading when the clock stops, in every arm. The CONTROL counts the images by role and name.
   */
  avatar: {
    n: 300,
    role: 'img',
    atStop: 'img[alt="Ada Lovelace"]',
    name: 'Ada Lovelace',
    vsBase: true,
    vera: {
      'vera avatar': { load: ['avatar'], ran: ['vera-avatar[data-vera-avatar-host]', 'img[data-vera-avatar]'], markup: AVATAR },
    },
    competitors: {},
  },
  /** 200 titles edited in place, each the author's own field in the tag, against the base's bytes alone. No library here has one. */
  'inline-edit': {
    n: 200,
    role: 'textbox',
    atStop: 'input[name="title"]',
    name: 'Title',
    vsBase: true,
    vera: {
      'vera inline-edit': { load: ['inline-edit'], ran: ['input[data-vera-inline-edit]'], markup: '<vera-inline-edit><input name="title" aria-label="Title" value="Quarterly report"></vera-inline-edit>' },
    },
    competitors: {},
  },
  /**
   * A loading spinner, as each library writes one. Vera's is decorative to assistive technology on purpose (its label is
   * announced once through a live region), where MUI's and Shoelace's take `role="progressbar"`: the roles differ by
   * design, so this race counts no role (`role: null`). Its control is the drawn indicator, one per spinner when the
   * clock stops (Vera's arc part, the libraries' `<svg>`, a `data-race-arc` where an arm draws with neither), and
   * Vera's `ran` mark. The floor is that one element with no look; the shell an empty custom element around it.
   */
  spinner: {
    n: 300,
    role: null,
    atStop: '[data-vera-part="arc"], svg, [data-race-arc]',
    name: null,
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['label', 'done-label', 'show-label'], ownsChildren: true }, () => {});", markup: '<x-vera-empty label="Loading"><span data-race-arc aria-hidden="true"></span></x-vera-empty>' },
    vera: {
      'vera spinner': {
        load: ['spinner'],
        ran: ['[data-vera-part="arc"][data-vera-spinner]'],
        markup: '<vera-spinner label="Loading"></vera-spinner>',
      },
      /** The A/A: the same arm on its own pages. */
      'vera spinner (A/A)': {
        load: ['spinner'],
        ran: ['[data-vera-part="arc"][data-vera-spinner]'],
        markup: '<vera-spinner label="Loading"></vera-spinner>',
      },
      ...(process.env.VERA_RACE_LOOK_NONE === '1'
        ? {
            /** The template shell on Vera's own page, so the runtime is paid and cancels. */
            'shell (vera page)': {
              load: [],
              ran: ['x-spinner-shell:defined'],
              define: "customElements.define('x-spinner-shell', class extends HTMLElement {});",
              markup: '<x-spinner-shell><span data-race-arc aria-hidden="true"></span></x-spinner-shell>',
            },
          }
        : {}),
    },
    shell: `customElements.define('x-spinner-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = '<x-spinner-shell><span data-race-arc aria-hidden="true"></span></x-spinner-shell>'.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui CircularProgress': reactEntry(`import CircularProgress from '@mui/material/CircularProgress';`, `h(CircularProgress, { key: i, 'aria-label': 'Loading' })`),
      'chakra Spinner': reactEntry(
        `import { ChakraProvider, defaultSystem, Spinner } from '@chakra-ui/react';`,
        `h(Spinner, { key: i, 'data-race-arc': '' })`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-spinner': shoelaceEntry('spinner/spinner.js', 'sl-spinner', ''),
    },
    floor: '<span data-race-arc aria-hidden="true"></span>',
  },
  /**
   * Closed selects of five options, named "Flavor", each as its library's docs write one (the list's own markup
   * included where the docs write it, though a closed list renders none of it). No role count: react-aria's trigger is a
   * `button` with `aria-haspopup="listbox"` by its design, where the others are a `combobox`. The clock's stop counts the
   * one visible trigger per select; a hidden native select kept for forms (Chakra's, react-aria's) does not count.
   */
  select: {
    /** Its look is adopted into each element's shadow root, which static HTML cannot hold: the floor stays. */
    look: false,
    n: 200,
    role: null,
    atStop: '[role="combobox"], button[aria-haspopup="listbox"], select:not([aria-hidden="true"]):not([aria-hidden="true"] *)',
    name: null,
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: `const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [${SELECT_ATTRIBUTES.map((name) => `'${name}'`).join(',')}], ownsChildren: true }, () => {});`, markup: `<x-vera-empty aria-label="Flavor"><select aria-label="Flavor">${NATIVE_OPTIONS}</select></x-vera-empty>` },
    vera: {
      'vera select': {
        load: ['select'],
        ran: ['vera-select:defined'],
        markup: `<vera-select aria-label="Flavor">${NATIVE_OPTIONS}</vera-select>`,
      },
      /** The A/A: the same arm on its own pages. */
      'vera select (A/A)': {
        load: ['select'],
        ran: ['vera-select:defined'],
        markup: `<vera-select aria-label="Flavor">${NATIVE_OPTIONS}</vera-select>`,
      },
    },
    shell: `customElements.define('x-select-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<x-select-shell><select aria-label="Flavor">${NATIVE_OPTIONS}</select></x-select-shell>`)}.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui Select': reactEntry(
        `import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
const FLAVORS = ${JSON.stringify(FLAVORS)};`,
        `h(FormControl, { key: i }, h(InputLabel, { id: 'flavor-' + i }, 'Flavor'), h(Select, { labelId: 'flavor-' + i, label: 'Flavor', value: '' }, FLAVORS.map((f) => h(MenuItem, { key: f, value: f.toLowerCase() }, f))))`,
      ),
      'chakra Select': reactEntry(
        `import { ChakraProvider, defaultSystem, Portal, Select, createListCollection } from '@chakra-ui/react';
const flavors = createListCollection({ items: ${JSON.stringify(FLAVORS)}.map((f) => ({ label: f, value: f.toLowerCase() })) });`,
        `h(Select.Root, { key: i, collection: flavors }, h(Select.HiddenSelect), h(Select.Label, null, 'Flavor'), h(Select.Control, null, h(Select.Trigger, null, h(Select.ValueText, { placeholder: 'Select…' })), h(Select.IndicatorGroup, null, h(Select.Indicator))), h(Portal, null, h(Select.Positioner, null, h(Select.Content, null, flavors.items.map((item) => h(Select.Item, { item, key: item.value }, item.label, h(Select.ItemIndicator)))))))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-select': `import '@shoelace-style/shoelace/dist/components/select/select.js';
import '@shoelace-style/shoelace/dist/components/option/option.js';
await customElements.whenDefined('sl-select');
window.mount = async (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<sl-select label="Flavor">${FLAVORS.map((f) => `<sl-option value="${f.toLowerCase()}">${f}</sl-option>`).join('')}</sl-select>`)}.repeat(n);
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('sl-select, sl-option')].map((el) => el.updateComplete));
};
window.ready = true;`,
      'rac Select': reactEntry(
        `import { Select, Label, Button, SelectValue, Popover, ListBox, ListBoxItem } from 'react-aria-components';
const FLAVORS = ${JSON.stringify(FLAVORS)};`,
        `h(Select, { key: i }, h(Label, null, 'Flavor'), h(Button, null, h(SelectValue)), h(Popover, null, h(ListBox, null, FLAVORS.map((f) => h(ListBoxItem, { key: f, id: f.toLowerCase() }, f)))))`,
      ),
    },
    floor: `<select aria-label="Flavor">${NATIVE_OPTIONS}</select>`,
  },
  /**
   * **Choosing in one tree, against its own base** (`vsBase`): one single-select tree of 17 items, every folder open,
   * built and settled before the clock; the timed sample is 100 presses on two files in turn, each a click on its label,
   * to its item chosen and the microtasks after it run (a form tree's observer runs there), summed. The plain tree, and
   * the `./form` entry's tree with a name, so the field's cost to a choice reads beside the plain one in one run.
   */
  'tree-select': {
    n: 1,
    role: null,
    atStop: '[role="tree"]',
    visible: true,
    name: null,
    look: false,
    vsBase: true,
    competitors: {},
    get vera() {
      const arm = (load, attributes) => ({
        load: [load],
        ran: [],
        mountOwn: true,
        define: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(VERA_TREE.replace('<vera-tree>', `<vera-tree aria-label="Files" selection="single"${attributes}>`))});
flush();
await new Promise((framed) => requestAnimationFrame(() => requestAnimationFrame(framed)));
const labels = [...document.querySelectorAll('vera-tree li:not([aria-expanded]) > span')];
const pair = [labels[1], labels[6]];
const PRESSES = 100;
window.mount = async () => {
  let sum = 0;
  for (let i = 0; i < PRESSES; i++) {
    const label = pair[i % 2];
    const t = performance.now();
    label.click();
    await null;
    sum += performance.now() - t;
    if (label.parentElement.getAttribute('aria-selected') !== 'true') throw new Error('tree-select: press ' + i + ' chose nothing');
  }
  return sum;
};`,
        markup: '',
      });
      return {
        'vera tree form (select)': arm('tree/form', ' name="file"'),
        'vera tree form (select, A/A)': arm('tree/form', ' name="file"'),
        'vera tree (select)': arm('tree', ''),
      };
    },
  },
  'select-long': longSelect('plain'),
  'select-long-grouped': longSelect('grouped'),
  'select-long-fonts': longSelect('fonts'),
  /**
   * Opening one select of 200 options: each page builds and settles its select before the clock, and the timed mount
   * opens it. The clock stops once the 200 options are drawn (`visible`: a closed list may hold its options in the DOM,
   * hidden), whatever the library animates after: Shoelace's `show()` resolves only after its open animation, so its arm
   * waits for its list to be shown and its popup updated instead. The floor is the opened list written by hand (a native
   * select draws no options in the DOM). One open a sample.
   */
  listbox: {
    n: 200,
    role: 'option',
    atStop: '[role="option"]',
    visible: true,
    name: null,
    /** Its options are drawn in the select's shadow root at each open, which the floor's plain list cannot hold: the floor stays, as the select race's. */
    look: false,
    /**
     * Bar (a)'s base: the floor's opens inside one Vera element with the select's declared attributes and a setup that
     * does nothing. Each open appends the same 200 rows, built off the page, into the element; each close removes them.
     * It times its own opens, as the Vera arm does, so its setup check counts nothing per row (`ran: []`).
     */
    empty: {
      ran: [],
      mountOwn: true,
      markup: '',
      define: `const { define } = await import('@verajs/core');
define({ tag: 'x-vera-empty', attributes: [${SELECT_ATTRIBUTES.map((name) => `'${name}'`).join(',')}], ownsChildren: true }, () => {});
document.body.insertAdjacentHTML('beforeend', '<x-vera-empty aria-label="Rows"></x-vera-empty>');
flush();
const host = document.querySelector('x-vera-empty');
${OPEN_TIMING}
let box = null;
const option = (at) => () => box?.querySelectorAll('[role="option"]')[at];
window.mount = (n) => timedOpens(() => { let s = '<ul role="listbox" aria-label="Rows">'; for (let i = 0; i < n; i++) s += '<li role="option">Row ' + (i + 1) + '</li>'; box = document.createElement('div'); box.innerHTML = s + '</ul>'; host.append(box); flush(); }, () => { box.remove(); flush(); }, option(0), option(199));`,
    },
    vera: {
      'vera select (open)': {
        load: ['select'],
        ran: [],
        mountOwn: true,
        define: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<vera-select aria-label="Rows">${ROWS.map((r, i) => `<option value="r${i}">${r}</option>`).join('')}</vera-select>`)});
flush();
const select = document.querySelector('vera-select');
/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
const option = (at) => () => select.shadowRoot.querySelectorAll('[role="option"]')[at];
window.mount = () => timedOpens(() => { select.open(); flush(); }, () => { select.close(); flush(); }, option(0), option(199));`,
        markup: '',
      },
      /** The A/A: the same arm on its own pages. */
      'vera select (open, A/A)': {
        load: ['select'],
        ran: [],
        mountOwn: true,
        define: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<vera-select aria-label="Rows">${ROWS.map((r, i) => `<option value="r${i}">${r}</option>`).join('')}</vera-select>`)});
flush();
const select = document.querySelector('vera-select');
/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
const option = (at) => () => select.shadowRoot.querySelectorAll('[role="option"]')[at];
window.mount = () => timedOpens(() => { select.open(); flush(); }, () => { select.close(); flush(); }, option(0), option(199));`,
        markup: '',
      },
    },
    competitors: {
      'mui Select (open)': `import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
const ROWS = ${JSON.stringify(ROWS)};
let setOpen;
const App = () => {
  const [open, set] = useState(false);
  setOpen = set;
  return h(Select, { open, onOpen: () => set(true), onClose: () => set(false), value: '', inputProps: { 'aria-label': 'Rows' } }, ROWS.map((r, i) => h(MenuItem, { key: i, value: 'r' + i }, r)));
};
const box = document.createElement('div');
document.body.append(box);
flushSync(() => createRoot(box).render(h(App)));
/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
const option = (at) => () => document.querySelectorAll('[role="option"]')[at];
window.mount = () => timedOpens(() => flushSync(() => setOpen(true)), () => flushSync(() => setOpen(false)), option(0), option(199));
window.ready = true;`,
      'chakra Select (open)': `import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ChakraProvider, defaultSystem, Portal, Select, createListCollection } from '@chakra-ui/react';
const rows = createListCollection({ items: ${JSON.stringify(ROWS)}.map((r, i) => ({ label: r, value: 'r' + i })) });
let setOpen;
const App = () => {
  const [open, set] = useState(false);
  setOpen = set;
  return h(ChakraProvider, { value: defaultSystem }, h(Select.Root, { collection: rows, open, onOpenChange: (e) => set(e.open) }, h(Select.HiddenSelect), h(Select.Label, null, 'Rows'), h(Select.Control, null, h(Select.Trigger, null, h(Select.ValueText, { placeholder: 'Select…' })), h(Select.IndicatorGroup, null, h(Select.Indicator))), h(Portal, null, h(Select.Positioner, null, h(Select.Content, null, rows.items.map((item) => h(Select.Item, { item, key: item.value }, item.label, h(Select.ItemIndicator))))))));
};
const box = document.createElement('div');
document.body.append(box);
flushSync(() => createRoot(box).render(h(App)));
/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
/** Chakra draws its list's content a task after the open commits: the loop waits for it. */
const option = (at) => () => document.querySelectorAll('[role="option"]')[at];
window.mount = () => timedOpens(() => flushSync(() => setOpen(true)), () => flushSync(() => setOpen(false)), option(0), option(199));
window.ready = true;`,
      'rac Select (open)': `import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Select, Label, Button, SelectValue, Popover, ListBox, ListBoxItem } from 'react-aria-components';
const ROWS = ${JSON.stringify(ROWS)};
let setOpen;
const App = () => {
  const [open, set] = useState(false);
  setOpen = set;
  return h(Select, { isOpen: open, onOpenChange: set }, h(Label, null, 'Rows'), h(Button, null, h(SelectValue)), h(Popover, null, h(ListBox, null, ROWS.map((r, i) => h(ListBoxItem, { key: i, id: 'r' + i }, r)))));
};
const box = document.createElement('div');
document.body.append(box);
flushSync(() => createRoot(box).render(h(App)));
/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
const option = (at) => () => document.querySelectorAll('[role="option"]')[at];
window.mount = () => timedOpens(() => flushSync(() => setOpen(true)), () => flushSync(() => setOpen(false)), option(0), option(199));
window.ready = true;`,
      'shoelace sl-select (open)': `import '@shoelace-style/shoelace/dist/components/select/select.js';
import '@shoelace-style/shoelace/dist/components/option/option.js';
await customElements.whenDefined('sl-select');
document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<sl-select label="Rows">${ROWS.map((r, i) => `<sl-option value="r${i}">${r}</sl-option>`).join('')}</sl-select>`)});
const select = document.querySelector('sl-select');
await Promise.all([select, ...select.querySelectorAll('sl-option')].map((el) => el.updateComplete));
/** OPENS opens summed, each to its options drawn and laid out; the closes between, to the options gone, off the clock. */
const OPENS = 10;
/**
 * Checked in each frame and once a task after it: a poll that keeps the task queue full starves the frames a library draws
 * from (its positioning in requestAnimationFrame), so the rivals read 11% to 55% slower and Vera the same (Chromium, ten
 * opens: Chakra 4554 to 2034 ms, MUI 259 to 215, react-aria 306 to 245, Shoelace 275 to 245, Vera 72.6 to 71.1). Bounded: an
 * open that never draws gives up after 5 s, and the CONTROL then reads its options missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
const shown = (at) => at()?.checkVisibility() === true;
const timedOpens = async (open, close, first, last) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(() => !shown(first) && !shown(last));
    }
    const t = performance.now();
    await open();
    await until(() => shown(first) && shown(last));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
/** Drawn, not animated: show() resolves only after its open animation. */
const options = select.querySelectorAll('sl-option');
window.mount = () => timedOpens(() => { select.open = true; }, () => { select.open = false; }, () => options[0], () => options[options.length - 1]);
window.ready = true;`,
    },
    floor: '',
    floorPage: `${OPEN_TIMING}let box = null;
const option = (at) => () => box?.querySelectorAll('[role="option"]')[at];
window.mount = (n) => timedOpens(() => { let s = '<ul role="listbox" aria-label="Rows">'; for (let i = 0; i < n; i++) s += '<li role="option">Row ' + (i + 1) + '</li>'; box = document.createElement('div'); box.innerHTML = s + '</ul>'; document.body.append(box); }, () => { box.remove(); }, option(0), option(199));
window.ready = true;`,
  },
  /**
   * 150 accordions of three closed items, each as its library's documentation writes one. Vera's is the platform's
   * `<details>` with the disclosure package's look: no element and no script after the sheet, so bar (a) has nothing to
   * read and the race is bar (b). A `<details>` is a group named by its summary and the rivals' triggers are buttons, so
   * no one role counts every arm: each arm marks its accordion's root, and the CONTROL counts every item's trigger in a
   * marked root at the stop, 3N, so an arm that renders the root without its items fails.
   * Radix's accordion is not installed here.
   */
  disclosure: {
    n: 150,
    role: null,
    atStop: '[data-race-trigger] details[name] > summary, [data-race-trigger] .MuiAccordionSummary-root, [data-race-trigger] [data-scope="accordion"][data-part="item-trigger"], [data-race-trigger] .react-aria-Disclosure [slot="trigger"], [data-race-trigger] > sl-details',
    /** Three triggers per accordion. */
    atStopEach: 3,
    name: null,
    vera: {
      'vera disclosure': { load: [], ran: [], define: bundleOf('disclosure'), markup: DISCLOSURE_GROUP },
      /** The A/A: the same arm on its own pages. */
      'vera disclosure (A/A)': { load: [], ran: [], define: bundleOf('disclosure'), markup: DISCLOSURE_GROUP },
    },
    competitors: {
      'mui Accordion': reactEntry(
        `import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
const ITEMS = ${JSON.stringify(DISCLOSURE_ITEMS)};`,
        "h('div', { key: i, 'data-race-trigger': '' }, ITEMS.map(([q, a], j) => h(Accordion, { key: j }, h(AccordionSummary, null, q), h(AccordionDetails, null, a))))",
      ),
      'chakra Accordion': reactEntry(
        `import { ChakraProvider, defaultSystem, Accordion } from '@chakra-ui/react';
const ITEMS = ${JSON.stringify(DISCLOSURE_ITEMS)};`,
        "h(Accordion.Root, { key: i, collapsible: true, 'data-race-trigger': '' }, ITEMS.map(([q, a], j) => h(Accordion.Item, { key: j, value: 'q' + j }, h(Accordion.ItemTrigger, null, q, h(Accordion.ItemIndicator)), h(Accordion.ItemContent, null, h(Accordion.ItemBody, null, a)))))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'rac DisclosureGroup': reactEntry(
        `import { Button, Disclosure, DisclosureGroup, DisclosurePanel, Heading } from 'react-aria-components';
const ITEMS = ${JSON.stringify(DISCLOSURE_ITEMS)};`,
        "h(DisclosureGroup, { key: i, 'data-race-trigger': '' }, ITEMS.map(([q, a], j) => h(Disclosure, { key: j, id: 'q' + j }, h(Heading, null, h(Button, { slot: 'trigger' }, q)), h(DisclosurePanel, null, h('p', null, a)))))",
      ),
      'shoelace sl-details': `import '@shoelace-style/shoelace/dist/components/details/details.js';
await customElements.whenDefined('sl-details');
window.mount = async (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<div data-race-trigger>${DISCLOSURE_ITEMS.map(([q, a]) => `<sl-details summary="${q}">${a}</sl-details>`).join('')}</div>`)}.repeat(n);
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('sl-details')].map((el) => el.updateComplete));
};
window.ready = true;`,
    },
    floor: DISCLOSURE_GROUP,
  },
  /**
   * 200 closed comboboxes named "City", each as its library's documentation writes one, with six suggestions (a closed
   * list renders none of them in most libraries). Each arm marks its combobox's root, and the CONTROL counts, at the
   * stop, the one text field in each mark: a `combobox` role (Vera's input, the rivals') or the platform's `<input list>`
   * (the floor's, which the engine exposes as a combobox with no attribute). One field per combobox, so N; a root that
   * renders without its field fails. Shoelace 2 has no combobox. Radix has none.
   */
  combobox: {
    n: 200,
    role: null,
    atStop: '[data-race-trigger] [role="combobox"], [data-race-trigger] input[list]',
    name: null,
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: `<x-vera-empty data-race-trigger>${COMBOBOX_PARTS}</x-vera-empty>` },
    vera: {
      'vera combobox': { load: ['combobox'], ran: ['vera-combobox[data-vera-combobox]'], markup: `<vera-combobox data-race-trigger>${COMBOBOX_PARTS}</vera-combobox>` },
      /** The A/A: the same arm on its own pages. */
      'vera combobox (A/A)': { load: ['combobox'], ran: ['vera-combobox[data-vera-combobox]'], markup: `<vera-combobox data-race-trigger>${COMBOBOX_PARTS}</vera-combobox>` },
    },
    competitors: {
      'mui Autocomplete': reactEntry(
        `import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
const CITIES = ${JSON.stringify(CITIES)};`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(Autocomplete, { freeSolo: true, options: CITIES, renderInput: (params) => h(TextField, { ...params, label: 'City' }) }))",
      ),
      'chakra Combobox': reactEntry(
        `import { ChakraProvider, defaultSystem, Portal, Combobox, createListCollection } from '@chakra-ui/react';
const cities = createListCollection({ items: ${JSON.stringify(CITIES)}.map((c) => ({ label: c, value: c })) });`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(Combobox.Root, { collection: cities, allowCustomValue: true }, h(Combobox.Label, null, 'City'), h(Combobox.Control, null, h(Combobox.Input), h(Combobox.IndicatorGroup, null, h(Combobox.ClearTrigger), h(Combobox.Trigger))), h(Portal, null, h(Combobox.Positioner, null, h(Combobox.Content, null, cities.items.map((item) => h(Combobox.Item, { item, key: item.value }, item.label, h(Combobox.ItemIndicator))))))))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'rac ComboBox': reactEntry(
        `import { ComboBox, Label, Input, Button, Popover, ListBox, ListBoxItem } from 'react-aria-components';
const CITIES = ${JSON.stringify(CITIES)};`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(ComboBox, { allowsCustomValue: true }, h(Label, null, 'City'), h('div', null, h(Input), h(Button, null, '▼')), h(Popover, null, h(ListBox, null, CITIES.map((c) => h(ListBoxItem, { key: c, id: c }, c))))))",
      ),
    },
    floor: `<div data-race-trigger>${COMBOBOX_PARTS}</div>`,
  },
  /**
   * 300 sliders named "Volume" at 40, each as its library's documentation writes one. Each arm marks its slider's
   * root, and the CONTROL counts, at the stop, the one slider in each mark: a native range input (Vera's, the floor's,
   * the ones MUI and react-aria render inside their thumbs), a `slider` role (Chakra's thumb), or Shoelace's host, whose
   * input is in its shadow. One per slider, so N; a root that renders without its slider fails.
   */
  range: {
    n: 300,
    role: null,
    atStop: '[data-race-trigger] input[type="range"], [data-race-trigger] [role="slider"]:not(:has(input[type="range"])), [data-race-trigger] > sl-range',
    name: null,
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: `<x-vera-empty unit="percent" data-race-trigger>${RANGE_PARTS}</x-vera-empty>` },
    vera: {
      'vera range': { load: ['range'], ran: ['vera-range input[data-vera-range]'], markup: `<vera-range unit="percent" data-race-trigger>${RANGE_PARTS}</vera-range>` },
      /** The A/A: the same arm on its own pages. */
      'vera range (A/A)': { load: ['range'], ran: ['vera-range input[data-vera-range]'], markup: `<vera-range unit="percent" data-race-trigger>${RANGE_PARTS}</vera-range>` },
    },
    competitors: {
      'mui Slider': reactEntry(
        `import Slider from '@mui/material/Slider';`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(Slider, { 'aria-label': 'Volume', defaultValue: 40 }))",
      ),
      'chakra Slider': reactEntry(
        `import { ChakraProvider, defaultSystem, Slider } from '@chakra-ui/react';`,
        "h(Slider.Root, { key: i, defaultValue: [40], 'data-race-trigger': '' }, h(Slider.Label, null, 'Volume'), h(Slider.Control, null, h(Slider.Track, null, h(Slider.Range)), h(Slider.Thumbs)))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'rac Slider': reactEntry(
        `import { Slider, Label, SliderOutput, SliderTrack, SliderThumb } from 'react-aria-components';`,
        "h(Slider, { key: i, defaultValue: 40, 'data-race-trigger': '' }, h(Label, null, 'Volume'), h(SliderOutput), h(SliderTrack, null, h(SliderThumb)))",
      ),
      'shoelace sl-range': `import '@shoelace-style/shoelace/dist/components/range/range.js';
await customElements.whenDefined('sl-range');
window.mount = async (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify('<div data-race-trigger><sl-range label="Volume" value="40"></sl-range></div>')}.repeat(n);
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('sl-range')].map((el) => el.updateComplete));
};
window.ready = true;`,
    },
    floor: `<div data-race-trigger>${RANGE_PARTS}</div>`,
  },
  /**
   * 300 auto-growing textareas named "Notes", four rows tall, each as its library's documentation writes one. Vera's is
   * the platform's `<textarea>` with the textarea package's look: no element and no script after the sheet, so bar (a)
   * has nothing to read and the race is bar (b). Each arm marks its field's root, and the CONTROL counts, at the stop,
   * the one textarea in each mark (MUI's hidden measuring copy, `aria-hidden`, is not one) or Shoelace's host, whose
   * textarea is in its shadow. One per field, so N; a root that renders without its textarea fails.
   */
  textarea: {
    n: 300,
    role: null,
    atStop: '[data-race-trigger] textarea:not([aria-hidden="true"]), [data-race-trigger] > sl-textarea',
    name: null,
    vera: {
      'vera textarea': { load: [], ran: [], define: bundleOf('textarea'), markup: TEXTAREA_ONE },
      /** The A/A: the same arm on its own pages. */
      'vera textarea (A/A)': { load: [], ran: [], define: bundleOf('textarea'), markup: TEXTAREA_ONE },
    },
    competitors: {
      'mui TextField multiline': reactEntry(
        `import TextField from '@mui/material/TextField';`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(TextField, { label: 'Notes', name: 'notes', multiline: true, minRows: 4 }))",
      ),
      'chakra Textarea': reactEntry(
        `import { ChakraProvider, defaultSystem, Field, Textarea } from '@chakra-ui/react';`,
        "h(Field.Root, { key: i, 'data-race-trigger': '' }, h(Field.Label, null, 'Notes'), h(Textarea, { name: 'notes', rows: 4, autoresize: true }))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'rac TextArea': reactEntry(
        `import { TextField, Label, TextArea } from 'react-aria-components';`,
        "h(TextField, { key: i, name: 'notes', 'data-race-trigger': '' }, h(Label, null, 'Notes'), h(TextArea, { rows: 4 }))",
      ),
      'shoelace sl-textarea': `import '@shoelace-style/shoelace/dist/components/textarea/textarea.js';
await customElements.whenDefined('sl-textarea');
window.mount = async (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify('<div data-race-trigger><sl-textarea label="Notes" name="notes" rows="4" resize="auto"></sl-textarea></div>')}.repeat(n);
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('sl-textarea')].map((el) => el.updateComplete));
};
window.ready = true;`,
    },
    floor: TEXTAREA_ONE,
  },
  /**
   * 400 six-digit code fields, each as its library's documentation writes one. Vera's is the author's one input, drawn
   * as six boxes; Chakra's pin input renders a box per digit. Each arm marks its field's root, and the CONTROL counts,
   * at the stop, one part per field that exists only once the whole field has rendered: Vera's and the floor's input,
   * Chakra's sixth box. One per field, so N. MUI, react-aria and Shoelace have no code field.
   */
  'otp-input': {
    n: 400,
    role: null,
    atStop: '[data-race-trigger] input[autocomplete="one-time-code"]:not([data-scope]), [data-race-trigger] [data-scope="pin-input"][data-part="input"][data-index="5"]',
    name: null,
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: `<x-vera-empty data-race-trigger>${OTP_FIELD}</x-vera-empty>` },
    vera: {
      'vera otp-input': { load: ['otp-input'], ran: ['vera-otp-input[data-vera-otp-input-host]'], markup: `<vera-otp-input data-race-trigger>${OTP_FIELD}</vera-otp-input>` },
      /** The A/A: the same arm on its own pages. */
      'vera otp-input (A/A)': { load: ['otp-input'], ran: ['vera-otp-input[data-vera-otp-input-host]'], markup: `<vera-otp-input data-race-trigger>${OTP_FIELD}</vera-otp-input>` },
    },
    competitors: {
      'chakra PinInput': reactEntry(
        `import { ChakraProvider, defaultSystem, PinInput } from '@chakra-ui/react';`,
        "h(PinInput.Root, { key: i, otp: true, name: 'code', 'data-race-trigger': '' }, h(PinInput.HiddenInput), h(PinInput.Label, null, 'Code from the text message'), h(PinInput.Control, null, [0, 1, 2, 3, 4, 5].map((index) => h(PinInput.Input, { key: index, index }))))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
    },
    floor: `<span data-race-trigger>${OTP_FIELD}</span>`,
  },
  /**
   * 200 tag fields named "Topics", each holding one tag, "css", and a field to add one, as each library's documentation
   * writes it. Each arm marks its root, and the CONTROL counts, at the stop, the two parts in each mark: the tag (Vera's
   * and the floor's checkbox, MUI's chip, Chakra's item) and the field that adds one. Two per root, so 2N; a root that
   * renders without its tag or its field fails. react-aria's TagGroup has no field to add a tag; Shoelace has no tag field.
   */
  'tag-input': {
    n: 200,
    role: null,
    atStop: '[data-race-trigger] li input[type="checkbox"], [data-race-trigger] label > input[name="topic"]:not([type]), [data-race-trigger] .MuiChip-root, [data-race-trigger] .MuiAutocomplete-input, [data-race-trigger] [data-scope="tags-input"][data-part="item"], [data-race-trigger] [data-scope="tags-input"][data-part="input"]',
    /** A tag and the field that adds one. */
    atStopEach: 2,
    name: null,
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: `<x-vera-empty max="5" data-race-trigger>${TAG_PARTS}</x-vera-empty>` },
    vera: {
      'vera tag-input': { load: ['tag-input'], ran: ['vera-tag-input[data-vera-tag-input]'], markup: `<vera-tag-input max="5" data-race-trigger>${TAG_PARTS}</vera-tag-input>` },
      /** The A/A: the same arm on its own pages. */
      'vera tag-input (A/A)': { load: ['tag-input'], ran: ['vera-tag-input[data-vera-tag-input]'], markup: `<vera-tag-input max="5" data-race-trigger>${TAG_PARTS}</vera-tag-input>` },
    },
    competitors: {
      'mui Autocomplete multiple': reactEntry(
        `import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(Autocomplete, { multiple: true, freeSolo: true, options: [], defaultValue: ['css'], renderInput: (params) => h(TextField, { ...params, label: 'Topics' }) }))",
      ),
      'chakra TagsInput': reactEntry(
        `import { ChakraProvider, defaultSystem, TagsInput } from '@chakra-ui/react';`,
        "h(TagsInput.Root, { key: i, defaultValue: ['css'], max: 5, name: 'topic', 'data-race-trigger': '' }, h(TagsInput.Label, null, 'Topics'), h(TagsInput.Control, null, h(TagsInput.Context, null, (api) => api.value.map((value, index) => h(TagsInput.Item, { key: index, index, value }, h(TagsInput.ItemPreview, null, h(TagsInput.ItemText, null, value), h(TagsInput.ItemDeleteTrigger)), h(TagsInput.ItemInput)))), h(TagsInput.Input, { placeholder: 'Add a topic' })), h(TagsInput.HiddenInput))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
    },
    floor: `<div data-race-trigger>${TAG_PARTS}</div>`,
  },
  /**
   * 300 file fields, "Photos", up to three images, each as its library's documentation writes one. Each arm marks its
   * root, and the CONTROL counts, at the stop, the one file input in each mark (every library keeps the platform's, most
   * of them hidden behind a button). One per field, so N; a root that renders without its input fails. Shoelace has no
   * file field; MUI documents a button over a visually hidden input.
   */
  'file-input': {
    n: 300,
    role: null,
    atStop: '[data-race-trigger] input[type="file"]',
    name: null,
    /** A Vera element with the component's declared attributes (none) and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: [], ownsChildren: true }, () => {});", markup: `<x-vera-empty max-size="5MB" max-files="3" previews data-race-trigger>${FILE_FIELD}</x-vera-empty>` },
    vera: {
      'vera file-input': { load: ['file-input'], ran: ['vera-file-input[data-vera-file-input]'], markup: `<vera-file-input max-size="5MB" max-files="3" previews data-race-trigger>${FILE_FIELD}</vera-file-input>` },
      /** The A/A: the same arm on its own pages. */
      'vera file-input (A/A)': { load: ['file-input'], ran: ['vera-file-input[data-vera-file-input]'], markup: `<vera-file-input max-size="5MB" max-files="3" previews data-race-trigger>${FILE_FIELD}</vera-file-input>` },
    },
    competitors: {
      'mui Button (file)': reactEntry(
        `import Button from '@mui/material/Button';
const HIDDEN = { clip: 'rect(0 0 0 0)', clipPath: 'inset(50%)', height: 1, overflow: 'hidden', position: 'absolute', bottom: 0, left: 0, whiteSpace: 'nowrap', width: 1 };`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(Button, { component: 'label', variant: 'contained' }, 'Photos', h('input', { type: 'file', name: 'photos', accept: 'image/*', multiple: true, style: HIDDEN })))",
      ),
      'chakra FileUpload': reactEntry(
        `import { ChakraProvider, defaultSystem, FileUpload } from '@chakra-ui/react';`,
        "h(FileUpload.Root, { key: i, maxFiles: 3, maxFileSize: 5e6, accept: 'image/*', name: 'photos', 'data-race-trigger': '' }, h(FileUpload.HiddenInput), h(FileUpload.Label, null, 'Photos'), h(FileUpload.Trigger, null, 'Upload'), h(FileUpload.List))",
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'rac FileTrigger': reactEntry(
        `import { FileTrigger, Button } from 'react-aria-components';`,
        "h('div', { key: i, 'data-race-trigger': '' }, h(FileTrigger, { allowsMultiple: true, acceptedFileTypes: ['image/*'] }, h(Button, null, 'Photos')))",
      ),
    },
    floor: `<div data-race-trigger>${FILE_FIELD}</div>`,
  },
  /**
   * Closed action menus, each a trigger button, "Actions", and four items in a popover, as the menu's README writes one.
   * The CONTROL counts N `button` roles named "Actions" (a closed popover's items are outside the accessibility tree)
   * and, at the stop, N `[data-race-trigger]`, the mark every arm writes on its trigger. No rivals yet: it runs with
   * VERA_RACE_VERA_ONLY=1.
   */
  menu: {
    n: 300,
    role: 'button',
    atStop: '[data-race-trigger]',
    name: 'Actions',
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['opener'], ownsChildren: true }, () => {});", markup: `<x-vera-empty>${MENU_PARTS}</x-vera-empty>` },
    vera: {
      'vera menu': { load: ['menu'], ran: ['vera-menu[data-vera-menu]'], markup: `<vera-menu>${MENU_PARTS}</vera-menu>` },
      /** The A/A: the same arm on its own pages. */
      'vera menu (A/A)': { load: ['menu'], ran: ['vera-menu[data-vera-menu]'], markup: `<vera-menu>${MENU_PARTS}</vera-menu>` },
    },
    competitors: {},
    floor: MENU_PARTS,
  },
  /**
   * Alerts as the README writes one: a warning around a heading, a paragraph with a link and a close button. The CONTROL
   * counts, at the stop, N `[data-race-title]` (the heading every arm carries) and, on the Vera arms, N alerts served as
   * a named group (`role="group"` with `aria-labelledby`). The element arm registers `./element` itself
   * (`defineAs`), so the `-element` min is read too. No rivals: VERA_RACE_VERA_ONLY=1, read as `CAND` against its base.
   */
  alert: {
    n: 200,
    role: null,
    atStop: '[data-race-title]',
    name: null,
    vera: {
      'vera alert': { load: ['alert'], ran: ['vera-alert[data-vera-alert][role="group"][aria-labelledby]'], markup: `<vera-alert variant="warning">${ALERT_PARTS}</vera-alert>` },
      /** The A/A: the same arm on its own pages. */
      'vera alert (A/A)': { load: ['alert'], ran: ['vera-alert[data-vera-alert][role="group"][aria-labelledby]'], markup: `<vera-alert variant="warning">${ALERT_PARTS}</vera-alert>` },
      'vera alert (element)': { load: [], ran: ['vera-alert[data-vera-alert][role="group"][aria-labelledby]'], define: "const { defineAs } = await import(new URL('../../components/alert/dist/vera-alert-element.min.js', import.meta.resolve('@verajs/core')).href); defineAs('vera-alert');", markup: `<vera-alert variant="warning">${ALERT_PARTS}</vera-alert>` },
    },
    competitors: {},
    floor: ALERT_PARTS,
  },
  /**
   * **`data-vd-css`: 200 elements over 20 texts, against the same 20 rules in one plain stylesheet.** The Vera arm writes
   * each element's CSS in its markup and activates the box inside the timed window (the directive sanitizes, hashes and
   * delivers each distinct text once, then counts every element), so the stop includes the directive's whole work; the
   * floor appends one `<style>` with the 20 rules keyed by class, and the same 200 elements, inside its own timed window.
   * CONTROL: at the stop N `[data-race-css]`, and on the Vera arm N of them hold a hash (no space left in the value).
   */
  'scoped-css': {
    n: 200,
    role: null,
    atStop: '[data-race-css]',
    name: null,
    look: false,
    vera: {
      /** V and V2: the full entry, CSS text in the markup, the A/A pair. */
      'vera data-vd-css': scopedFull(0),
      'vera data-vd-css (A/A)': scopedFull(0),
      /** S: the served entry: the hashes already in the markup, a served `<style>` per hash (the SSR and editor path). */
      'vera data-vd-css served': {
        load: [],
        ran: ['[data-race-css][data-vd-css]:not([data-vd-css*=" "])'],
        mountOwn: true,
        define: `${SCOPED_DIRECTIVES('vera-styles-css-served', 'servedCss')}
const SERVED = ${JSON.stringify(SCOPED_SERVED.map((out) => out && [out.hash, out.css]))};
${scopedMount(`for (const [hash, css] of SERVED) { const style = document.createElement('style'); style.setAttribute('data-vera-css', hash); style.textContent = css; document.head.append(style); }`, `'<p data-race-css data-vd-css="' + SERVED[i % 20][0] + '"><span class="label">x</span></p>'`, `activate(box);
  flush();`)}`,
        markup: '<p data-race-css><span class="label">x</span></p>',
      },
      /** S2: a byte copy of S, its A/A. */
      'vera data-vd-css served (A/A)': {
        load: [],
        ran: ['[data-race-css][data-vd-css]:not([data-vd-css*=" "])'],
        mountOwn: true,
        define: `${SCOPED_DIRECTIVES('vera-styles-css-served', 'servedCss')}
const SERVED = ${JSON.stringify(SCOPED_SERVED.map((out) => out && [out.hash, out.css]))};
${scopedMount(`for (const [hash, css] of SERVED) { const style = document.createElement('style'); style.setAttribute('data-vera-css', hash); style.textContent = css; document.head.append(style); }`, `'<p data-race-css data-vd-css="' + SERVED[i % 20][0] + '"><span class="label">x</span></p>'`, `activate(box);
  flush();`)}`,
        markup: '<p data-race-css><span class="label">x</span></p>',
      },
      /** N: native, no library: a `<style>@scope { … }</style>` child in each element. */
      'native style @scope': {
        load: [],
        ran: [],
        mountOwn: true,
        define: `const NATIVE = ${JSON.stringify(SCOPED_TEXTS.map((text) => `<style>@scope { ${text} }</style>`))};
${scopedMount('', `'<p data-race-css>' + NATIVE[i % 20] + '<span class="label">x</span></p>'`, '')}`,
        markup: '<p data-race-css><span class="label">x</span></p>',
      },
      /** P: V with a busy-wait after the work (VERA_RACE_SCOPED_PLANT_MS, 3x a pilot's V/V2 spread); it must read as a loss. */
      ...(SCOPED_PLANT_MS > 0 ? { 'vera data-vd-css plant': scopedFull(SCOPED_PLANT_MS) } : {}),
    },
    competitors: {},
    floorPage: `const RULES = ${JSON.stringify(SCOPED_TEXTS.map((text, k) => text.replace(':scope', `.t${k}`).replace('.label', `.t${k} .label`)).join('\n'))};
window.mount = (n) => {
  const style = document.createElement('style');
  style.textContent = RULES;
  document.head.append(style);
  let html = '';
  for (let i = 0; i < n; i++) html += '<p data-race-css class="t' + (i % 20) + '"><span class="label">x</span></p>';
  const box = document.createElement('div');
  box.innerHTML = html;
  document.body.append(box);
};
window.ready = true;`,
  },
  /**
   * Toast regions, each with one toast the server wrote, as the README writes one. The CONTROL counts, at the stop, N
   * `[data-race-toast]` and, on the Vera arms, N regions served (a role and the label as its name). Element arm as alert's.
   * No rivals: VERA_RACE_VERA_ONLY=1.
   */
  toast: {
    n: 100,
    role: null,
    atStop: '[data-race-toast]',
    name: null,
    vera: {
      'vera toast': { load: ['toast'], ran: ['vera-toast[role][aria-label="Notifications"]'], markup: `<vera-toast label="Notifications">${TOAST_PARTS}</vera-toast>` },
      /** The A/A: the same arm on its own pages. */
      'vera toast (A/A)': { load: ['toast'], ran: ['vera-toast[role][aria-label="Notifications"]'], markup: `<vera-toast label="Notifications">${TOAST_PARTS}</vera-toast>` },
      'vera toast (element)': { load: [], ran: ['vera-toast[role][aria-label="Notifications"]'], define: "const { defineAs } = await import(new URL('../../components/toast/dist/vera-toast-element.min.js', import.meta.resolve('@verajs/core')).href); defineAs('vera-toast');", markup: `<vera-toast label="Notifications">${TOAST_PARTS}</vera-toast>` },
    },
    competitors: {},
    floor: TOAST_PARTS,
  },
  /**
   * Carousels as the README writes one: a list of four slides, the previous and next buttons hidden until served, and a
   * pages part. The CONTROL counts, at the stop, N `[data-race-list]` and, on the Vera arms, N lists served as the
   * slides (`data-vera-carousel-slides`). Element arm as alert's. No rivals: VERA_RACE_VERA_ONLY=1.
   */
  carousel: {
    n: 100,
    role: null,
    atStop: '[data-race-list]',
    name: null,
    vera: {
      'vera carousel': { load: ['carousel'], ran: ['ul[data-vera-carousel-slides]'], markup: `<vera-carousel aria-label="Rooms">${CAROUSEL_PARTS}</vera-carousel>` },
      /** The A/A: the same arm on its own pages. */
      'vera carousel (A/A)': { load: ['carousel'], ran: ['ul[data-vera-carousel-slides]'], markup: `<vera-carousel aria-label="Rooms">${CAROUSEL_PARTS}</vera-carousel>` },
      'vera carousel (element)': { load: [], ran: ['ul[data-vera-carousel-slides]'], define: "const { defineAs } = await import(new URL('../../components/carousel/dist/vera-carousel-element.min.js', import.meta.resolve('@verajs/core')).href); defineAs('vera-carousel');", markup: `<vera-carousel aria-label="Rooms">${CAROUSEL_PARTS}</vera-carousel>` },
    },
    competitors: {},
    floor: CAROUSEL_PARTS,
  },
  /**
   * 200 popovers, each opened once a sample by its button (`popovertarget`), each open timed to the popover drawn and
   * laid out, each close off the clock. Vera's package places it at the button through the stand-in and the anchor; the
   * floor is the same markup with no script, which the platform opens where it puts a popover. No rivals yet: it runs
   * with VERA_RACE_VERA_ONLY=1. The look is not carried to the floor (its own page).
   */
  'popover-open': {
    n: 1,
    role: null,
    atStop: '[data-race-layer]',
    visible: true,
    name: null,
    /** No element: bar (a) reads against the floor, the platform's own popover opening (Brian, 2026-12-08), anchored at its trigger. */
    barBase: 'floor',
    vera: {
      'vera popover (open)': { load: [], ran: [], mountOwn: true, markup: '', define: openPage(200, POPOVER_PARTS, 'triggers[i].click();', 'layers[i].hidePopover();', bundleOf('popover')) },
      /** The A/A: the same arm on its own pages. */
      'vera popover (open, A/A)': { load: [], ran: [], mountOwn: true, markup: '', define: openPage(200, POPOVER_PARTS, 'triggers[i].click();', 'layers[i].hidePopover();', bundleOf('popover')) },
    },
    competitors: {},
    floor: '',
    floorPage: openPage(200, POPOVER_FLOOR_PARTS, 'triggers[i].click();', 'layers[i].hidePopover();', lookedFloor('popover')) + '\nwindow.ready = true;',
  },
  /**
   * 200 menus, each opened once a sample by a press on its trigger (`popovertarget`), each open timed to the menu drawn
   * and laid out, each close off the clock. On a fresh page every open is that menu's first, so a cut that moves setup
   * work into the first open shows here and not in the menu race. The floor is the same markup with no script, anchored
   * at its trigger. Menu ships no stylesheet file (its look is adopted from the script), so the floor carries no look and
   * bar (a) is not read here: the race reads a candidate against its base (`CAND`). No rivals: VERA_RACE_VERA_ONLY=1.
   */
  'menu-open': {
    n: 1,
    role: null,
    atStop: '[data-race-layer]',
    visible: true,
    name: null,
    barBase: 'floor',
    vera: {
      'vera menu (open)': { load: [], ran: [], mountOwn: true, markup: '', define: openPage(200, MENU_OPEN_PARTS, 'triggers[i].click();', 'layers[i].hidePopover();', bundleOf('menu')) },
      /** The A/A: the same arm on its own pages. */
      'vera menu (open, A/A)': { load: [], ran: [], mountOwn: true, markup: '', define: openPage(200, MENU_OPEN_PARTS, 'triggers[i].click();', 'layers[i].hidePopover();', bundleOf('menu')) },
    },
    competitors: {},
    floor: '',
    floorPage: openPage(200, MENU_OPEN_FLOOR_PARTS, 'triggers[i].click();', 'layers[i].hidePopover();') + '\nwindow.ready = true;',
  },
  /**
   * 400 tooltips, each opened once a sample by keyboard focus on its trigger (no delay on that path), each open timed
   * to the tooltip drawn and laid out, each close (the focus leaving) off the clock. The floor focuses the trigger and
   * calls `showPopover()`: the platform's own opening, with nothing placing it. An engine whose scripted focus is not
   * `:focus-visible` never opens the Vera arm, and its CONTROL then reads the tooltip missing. No rivals yet: it runs
   * with VERA_RACE_VERA_ONLY=1. The look is not carried to the floor (its own page).
   */
  'tooltip-open': {
    n: 1,
    role: null,
    atStop: '[data-race-layer]',
    visible: true,
    name: null,
    /** No element: bar (a) reads against the floor, the platform's own popover opening (Brian, 2026-12-08), anchored at its trigger. */
    barBase: 'floor',
    vera: {
      'vera tooltip (open)': { load: [], ran: [], mountOwn: true, markup: '', define: openPage(400, TOOLTIP_PARTS, 'triggers[i].focus();', 'triggers[i].blur();', bundleOf('tooltip')) },
      /** The A/A: the same arm on its own pages. */
      'vera tooltip (open, A/A)': { load: [], ran: [], mountOwn: true, markup: '', define: openPage(400, TOOLTIP_PARTS, 'triggers[i].focus();', 'triggers[i].blur();', bundleOf('tooltip')) },
    },
    competitors: {},
    floor: '',
    floorPage: openPage(400, TOOLTIP_PARTS, 'triggers[i].focus(); layers[i].showPopover({ source: triggers[i] });', 'layers[i].hidePopover(); triggers[i].blur();', lookedFloor('tooltip')) + '\nwindow.ready = true;',
  },
  /**
   * Closed dialogs, each with the button that opens it, "Edit profile", and a form inside, each as its library's docs write
   * one. React's closed dialogs render only the trigger, by design: the bar reads that as their cost. The CONTROL counts N
   * `button` roles named "Edit profile" (a closed dialog's own buttons are outside the accessibility tree) and, at the
   * stop, N `[data-race-trigger]`, the mark every arm writes on its trigger.
   */
  dialog: {
    n: 300,
    role: 'button',
    atStop: '[data-race-trigger]',
    name: 'Edit profile',
    /** A Vera element with the component's declared attributes and a setup that does nothing: bar (a)'s base. */
    empty: { define: "const { define } = await import('@verajs/core'); define({ tag: 'x-vera-empty', attributes: ['open'], ownsChildren: true }, () => {});", markup: `<x-vera-empty><button data-race-trigger>Edit profile</button><dialog>${DIALOG_BODY}</dialog></x-vera-empty>` },
    vera: {
      'vera dialog': {
        load: ['dialog'],
        ran: ['vera-dialog > button[command="show-modal"]'],
        markup: `<vera-dialog><button slot="trigger" data-race-trigger>Edit profile</button><dialog>${DIALOG_BODY}</dialog></vera-dialog>`,
      },
      /** The A/A: the same arm on its own pages. */
      'vera dialog (A/A)': {
        load: ['dialog'],
        ran: ['vera-dialog > button[command="show-modal"]'],
        markup: `<vera-dialog><button slot="trigger" data-race-trigger>Edit profile</button><dialog>${DIALOG_BODY}</dialog></vera-dialog>`,
      },
    },
    shell: `customElements.define('x-dialog-shell', class extends HTMLElement {});
window.mount = (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify(`<x-dialog-shell><button data-race-trigger>Edit profile</button><dialog>${DIALOG_BODY}</dialog></x-dialog-shell>`)}.repeat(n);
  document.body.append(box);
};
window.ready = true;`,
    competitors: {
      'mui Dialog': reactEntry(
        `import { Fragment } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';`,
        `h(Fragment, { key: i }, h(Button, { 'data-race-trigger': '' }, 'Edit profile'), h(Dialog, { open: false }, h(DialogTitle, null, 'Edit profile'), h('form', null, h(DialogContent, null, h(TextField, { autoFocus: true, name: 'name', label: 'Name' })), h(DialogActions, null, h(Button, null, 'Cancel'), h(Button, { type: 'submit' }, 'Save')))))`,
      ),
      'chakra Dialog': reactEntry(
        `import { ChakraProvider, defaultSystem, Button, CloseButton, Dialog, Field, Input, Portal } from '@chakra-ui/react';`,
        `h(Dialog.Root, { key: i }, h(Dialog.Trigger, { asChild: true }, h(Button, { 'data-race-trigger': '' }, 'Edit profile')), h(Portal, null, h(Dialog.Backdrop), h(Dialog.Positioner, null, h(Dialog.Content, null, h(Dialog.Header, null, h(Dialog.Title, null, 'Edit profile')), h(Dialog.Body, null, h(Field.Root, null, h(Field.Label, null, 'Name'), h(Input, { name: 'name' }))), h(Dialog.Footer, null, h(Dialog.ActionTrigger, { asChild: true }, h(Button, { variant: 'outline' }, 'Cancel')), h(Button, null, 'Save')), h(Dialog.CloseTrigger, { asChild: true }, h(CloseButton, { size: 'sm' }))))))`,
        'h(ChakraProvider, { value: defaultSystem }, items)',
      ),
      'shoelace sl-dialog': `import '@shoelace-style/shoelace/dist/components/dialog/dialog.js';
import '@shoelace-style/shoelace/dist/components/input/input.js';
import '@shoelace-style/shoelace/dist/components/button/button.js';
await customElements.whenDefined('sl-dialog');
window.mount = async (n) => {
  const box = document.createElement('div');
  box.innerHTML = ${JSON.stringify('<button data-race-trigger>Edit profile</button><sl-dialog label="Edit profile"><sl-input name="name" label="Name" autofocus></sl-input><sl-button slot="footer">Cancel</sl-button><sl-button slot="footer" variant="primary">Save</sl-button></sl-dialog>')}.repeat(n);
  for (const trigger of box.querySelectorAll('[data-race-trigger]')) trigger.addEventListener('click', () => trigger.nextElementSibling.show());
  document.body.append(box);
  await Promise.all([...box.querySelectorAll('sl-dialog, sl-input, sl-button')].map((el) => el.updateComplete));
};
window.ready = true;`,
      'rac DialogTrigger': reactEntry(
        `import { Button, Dialog, DialogTrigger, Heading, Input, Label, Modal, TextField } from 'react-aria-components';`,
        `h(DialogTrigger, { key: i }, h(Button, { 'data-race-trigger': '' }, 'Edit profile'), h(Modal, null, h(Dialog, null, h('form', null, h(Heading, { slot: 'title' }, 'Edit profile'), h(TextField, { autoFocus: true, name: 'name' }, h(Label, null, 'Name'), h(Input)), h(Button, { slot: 'close' }, 'Cancel'), h(Button, { type: 'submit' }, 'Save')))))`,
      ),
    },
    floor: `<button data-race-trigger>Edit profile</button><dialog>${DIALOG_BODY}</dialog>`,
  },
  /**
   * Opening one dialog, centered, thirty times a sample: each open timed to the dialog drawn AND its first focus placed
   * inside it (the name field, `autofocus` in every arm), then laid out; each close, to the dialog gone, off the clock, so
   * the libraries' different exit animations are not timed. Each page builds its closed dialog before the clock. The
   * drawer (placement `end`) is its own race, so placements compare like with like. The floor: `showModal()` on a plain
   * `<dialog>` with the same form, named by its heading.
   */
  'dialog-open': {
    n: 1,
    role: 'dialog',
    atStop: '[role="dialog"], dialog[open]',
    visible: true,
    name: 'Edit profile',
    vera: {
      'vera dialog (open)': {
        load: ['dialog'],
        ran: [],
        mountOwn: true,
        define: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<vera-dialog><button slot="trigger">Edit profile</button><dialog>${DIALOG_BODY}</dialog></vera-dialog>`)});
flush();
const host = document.querySelector('vera-dialog');
const dialog = host.querySelector('dialog');
${"/**\n * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).\n * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.\n */\nconst until = (ready) => new Promise((done) => {\n  const channel = new MessageChannel();\n  const end = performance.now() + 5000;\n  const over = () => ready() || performance.now() > end;\n  const frame = () => (over() ? done() : channel.port2.postMessage(0));\n  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));\n  if (over()) done(); else requestAnimationFrame(frame);\n});\n/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */\nconst OPENS = 30;\nconst opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);\nconst closed = (panel) => () => panel()?.checkVisibility() !== true;\nconst timedOpens = async (open, close, panel) => {\n  let sum = 0;\n  for (let i = 0; i < OPENS; i++) {\n    if (i > 0) {\n      await close();\n      await until(closed(panel));\n    }\n    const t = performance.now();\n    await open();\n    await until(opened(panel));\n    void document.body.offsetHeight;\n    sum += performance.now() - t;\n  }\n  return sum;\n};"}
window.mount = () => timedOpens(() => { host.setAttribute('open', ''); flush(); }, () => { host.removeAttribute('open'); flush(); }, () => dialog);`,
        markup: '',
      },
      /** The A/A: the same arm on its own pages. */
      'vera dialog (open, A/A)': {
        load: ['dialog'],
        ran: [],
        mountOwn: true,
        define: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<vera-dialog><button slot="trigger">Edit profile</button><dialog>${DIALOG_BODY}</dialog></vera-dialog>`)});
flush();
const host = document.querySelector('vera-dialog');
const dialog = host.querySelector('dialog');
${"/**\n * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).\n * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.\n */\nconst until = (ready) => new Promise((done) => {\n  const channel = new MessageChannel();\n  const end = performance.now() + 5000;\n  const over = () => ready() || performance.now() > end;\n  const frame = () => (over() ? done() : channel.port2.postMessage(0));\n  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));\n  if (over()) done(); else requestAnimationFrame(frame);\n});\n/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */\nconst OPENS = 30;\nconst opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);\nconst closed = (panel) => () => panel()?.checkVisibility() !== true;\nconst timedOpens = async (open, close, panel) => {\n  let sum = 0;\n  for (let i = 0; i < OPENS; i++) {\n    if (i > 0) {\n      await close();\n      await until(closed(panel));\n    }\n    const t = performance.now();\n    await open();\n    await until(opened(panel));\n    void document.body.offsetHeight;\n    sum += performance.now() - t;\n  }\n  return sum;\n};"}
window.mount = () => timedOpens(() => { host.setAttribute('open', ''); flush(); }, () => { host.removeAttribute('open'); flush(); }, () => dialog);`,
        markup: '',
      },
    },
    competitors: {
      'mui Dialog (open)': `import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
let setOpen;
const App = () => {
  const [open, set] = useState(false);
  setOpen = set;
  return h(Dialog, { open, onClose: () => set(false), 'aria-labelledby': 'edit-title' }, h(DialogTitle, { id: 'edit-title' }, 'Edit profile'), h('form', null, h(DialogContent, null, h(TextField, { autoFocus: true, name: 'name', label: 'Name' })), h(DialogActions, null, h(Button, null, 'Cancel'), h(Button, { type: 'submit' }, 'Save'))));
};
const box = document.createElement('div');
document.body.append(box);
flushSync(() => createRoot(box).render(h(App)));
/**
 * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).
 * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */
const OPENS = 30;
const opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);
const closed = (panel) => () => panel()?.checkVisibility() !== true;
const timedOpens = async (open, close, panel) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(closed(panel));
    }
    const t = performance.now();
    await open();
    await until(opened(panel));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
window.mount = () => timedOpens(() => flushSync(() => setOpen(true)), () => flushSync(() => setOpen(false)), () => document.querySelector('[role="dialog"]'));
window.ready = true;`,
      'chakra Dialog (open)': `import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ChakraProvider, defaultSystem, Button, CloseButton, Dialog, Field, Input, Portal } from '@chakra-ui/react';
let setOpen;
const App = () => {
  const [open, set] = useState(false);
  setOpen = set;
  return h(ChakraProvider, { value: defaultSystem }, h(Dialog.Root, { open, onOpenChange: (e) => set(e.open) }, h(Portal, null, h(Dialog.Backdrop), h(Dialog.Positioner, null, h(Dialog.Content, null, h(Dialog.Header, null, h(Dialog.Title, null, 'Edit profile')), h(Dialog.Body, null, h(Field.Root, null, h(Field.Label, null, 'Name'), h(Input, { name: 'name', autoFocus: true }))), h(Dialog.Footer, null, h(Dialog.ActionTrigger, { asChild: true }, h(Button, { variant: 'outline' }, 'Cancel')), h(Button, null, 'Save')), h(Dialog.CloseTrigger, { asChild: true }, h(CloseButton, { size: 'sm' })))))));
};
const box = document.createElement('div');
document.body.append(box);
flushSync(() => createRoot(box).render(h(App)));
/**
 * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).
 * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */
const OPENS = 30;
const opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);
const closed = (panel) => () => panel()?.checkVisibility() !== true;
const timedOpens = async (open, close, panel) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(closed(panel));
    }
    const t = performance.now();
    await open();
    await until(opened(panel));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
window.mount = () => timedOpens(() => flushSync(() => setOpen(true)), () => flushSync(() => setOpen(false)), () => document.querySelector('[role="dialog"]'));
window.ready = true;`,
      'rac Modal (open)': `import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button, Dialog, Heading, Input, Label, Modal, TextField } from 'react-aria-components';
let setOpen;
const App = () => {
  const [open, set] = useState(false);
  setOpen = set;
  return h(Modal, { isOpen: open, onOpenChange: set }, h(Dialog, null, h('form', null, h(Heading, { slot: 'title' }, 'Edit profile'), h(TextField, { autoFocus: true, name: 'name' }, h(Label, null, 'Name'), h(Input)), h(Button, { slot: 'close' }, 'Cancel'), h(Button, { type: 'submit' }, 'Save'))));
};
const box = document.createElement('div');
document.body.append(box);
flushSync(() => createRoot(box).render(h(App)));
/**
 * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).
 * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.
 */
const until = (ready) => new Promise((done) => {
  const channel = new MessageChannel();
  const end = performance.now() + 5000;
  const over = () => ready() || performance.now() > end;
  const frame = () => (over() ? done() : channel.port2.postMessage(0));
  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));
  if (over()) done(); else requestAnimationFrame(frame);
});
/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */
const OPENS = 30;
const opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);
const closed = (panel) => () => panel()?.checkVisibility() !== true;
const timedOpens = async (open, close, panel) => {
  let sum = 0;
  for (let i = 0; i < OPENS; i++) {
    if (i > 0) {
      await close();
      await until(closed(panel));
    }
    const t = performance.now();
    await open();
    await until(opened(panel));
    void document.body.offsetHeight;
    sum += performance.now() - t;
  }
  return sum;
};
window.mount = () => timedOpens(() => flushSync(() => setOpen(true)), () => flushSync(() => setOpen(false)), () => document.querySelector('[role="dialog"]'));
window.ready = true;`,
      'shoelace sl-dialog (open)': `import '@shoelace-style/shoelace/dist/components/dialog/dialog.js';
import '@shoelace-style/shoelace/dist/components/input/input.js';
import '@shoelace-style/shoelace/dist/components/button/button.js';
await customElements.whenDefined('sl-dialog');
document.body.insertAdjacentHTML('beforeend', '<sl-dialog label="Edit profile"><sl-input name="name" label="Name" autofocus></sl-input><sl-button slot="footer">Cancel</sl-button><sl-button slot="footer" variant="primary">Save</sl-button></sl-dialog>');
const dialog = document.querySelector('sl-dialog');
await Promise.all([dialog, ...dialog.querySelectorAll('sl-input, sl-button')].map((el) => el.updateComplete));
${"/**\n * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).\n * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.\n */\nconst until = (ready) => new Promise((done) => {\n  const channel = new MessageChannel();\n  const end = performance.now() + 5000;\n  const over = () => ready() || performance.now() > end;\n  const frame = () => (over() ? done() : channel.port2.postMessage(0));\n  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));\n  if (over()) done(); else requestAnimationFrame(frame);\n});\n/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */\nconst OPENS = 30;\nconst opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);\nconst closed = (panel) => () => panel()?.checkVisibility() !== true;\nconst timedOpens = async (open, close, panel) => {\n  let sum = 0;\n  for (let i = 0; i < OPENS; i++) {\n    if (i > 0) {\n      await close();\n      await until(closed(panel));\n    }\n    const t = performance.now();\n    await open();\n    await until(opened(panel));\n    void document.body.offsetHeight;\n    sum += performance.now() - t;\n  }\n  return sum;\n};"}
/** The panel in its shadow root, which the focused sl-input (light DOM) sits in through its slot: the host contains it. */
const panel = () => dialog.shadowRoot.querySelector('[part~="panel"]');
const opened2 = () => panel()?.checkVisibility() === true && dialog.contains(document.activeElement);
/** Opening: drawn and focused inside. Closing: the panel itself gone, so the next open never lands mid-hide. */
window.mount = () => timedOpens(() => { dialog.open = true; }, () => { dialog.open = false; }, () => ({ checkVisibility: () => (dialog.open ? opened2() : panel()?.checkVisibility() === true), contains: () => true }));
window.ready = true;`,
    },
    floor: '',
    floorPage: `document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<dialog aria-labelledby="edit-title">${DIALOG_BODY.replace('<h2>', '<h2 id="edit-title">')}</dialog>`)});
const dialog = document.querySelector('dialog');
${"/**\n * Checked in each frame and once a task after it (a tight task poll starves the frames a library draws from: BROWSER-LEDGER).\n * Bounded: an open that never draws gives up after 5 s, and the CONTROL then reads the dialog missing.\n */\nconst until = (ready) => new Promise((done) => {\n  const channel = new MessageChannel();\n  const end = performance.now() + 5000;\n  const over = () => ready() || performance.now() > end;\n  const frame = () => (over() ? done() : channel.port2.postMessage(0));\n  channel.port1.onmessage = () => (over() ? done() : requestAnimationFrame(frame));\n  if (over()) done(); else requestAnimationFrame(frame);\n});\n/** OPENS opens summed, each to its panel drawn and its first focus placed inside, then laid out; the closes off the clock. */\nconst OPENS = 30;\nconst opened = (panel) => () => panel()?.checkVisibility() === true && panel().contains(document.activeElement);\nconst closed = (panel) => () => panel()?.checkVisibility() !== true;\nconst timedOpens = async (open, close, panel) => {\n  let sum = 0;\n  for (let i = 0; i < OPENS; i++) {\n    if (i > 0) {\n      await close();\n      await until(closed(panel));\n    }\n    const t = performance.now();\n    await open();\n    await until(opened(panel));\n    void document.body.offsetHeight;\n    sum += performance.now() - t;\n  }\n  return sum;\n};"}
window.mount = () => timedOpens(() => dialog.showModal(), () => dialog.close(), () => dialog);
window.ready = true;`,
  },
  /**
   * **The renderer's template prepare** (the parse and the walk after it, once per template literal): N light elements,
   * `x-prep-0` … `x-prep-<N-1>`, each rendering its OWN template literal of one `<p>` carrying A attributes, so every
   * element's first render prepares a template, and the mount times N prepares plus N first renders. Three arms by
   * attributes per tag (1, 10, 40): every name distinct (`a0` …), the odd ones bound and the even ones static, a lone
   * attribute bound, as real templates are. Each literal is its own `new Function` source, so its strings are its own
   * (one source called twice would share one template); the tags are defined before t0. The CONTROL counts, at the
   * stop, the `<p>` holding every one of its A names, N of them: an arm that rendered nothing fails, not reads cheap.
   * Vera-only (no rival prepares a Vera template): run it with VERA_RACE_VERA_ONLY=1. The floor is the rendered markup
   * written as HTML, no script. Each count is its own row.
   */
  'renderer-prepare': {
    n: 200,
    role: null,
    name: null,
    look: false,
    atStop: PREP_COUNTS.map((a) => `.x-prep-a${a} > p${PREP_NAMES(a).map((name) => `[${name}]`).join('')}`).join(', '),
    vera: Object.fromEntries(
      PREP_COUNTS.map((a) => [
        `vera prepare ${a} attr${a === 1 ? '' : 's'}`,
        {
          load: [],
          ran: [],
          get define() {
            return prepDefine(a, N);
          },
          markup: `<x-prep-§ class="x-prep-a${a}"></x-prep-§>`,
        },
      ]),
    ),
    competitors: {},
    floor: `<div class="x-prep-a40">${prepParagraph(40)}</div>`,
  },
};
/** VERA_RACE_LIST=1 prints the races and stops. */
if (process.env.VERA_RACE_LIST === '1') {
  console.log(Object.keys(RACES).join('\n'));
  process.exit(0);
}
const race = RACES[RACE];
if (race === undefined) throw new Error(`usage: node components/race.mjs <${Object.keys(RACES).join('|')}> [samples] [engine] [n]`);
/**
 * menu-open's reading is not yet trusted: its timed window holds `until` (a frame and a message), and whether an open
 * resolves on the first check, so no frame is timed, is not established. Until each open asserts that, the cell gives
 * no verdict; VERA_RACE_MENU_OPEN=1 runs it to study that question.
 */
if (RACE === 'menu-open' && process.env.VERA_RACE_MENU_OPEN !== '1')
  throw new Error('[vera] menu-open: unresolved (whether an open resolves without a frame on the clock is not established); VERA_RACE_MENU_OPEN=1 runs it to study that');
/** How many of each control a page mounts: the race's own, or more where a small effect needs it to rise above the A/A. */
const N = Number(process.argv[5] ?? race.n);
/** What the CONTROL counts at the clock's stop: `atStopEach` per instance where one instance renders several. */
const AT_STOP = N * (race.atStopEach ?? 1);

/** The repo root's esbuild (the bench's own skipped its install script). */
const esbuild = createRequire(join(REPO, 'package.json'))('esbuild');
const versionOf = (pkg) => JSON.parse(readFileSync(join(BENCH, 'node_modules', pkg, 'package.json'), 'utf8')).version;
const fileOf = (arm) => `${RACE}-${arm.replace(/[^a-z0-9]+/gi, '-')}`;

/** The arms built from an entry: the competitors, and the shell where the race has one. */
const SHELL = 'empty element (shell)';
/** A control (VERA_RACE_LOOK_NONE): the template shell as one esbuild bundle of the built runtime, no import map. */
const VERA_BUNDLE =
  process.env.VERA_RACE_LOOK_NONE === '1' && race.shell
    ? {
        'shell (vera bundle)': `import { wire, flush } from ${JSON.stringify(posix(join(VERA_ROOT, 'packages/core/dist/vera.min.js')))};
import { renderer } from ${JSON.stringify(posix(join(VERA_ROOT, 'packages/renderer/dist/vera-renderer.min.js')))};
import { styles } from ${JSON.stringify(posix(join(VERA_ROOT, 'packages/styles/dist/vera-styles.min.js')))};
wire([renderer, styles]);
${race.shell.replace('document.body.append(box);', 'document.body.append(box); flush();')}`,
      }
    : {};
/**
 * VERA_RACE_VERA_ONLY=1: no competitor arms, for a diagnosis run that reads a candidate against its base (the shell, the
 * floor, the empty element and every Vera arm stay). Bar (b) has nothing to read then, and says so.
 */
/** A race against its own base (`vsBase`) has no competitors to read, as VERA_RACE_VERA_ONLY=1 runs any race; nor does a `verdict` or `direct` run (ARMS_MODE). */
const VERA_ONLY = process.env.VERA_RACE_VERA_ONLY === '1' || race.vsBase === true || ARMS_MODE !== 'all';
const RIVALS = VERA_ONLY ? {} : race.competitors;
/** A race with no rivals yet would read bar (b) against nothing ("BEATS" at Infinity): it runs Vera-only or not at all. */
if (!VERA_ONLY && Object.keys(RIVALS).length === 0) throw new Error(`${RACE} has no rivals: run it with VERA_RACE_VERA_ONLY=1`);
const BUILT = { ...RIVALS, ...(race.shell ? { [SHELL]: race.shell } : {}), ...VERA_BUNDLE };
for (const [arm, source] of Object.entries(BUILT)) {
  writeFileSync(join(OUT, `${fileOf(arm)}.entry.js`), source);
  await esbuild.build({
    entryPoints: [join(OUT, `${fileOf(arm)}.entry.js`)],
    outfile: join(OUT, `${fileOf(arm)}.js`),
    bundle: true,
    format: 'esm',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(BENCH, 'node_modules')],
    logLevel: 'error',
  });
}

/** Vera's page: the checkout's components-page import map, renderer and styles wired, the arm's components loaded. */
/**
 * A checkout's import map: the components page's, plus an entry for each module this race's arms load that the page
 * does not (a sub-entry such as `select/fonts`), from that package's own `exports`, its production file. Without it a
 * page imports a name its map lacks, throws before it says it is ready, and the race waits out its timeout.
 */
const BASE_LOAD = new Map((process.env.VERA_RACE_BASE_LOAD ?? '').split(',').filter(Boolean).map((pair) => pair.split('=')));
/** An arm as the base checkout loads it, on every route serving its bytes (the page, `/aa`, the bundle): each module renamed by VERA_RACE_BASE_LOAD, the rest as the arm says. */
const atBase = (spec) => (BASE_LOAD.size === 0 ? spec : { ...spec, load: spec.load.map((name) => BASE_LOAD.get(name) ?? name) });
const mapOf = (root, base = false) => {
  const map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(readFileSync(join(root, 'examples/components/index.html'), 'utf8'))[1]);
  for (const name of new Set(Object.values(race.vera).flatMap((spec) => (base ? atBase(spec) : spec).load))) {
    const specifier = `@vera-components/${name}`;
    if (specifier in map.imports) continue;
    const [pkg, ...sub] = name.split('/');
    const exported = JSON.parse(readFileSync(join(root, 'packages/components', pkg, 'package.json'), 'utf8')).exports?.[sub.length ? `./${sub.join('/')}` : '.']?.default;
    if (typeof exported !== 'string') throw new Error(`[vera] ${RACE}: ${specifier} is loaded by an arm, and neither the components page's map nor its package's exports at ${root} names it`);
    map.imports[specifier] = `/packages/components/${pkg}/${exported.replace(/^\.\//, '')}`;
  }
  return JSON.stringify(map);
};
const veraMap = mapOf(VERA_ROOT, true);
/**
 * The candidate's (and the planted build's) own map: the base's entries, and any it adds beside them (a lazy module the
 * candidate loads, select's `./window`). Served the base's map, a candidate that adds one loads it from nowhere and races
 * its failure path. An entry in both maps that names another file is refused: then the two pages would load different files
 * under one name. One the candidate dropped is printed: a page that still loads it fails its own controls, and a bundle
 * does not build.
 */
const mapAdding = (root, what) => {
  const base = JSON.parse(veraMap).imports;
  const own = mapOf(root);
  const imports = JSON.parse(own).imports;
  const changed = Object.keys(base).filter((name) => name in imports && imports[name] !== base[name]);
  if (changed.length) throw new Error(`the ${what}'s examples/components import map changes the base's ${changed.join(', ')}: ${root} cannot be raced against ${VERA_ROOT}`);
  const added = Object.keys(imports).filter((name) => !(name in base));
  const dropped = Object.keys(base).filter((name) => !(name in imports));
  if (added.length || dropped.length) console.log(`MAP: against the base's import map the ${what} adds ${added.join(', ') || 'nothing'} and drops ${dropped.join(', ') || 'nothing'}`);
  return own;
};
const candMap = CANDIDATE === undefined ? null : mapAdding(CANDIDATE, 'candidate');
const plantMap = PLANTED !== undefined ? mapAdding(PLANTED, 'planted build') : PLANT_IN_RUN_MS > 0 ? candMap : null;
/** The map a page under `root` is served. */
const mapAt = (root) => (root === '/cand' || root === '/cand2' ? candMap : root === '/plant' ? plantMap : veraMap);
/** `root` is '' for the base's bundles and '/cand' (or its copy's '/cand2') for the candidate's: every Vera URL on the page moves under it. */
const veraScript = ({ load, markup, define = '', bare = false, warm = false, importsOnly = false, foreign = false, direct = false, mountOwn = false }, root = '') =>
  `${direct ? `const { wire, flush } = await import(new URL('${root}/packages/core/dist/vera.min.js', import.meta.url).href);
const { renderer } = await import(new URL('${root}/packages/renderer/dist/vera-renderer.min.js', import.meta.url).href);
const { styles } = await import(new URL('${root}/packages/styles/dist/vera-styles.min.js', import.meta.url).href);
wire([renderer, styles]);` : bare ? `const flush = () => {};${foreign ? "\nawait import('/out/foreign.js');" : ''}` : importsOnly ? `await import('@verajs/core');
await import('@verajs/renderer');
await import('@verajs/styles');
const flush = () => {};` : `const { wire, flush } = await import('@verajs/core');
const { renderer } = await import('@verajs/renderer');
const { styles } = await import('@verajs/styles');
wire([renderer, styles]);`}
${load.map((name) => `await import('@vera-components/${name}');`).join('\n')}
${define}
const ONE = ${JSON.stringify(markup)};
/** For the look capture (outside every timed window): the page's own flush. */
window.raceFlush = flush;
${warm ? "{ const b = document.createElement('div'); b.innerHTML = ONE; document.body.append(b); flush(); b.remove(); }" : ''}
${mountOwn ? '/** The arm\'s define set its own timed mount. */' : "window.mount = (n) => { const s = [performance.now()]; const box = document.createElement('div'); box.innerHTML = " + (markup.includes('§') ? "Array.from({ length: n }, (_, i) => ONE.replaceAll('§', i)).join('')" : 'ONE.repeat(n)') + "; s.push(performance.now()); document.body.append(box); s.push(performance.now()); flush(); " + ((root === '/cand' || root === '/cand2') && PLANT_MS > 0 ? `{ const e = performance.now() + ${PLANT_MS}; while (performance.now() < e); } ` : root === '/plant' && PLANT_IN_RUN_MS > 0 ? `{ const e = performance.now() + ${PLANT_IN_RUN_MS}; while (performance.now() < e); } ` : '') + "s.push(performance.now()); window.steps = s; };"}
window.ready = true;
`;
const veraPage = (spec, root = '') =>
  `<!DOCTYPE html>${spec.noMap ? '' : `<script type="importmap">${mapAt(root).replaceAll('"/packages/', `"${root}/packages/`)}</script>`}<body><script type="module">
${veraScript(root === '/cand' || root === '/cand2' || root === '/plant' ? spec : atBase(spec), root)}</script>`;
const competitorPage = (arm) =>
  arm.startsWith('shoelace')
    ? `<!DOCTYPE html><link rel="stylesheet" href="/sl/light.css"><body class="sl-theme-light"><script type="module" src="/out/${fileOf(arm)}.js"></script>`
    : `<!DOCTYPE html><body><script type="module" src="/out/${fileOf(arm)}.js"></script>`;
/**
 * Each Vera arm, and under a candidate its A/A copy and the candidate's, with the root its page loads from. An arm the
 * race already names an A/A copy is not copied again.
 */
const VERA = Object.fromEntries(
  Object.entries(race.vera).flatMap(([arm, spec]) =>
    CANDIDATE === undefined || arm.includes('A/A')
      ? [[arm, { spec, root: '' }]]
      : [
          [arm, { spec, root: '' }],
          [`${arm} A/A`, { spec, root: '' }],
          [`${arm} /aa`, { spec, root: '/aa' }],
          [`${arm} /aa2`, { spec, root: '/aa2' }],
          [`${arm} cand`, { spec, root: '/cand' }],
          [`${arm} cand2`, { spec, root: '/cand2' }],
          ...(HAS_PLANT ? [[`${arm} P`, { spec, root: '/plant' }]] : []),
        ],
  ),
);
/**
 * **Each Vera arm that loads components also runs bundled** (`<arm> (bundle)`): the same script built by esbuild into one
 * file, production, minified, as every rival is, and as an npm build ships it. Every name the components page's import map
 * knows resolves to this tree's file, so the bytes are the import-map arm's. The import-map arm is Vera's CDN mode; on
 * Firefox a page that loads several separate modules pays ~100+ ms at its first layout whatever they hold (BROWSER-LEDGER),
 * a cost no bundled rival pays, so the bar is read on both rows. Not for the shells or the A/A copies. Under a candidate
 * the bundled arm runs three times too: `(bundle) A/A` is the same file under another name, and `(bundle) cand` is the
 * same entry bundled against the candidate's checkout, so a change can be read off the import-map page (on Firefox that
 * page can sit in a slow first-layout mode that buries a small effect).
 */
const MAPPED = Object.fromEntries(Object.entries(JSON.parse(veraMap).imports).map(([name, url]) => [name, join(VERA_ROOT, url)]));
const mapPlugin = (mapped) => ({
  name: 'vera-import-map',
  setup(build) {
    build.onResolve({ filter: /^@vera/ }, (args) => (mapped[args.path] === undefined ? undefined : { path: mapped[args.path] }));
  },
});
const fromMap = mapPlugin(MAPPED);
/** The candidate's checkout behind its own map (the base's entries, and any it adds). */
const fromCandidate =
  CANDIDATE === undefined ? null : mapPlugin(Object.fromEntries(Object.entries(JSON.parse(candMap).imports).map(([name, url]) => [name, join(CANDIDATE, url)])));
const bundleArm = (name, plugin) =>
  esbuild.build({
    entryPoints: [join(OUT, `${fileOf(name)}.entry.js`)],
    outfile: join(OUT, `${fileOf(name)}.js`),
    bundle: true,
    format: 'esm',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [plugin],
    logLevel: 'error',
  });
for (const [arm, spec] of Object.entries(race.vera)) {
  if (ARMS_MODE === 'direct' || !spec.load.length || spec.bare || spec.importsOnly || spec.direct || spec.noMap || arm.includes('A/A')) continue;
  const name = `${arm} (bundle)`;
  writeFileSync(join(OUT, `${fileOf(name)}.entry.js`), veraScript(atBase(spec)));
  await bundleArm(name, fromMap);
  VERA[name] = { spec, root: '', bundled: true };
  if (CANDIDATE === undefined) continue;
  const copy = `${name} A/A`;
  copyFileSync(join(OUT, `${fileOf(name)}.js`), join(OUT, `${fileOf(copy)}.js`));
  VERA[copy] = { spec, root: '', bundled: true };
  const cand = `${name} cand`;
  writeFileSync(join(OUT, `${fileOf(cand)}.entry.js`), veraScript(spec));
  await bundleArm(cand, fromCandidate);
  /** A candidate bundle the same as the base's raced nothing: its checkout did not reach the bundle. */
  if (readFileSync(join(OUT, `${fileOf(cand)}.js`), 'utf8') === readFileSync(join(OUT, `${fileOf(name)}.js`), 'utf8'))
    throw new Error(`${cand}: the same bytes as ${name}; the candidate's bundles did not reach it`);
  VERA[cand] = { spec, root: '', bundled: true };
  const candCopy = `${name} cand2`;
  copyFileSync(join(OUT, `${fileOf(cand)}.js`), join(OUT, `${fileOf(candCopy)}.js`));
  VERA[candCopy] = { spec, root: '', bundled: true };
}
/** A race with no floor would race a page that writes "undefined" N times: only a race against its own base has none. */
if (race.vsBase !== true && race.floor === undefined && race.floorPage === undefined) throw new Error(`[vera] ${RACE}: no floor, and not a race against its own base (vsBase)`);
if (race.vsBase === true && (race.floor !== undefined || race.floorPage !== undefined || race.empty !== undefined || race.shell !== undefined)) throw new Error(`[vera] ${RACE}: a race against its own base has no floor, empty element or shell`);
/** The empty Vera element (bar (a)'s base, Brian 2026-12-05), raced in every race that names one. */
const EMPTY_ARM = 'vera empty element';
if (race.empty) VERA[EMPTY_ARM] = { spec: { load: [], ran: ['x-vera-empty:defined'], ...race.empty }, root: '' };
const PAGES = {
  ...Object.fromEntries(Object.entries(VERA).map(([arm, { spec, root, bundled }]) => [arm, bundled ? competitorPage(arm) : veraPage(spec, root)])),
  ...Object.fromEntries(Object.keys(BUILT).map((arm) => [arm, competitorPage(arm)])),
  ...(race.vsBase ? {} : { 'html floor': race.floorPage ? `<!DOCTYPE html><body><script type="module">\n${race.floorPage}\n</script>` : `<!DOCTYPE html><body><script type="module">
window.mount = (n) => { let s = ''; for (let i = 0; i < n; i++) s += ${JSON.stringify(race.floor)}.replaceAll('§', i); const box = document.createElement('div'); box.innerHTML = s; document.body.append(box); };
window.ready = true;
</script>` }),
};
if (PLANT_MS > 0) {
  if (Object.values(race.vera).some((spec) => spec.mountOwn)) throw new Error(`VERA_RACE_PLANT_MS: ${RACE} has an arm with its own mount, which the plant does not reach`);
  const plain = Object.keys(VERA).filter((arm) => (arm.endsWith(' cand') || arm.endsWith(' cand2')) && !VERA[arm].bundled);
  const missing = plain.filter((arm) => !PAGES[arm].includes('while (performance.now() < e);'));
  if (plain.length === 0 || missing.length) throw new Error(`VERA_RACE_PLANT_MS: the busy-wait is not on ${missing.length ? missing.join(', ') : 'any cand page'}`);
  console.log(`PLANT: +${PLANT_MS} ms busy-wait on ${plain.length} plain cand page(s): ${plain.join(', ')}`);
}
if (PLANT_IN_RUN_MS > 0) {
  if (Object.values(race.vera).some((spec) => spec.mountOwn)) throw new Error(`VERA_RACE_PLANT_IN_RUN_MS: ${RACE} has an arm with its own mount, which the plant does not reach`);
  const planted = Object.keys(VERA).filter((arm) => arm.endsWith(' P'));
  const missing = planted.filter((arm) => !PAGES[arm].includes(`performance.now() + ${PLANT_IN_RUN_MS}; while (performance.now() < e);`));
  if (planted.length === 0 || missing.length) throw new Error(`VERA_RACE_PLANT_IN_RUN_MS: the busy-wait is not on ${missing.length ? missing.join(', ') : 'any P page'}`);
  const unplanted = Object.keys(VERA).filter((arm) => !arm.endsWith(' P') && PAGES[arm]?.includes('while (performance.now() < e);'));
  if (unplanted.length) throw new Error(`VERA_RACE_PLANT_IN_RUN_MS: the busy-wait reached ${unplanted.join(', ')}, which are not P`);
  console.log(`PLANT IN RUN: +${PLANT_IN_RUN_MS} ms busy-wait on ${planted.length} P page(s), the candidate's bytes: ${planted.join(', ')}`);
}
/**
 * cand2 is the candidate's byte copy or it measures nothing: each plain copy's page is the candidate's with its route
 * renamed, and each bundled copy's file is the candidate's, else the run stops before a sample. `/aa2` is `/aa`'s the same way.
 */
if (CANDIDATE !== undefined) {
  for (const copy of Object.keys(VERA).filter((arm) => arm.endsWith(' /aa2'))) {
    const page = PAGES[copy.slice(0, -1)];
    if ((!page.includes('/aa/') && !VERA[copy].spec.noMap) || PAGES[copy] !== page.replaceAll('/aa/', '/aa2/')) throw new Error(`${copy}: not a byte copy of ${copy.slice(0, -1)}; the reference's own spread could not be read`);
  }
  for (const copy of Object.keys(VERA).filter((arm) => arm.endsWith(' cand2'))) {
    const cand = copy.slice(0, -1);
    const same = VERA[copy].bundled
      ? readFileSync(join(OUT, `${fileOf(copy)}.js`), 'utf8') === readFileSync(join(OUT, `${fileOf(cand)}.js`), 'utf8')
      : PAGES[copy] === PAGES[cand].replaceAll('/cand/', '/cand2/');
    if (!same) throw new Error(`${copy}: not a byte copy of ${cand}; the cand2 - cand reading would not be the candidate's own spread`);
  }
}
const COMPETITORS = Object.keys(RIVALS);

/**
 * Every text served says it is UTF-8: a page with no charset is read as windows-1252, so a look captured as text and
 * written into the floor's page drew a check mark (U+2713) as three other characters, and a stylesheet with none takes
 * its page's.
 */
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const send = (path) => {
    /** Read before the header is written: a missing file then answers 404, where a 200 already sent threw. */
    let body;
    try {
      body = readFileSync(path);
    } catch {
      return res.writeHead(404).end();
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', ...ISOLATION }).end(body);
  };
  if (url.startsWith('/page/')) return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...ISOLATION }).end(PAGES[url.slice(6)]);
  if (url.startsWith('/out/')) return send(join(OUT, url.slice(5)));
  if (url.startsWith('/sl/')) return send(join(BENCH, 'node_modules/@shoelace-style/shoelace/dist/themes', url.slice(4)));
  if (url.startsWith('/packages/')) return send(join(VERA_ROOT, url));
  if (CANDIDATE !== undefined && url.startsWith('/aa/packages/')) return send(join(VERA_ROOT, url.slice(3)));
  if (CANDIDATE !== undefined && url.startsWith('/aa2/packages/')) return send(join(VERA_ROOT, url.slice(4)));
  if (CANDIDATE !== undefined && url.startsWith('/cand/packages/')) return send(join(CANDIDATE, url.slice(5)));
  if (CANDIDATE !== undefined && url.startsWith('/cand2/packages/')) return send(join(CANDIDATE, url.slice(6)));
  if (HAS_PLANT && url.startsWith('/plant/packages/')) return send(join(PLANTED ?? CANDIDATE, url.slice(6)));
  res.writeHead(404).end();
});
/** Given a host, `listen` binds a turn later (it looks the host up first), so the port is read once it is listening. */
await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
const origin = `http://127.0.0.1:${server.address().port}`;

/**
 * **The looked floor** (Brian, 2026-12-06: bar (a) compares against a floor and an empty element drawn with the
 * component's own look; competitor rows unchanged). Captured from the BASE's bytes, on the engine under test, so it
 * cannot drift from the component's sheet: one page of the race's first Vera arm mounts its markup once, then the sheets
 * that mount adopted (each rule's `cssText`, as this engine serialized it) and the instance's HTML (property-only state
 * written as attributes, generated ids suffixed with `§` so N copies stay unique) become the floor (the host left
 * undefined, no script but the one sheet adoption before the clock) and the empty element (the host renamed). The old
 * floor and empty element still run, as `(bare)`, so a row prints both readings. A race whose first arm times its own
 * mount, or whose floor is its own page, or whose mount adopts nothing in the document, keeps its floor, and says why.
 */
const BARE_FLOOR = 'html floor (bare)';
const BARE_EMPTY = `${EMPTY_ARM} (bare)`;
let looked = null;
/** The adopted sheets' text on a page with no component (set by the capture). */
let blankTexts = [];
/** The look's failed controls, joined to the race's own once that list exists. */
const lookFailed = [];
/** What the look's controls saw that is not a failure (a re-serialization that draws the same). */
const lookNotes = [];
/** The candidate's look control: where the candidate draws differently from the base, which voids the CAND lines alone. */
const candLookFailed = [];
const LOOK_BLANK = 'look blank (capture only)';
const lookArm = Object.keys(race.vera).find((arm) => !arm.includes('A/A') && !arm.startsWith('shell'));
const lookWhyNot =
  process.env.VERA_RACE_BARE === '1' ? 'VERA_RACE_BARE=1'
  : !race.empty ? 'the race has no empty element'
  : race.look === false ? 'the race declares no document look'
  : race.floorPage ? 'its floor is its own page'
  : lookArm === undefined || race.vera[lookArm].mountOwn ? 'its Vera arm times its own mount'
  : null;
/** The ids and id references a captured instance carries, which get the instance's index. */
const ID_REFS = ['id', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant', 'aria-details', 'aria-errormessage', 'list', 'form', 'popovertarget', 'commandfor'];
/** In a page: the look's selectors (no pseudo-element, no nesting), each with how many elements it matches in `box`, and the animated parts. */
const lookProbe = (box) => {
  /** Every animation held still, so a turning part reads the same computed transform on every page. */
  for (const animation of document.getAnimations()) animation.pause();
  const selectors = [];
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText !== undefined) {
        if (!rule.selectorText.includes('::') && !rule.selectorText.includes('&')) selectors.push(rule.selectorText);
      } else if (rule.cssRules) walk(rule.cssRules);
    }
  };
  for (const sheet of window.raceLook ?? []) walk(sheet.cssRules);
  const counts = selectors.map((s) => `${box.querySelectorAll(s).length} ${s}`);
  const animated = [...box.querySelectorAll('*')].map((el) => getComputedStyle(el).animationName).filter((name) => name !== 'none').sort();
  const text = (window.raceLook ?? []).map((sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('\n'));
  /**
   * Each element of the instance and its ::before and ::after, in tree order, with every computed property: what the
   * engine draws. Read with every animation at its start and again at half its duration, so a keyframe after the first
   * counts too.
   */
  const read = (phase) =>
    [...box.querySelectorAll('*')].flatMap((el) =>
      [null, '::before', '::after'].map((pseudo) => {
        const style = getComputedStyle(el, pseudo);
        return [...style].map((name) => `${phase}${pseudo ?? ''} ${name}: ${style.getPropertyValue(name)}`);
      }),
    );
  const at = (fraction) => {
    for (const animation of document.getAnimations()) {
      const duration = Number(animation.effect?.getTiming().duration) || 0;
      animation.currentTime = duration * fraction;
    }
  };
  at(0);
  const start = read('start');
  at(0.5);
  const styles = [...start, ...read('half')];
  return { counts, animated, text, styles };
};
/** A probe line's property: lines read `<phase><pseudo> <property>: <value>`. */
const propertyOf = (line) => {
  const at = line.indexOf(' ') + 1;
  return line.slice(at, line.indexOf(': ', at));
};
/**
 * What `arm`'s probe shows drawn apart from the Vera arm's: computed style, rule matches, animated parts (none: []).
 * `allows`: properties left out of the computed-style comparison (a candidate's declared, expected change).
 */
const drawnApart = (arm, got, vera, allows = [], selectors = 'text') => {
  const out = [];
  /**
   * Sorted: Chromium lists an element's custom properties in the order they were set, so the same value written by a
   * script's `setProperty` (the Vera arm) and parsed from a `style` attribute (the looked floor) can read in another order.
   */
  const kept = (lines) => (allows.length === 0 ? lines : lines.filter((line) => !allows.includes(propertyOf(line)))).toSorted();
  /**
   * Each anchor name the instance carries, as `--anchor-<k>` in the order its elements name them: a name the component
   * generates per instance is not the floor's (the floor's copies each get their own), and where the anchors are, and
   * which parts read them, is what draws alike.
   */
  const named = (styles) => {
    const names = new Map();
    for (const lines of styles)
      for (const line of lines)
        if (propertyOf(line) === 'anchor-name')
          for (const one of line.slice(line.indexOf(': ') + 2).split(',').map((name) => name.trim()))
            if (one.startsWith('--') && !names.has(one)) names.set(one, `--anchor-${names.size}`);
    return names.size === 0 ? styles : styles.map((lines) => lines.map((line) => line.replace(/--[\w-]+/g, (one) => names.get(one) ?? one)));
  };
  /** The same computed style on every element of the instance as the Vera arm's. */
  const drawn = () => {
    if (got.styles.length !== vera.styles.length) return `${got.styles.length} elements, ${lookArm} ${vera.styles.length}`;
    const [wants, haves] = [named(vera.styles), named(got.styles)];
    for (let e = 0; e < vera.styles.length; e++) {
      const [want, have] = [kept(wants[e]), kept(haves[e])];
      for (let k = 0; k < Math.max(want.length, have.length); k++)
        if (have[k] !== want[k]) return `element ${e + 1}: ${want[k] ?? '(none)'} on ${lookArm}, ${have[k] ?? '(none)'} here`;
    }
    return null;
  };
  const differs = drawn();
  if (differs !== null) out.push(`LOOK: ${arm} draws differently from ${lookArm}: ${differs}`);
  /** A rule's match count, without its selector: `counts` lines read `<count> <selector>`. */
  const count = (line) => line.slice(0, line.indexOf(' '));
  if (selectors === 'counts') {
    /** Each position whose count moved, with both selectors, and each rule only one side has. */
    const moved = Array.from({ length: Math.max(got.counts.length, vera.counts.length) }, (_, i) => i).filter((i) => got.counts[i] === undefined || vera.counts[i] === undefined || count(got.counts[i]) !== count(vera.counts[i]));
    if (moved.length) out.push(`LOOK: ${arm}'s rule match counts differ from ${lookArm}'s by position (${got.counts.length} rules read, against ${vera.counts.length}): ${moved.slice(0, 3).map((i) => `${i + 1}: ${vera.counts[i] ?? '(none)'}, here ${got.counts[i] ?? '(none)'}`).join('; ')}`);
  } else if (got.counts.join('\n') !== vera.counts.join('\n')) out.push(`LOOK: ${arm}'s rule matches differ from ${lookArm}'s (${got.counts.length} rules read, against ${vera.counts.length}): ${vera.counts.filter((c, i) => c !== got.counts[i]).slice(0, 3).map((c) => `${c}, here ${got.counts[vera.counts.indexOf(c)] ?? 'unread'}`).join('; ')}`);
  if (got.animated.join(',') !== vera.animated.join(',')) out.push(`LOOK: ${arm} animates [${got.animated.join(',')}], ${lookArm} [${vera.animated.join(',')}]`);
  return out;
};
/** Awake with the display required and refused when the session is locked, from the LOOK capture on: the capture and
 *  the plant calibration wait on frames too, so they are held awake like the samples; a no-op under a batch that already
 *  holds it. */
heavyBatch(`race ${RACE} ${ENGINE}`, { pause: false })(`race ${RACE} ${ENGINE}`);
const engine = { chromium, firefox, webkit }[ENGINE];
/** Every launch goes through the guard, and each closes its browser before the next: a hung one is killed and retried once (`bench/launch.mjs`). */
const launches = launchGuard();
if (lookWhyNot === null) {
  const capture = await launches.launch(engine, LAUNCH, `${RACE}:${ENGINE} look`);
  try {
    const open = (arm) => lookPage(capture, origin, arm);
    /** The sheets a page holds with no component: whatever else the arm's page adopted (at import, by a warm-up mount, or by this mount) is the component's look. */
    PAGES[LOOK_BLANK] = veraPage({ load: [], markup: '' });
    const blankPage = await open(LOOK_BLANK);
    blankTexts = await blankPage.evaluate(() => document.adoptedStyleSheets.map((sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('\n')));
    await blankPage.close();
    delete PAGES[LOOK_BLANK];
    const page = await open(lookArm);
    const got = await lookWithin(page.evaluate(async ([markup, refs, blank]) => {
      const text = (sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
      const box = document.createElement('div');
      box.innerHTML = markup;
      document.body.append(box);
      window.raceFlush();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const added = document.adoptedStyleSheets.filter((sheet) => !blank.includes(text(sheet)));
      for (const el of box.querySelectorAll('input, textarea')) {
        if (el.checked !== el.defaultChecked) el.toggleAttribute('checked', el.checked);
        if ('value' in el && el.type !== 'checkbox' && el.type !== 'radio' && el.value !== el.defaultValue) el.setAttribute('value', el.value);
      }
      const generated = new Set([...box.querySelectorAll('[id]')].map((el) => el.id).filter((id) => !id.includes('§')));
      for (const el of box.querySelectorAll('*'))
        for (const name of refs) {
          const value = el.getAttribute(name);
          if (value !== null) el.setAttribute(name, value.split(/\s+/).map((id) => (generated.has(id) ? `${id}§` : id)).join(' '));
        }
      /**
       * An anchor name the instance wrote inline (`anchor-name`, read back by the part it places) is made each copy's own
       * too, everywhere it appears in a `style` attribute: N copies of one name are N anchors of one name. On Chromium the
       * menu's looked empty element, 300 triggers sharing one name, laid out in 39 ms where the menu's own page, each
       * trigger its own name, laid out in 18, and the bar read the menu as faster than the empty element.
       */
      const anchors = new Set([...box.querySelectorAll('[style]')].flatMap((el) => el.style.getPropertyValue('anchor-name').split(',').map((one) => one.trim())).filter((one) => one.startsWith('--') && !one.includes('§')));
      if (anchors.size > 0) for (const el of box.querySelectorAll('[style]')) el.setAttribute('style', el.getAttribute('style').replace(/--[\w-]+/g, (one) => (anchors.has(one) ? `${one}§` : one)));
      return { sheets: added.map(text), html: box.innerHTML, host: box.firstElementChild?.localName ?? null };
    }, [race.vera[lookArm].markup, ID_REFS, blankTexts]), lookArm);
    await page.close();
    if (got.sheets.length === 0) lookFailed.push(`LOOK: ${lookArm} adopted no sheet in the document, so the floor could not be looked (a race with no document look says look: false)`);
    else if (got.host === null || !got.host.includes('-')) lookFailed.push(`LOOK: the captured instance's root <${got.host}> is not a custom element, so the floor could not be looked`);
    else looked = got;
  } finally {
    await capture.close();
  }
} else console.log(`LOOK: not looked (${lookWhyNot}); the floor is unchanged`);
if (looked !== null) {
  const adopt = `window.raceLook = ${JSON.stringify(looked.sheets)}.map((text) => { const sheet = new CSSStyleSheet(); sheet.replaceSync(text); return sheet; });
${process.env.VERA_RACE_LOOK_PLANT === '1' ? '/** PLANT: the floor and the empty element adopt nothing. */' : 'document.adoptedStyleSheets = [...document.adoptedStyleSheets, ...window.raceLook];'}`;
  const host = looked.host;
  const renamed = looked.html.replace(new RegExp(`^<${host}\\b`), '<x-vera-empty').replace(new RegExp(`</${host}>$`), '</x-vera-empty>');
  if (renamed === looked.html || !renamed.startsWith('<x-vera-empty') || !renamed.endsWith('</x-vera-empty>'))
    throw new Error(`LOOK: the captured instance is not one <${host}> element, so its host cannot be renamed`);
  PAGES[BARE_FLOOR] = PAGES['html floor'];
  PAGES['html floor'] = `<!DOCTYPE html><body><script type="module">
${adopt}
window.mount = (n) => { let s = ''; for (let i = 0; i < n; i++) s += ${JSON.stringify(looked.html)}.replaceAll('§', i); const box = document.createElement('div'); box.innerHTML = s; document.body.append(box); };
window.ready = true;
</script>`;
  VERA[BARE_EMPTY] = VERA[EMPTY_ARM];
  PAGES[BARE_EMPTY] = PAGES[EMPTY_ARM];
  VERA[EMPTY_ARM] = { spec: { ...VERA[EMPTY_ARM].spec, define: `${VERA[EMPTY_ARM].spec.define ?? ''}\n${adopt}`, markup: renamed }, root: '' };
  PAGES[EMPTY_ARM] = veraPage(VERA[EMPTY_ARM].spec);
  /** The controls: on one mounted instance of each, the same look text, the same rule matches, the same animated parts. */
  const check = await launches.launch(engine, LAUNCH, `${RACE}:${ENGINE} look check`);
  try {
    const read = async (arm, plant = false) => {
      const page = await lookPage(check, origin, arm);
      const probe = await lookWithin(page.evaluate(async ([probeSource, blank, plant]) => {
        if (window.raceLook === undefined) {
          /** The Vera arm adopts through its own module; read back what it holds, in the captured order. */
          await window.mount(1);
          const text = (sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
          window.raceLook = document.adoptedStyleSheets.filter((sheet) => !blank.includes(text(sheet)));
        } else {
          await window.mount(1);
          /** A planted floor holds the sheets without adopting them: read what the document actually adopted. */
          window.raceLook = window.raceLook.filter((sheet) => document.adoptedStyleSheets.includes(sheet));
        }
        /**
         * The instance's box, taken now, before any frame: a component may append to the body later (announce's live
         * region, some time after a spinner connects), and a slow first page's two frames can outlast that, so the body's
         * last child would be the region, not the instance (Mac WebKit read the base spinner as the region's message).
         */
        const box = document.body.lastElementChild;
        if (plant) box.firstElementChild.style.outline = '1px solid red';
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return (0, eval)(`(${probeSource})`)(box);
      }, [lookProbe.toString(), blankTexts, plant]), arm);
      await page.close();
      return probe;
    };
    const vera = await read(lookArm);
    const floor = await read('html floor');
    const empty = await read(EMPTY_ARM);
    const want = looked.sheets.join('\n\n');
    for (const [arm, got] of [['html floor', floor], [EMPTY_ARM, empty], [lookArm, vera]]) {
      if (got.text.join('\n\n') !== want) {
        /** The first line that differs, captured against adopted, so an engine's re-serialization shows what it changed. */
        const a = want.split('\n');
        const b = got.text.join('\n\n').split('\n');
        const at = a.findIndex((line, i) => line !== b[i]);
        /** Around the first differing character of that line, so a long rule shows what changed, not its shared start. */
        const near = (x, y) => {
          let c = 0;
          while (c < x.length && x[c] === y[c]) c++;
          return [x.slice(Math.max(0, c - 60), c + 100), (y ?? '').slice(Math.max(0, c - 60), c + 100), c];
        };
        const [was, now, col] = at === -1 ? ['', '', 0] : near(a[at], b[at] ?? '(none)');
        const first = at === -1 ? `captured ${a.length} lines, adopted ${b.length}` : `line ${at + 1} column ${col + 1}: captured …${JSON.stringify(was)}, adopted …${JSON.stringify(now)}`;
        lookNotes.push(`LOOK note: ${arm}'s sheet text, re-parsed by ${ENGINE}, differs from the captured; ${first}`);
      }
      lookFailed.push(...drawnApart(arm, got, vera));
    }
    /**
     * The candidate draws what the base draws, read the same way: a cut that drops part of the look (a sheet, a mark a
     * rule keys on) would otherwise read as the component's own cost saved, since the floor and the empty element pay
     * for the look on both sides. VERA_RACE_CAND_LOOK_PLANT=1 outlines the candidate's instance, which this must void.
     */
    if (VERA[`${lookArm} cand`] !== undefined) {
      const cand = await read(`${lookArm} cand`, process.env.VERA_RACE_CAND_LOOK_PLANT === '1');
      const allows = race.candLookAllows ?? [];
      const selectors = race.candLookSelectors ?? 'text';
      /** A `counts` line's selector: the line reads `<count> <selector>`. */
      const selectorOf = (line) => line.slice(line.indexOf(' ') + 1);
      const dropped = race.candLookDropped ?? [];
      for (const name of dropped) {
        const held = vera.counts.filter((line) => selectorOf(line) === name);
        if (held.length !== 1) throw new Error(`candLookDropped: ${lookArm}'s look holds ${held.length} rules named ${name}, not one`);
        if (!held[0].startsWith('0 ')) candLookFailed.push(`LOOK: the dropped rule matches on ${lookArm}: ${held[0]}`);
        if (cand.counts.some((line) => selectorOf(line) === name)) candLookFailed.push(`LOOK: the dropped rule is still in ${lookArm} cand: ${name}`);
      }
      if (dropped.length) console.log(`LOOK cand drops (declared by the race): ${dropped.join('; ')}`);
      /** The base as the candidate is compared against: without the rules the cut removes. */
      const kept = dropped.length === 0 ? vera : { ...vera, counts: vera.counts.filter((line) => !dropped.includes(selectorOf(line))) };
      candLookFailed.push(...drawnApart(`${lookArm} cand`, cand, kept, allows, selectors));
      if (selectors === 'counts') {
        const rewritten = kept.counts.flatMap((line, i) => (cand.counts[i] === line ? [] : [`  ${i + 1}: ${line}\n     here ${cand.counts[i] ?? '(none)'}`]));
        for (let i = kept.counts.length; i < cand.counts.length; i++) rewritten.push(`  extra ${i + 1}: ${cand.counts[i]}`);
        console.log(`LOOK cand selectors (declared by the race): counts by position, ${rewritten.length ? `${rewritten.length} rewritten:\n${rewritten.join('\n')}` : 'none rewritten'}`);
      }
      /** Each allowed property, and whether the candidate's differs from the base's on any element: an unchanged one is a stale entry. */
      const lines = (probe, name) => probe.styles.map((el) => el.filter((line) => propertyOf(line) === name).join('\n')).join('\n\n');
      if (allows.length) console.log(`LOOK cand allows (declared by the race): ${allows.map((name) => `${name} ${lines(cand, name) === lines(vera, name) ? 'allowed, unchanged' : 'allowed, differs'}`).join('; ')}`);
      console.log(`LOOK cand: ${candLookFailed.length ? `${candLookFailed.length} difference(s), the CAND lines are void` : `${lookArm} cand draws as ${lookArm} (${vera.styles.length} parts, ${vera.counts.length} rules)`}${process.env.VERA_RACE_CAND_LOOK_PLANT === '1' ? '; PLANTED: the candidate is outlined' : ''}`);
    }
    const matched = vera.counts.filter((c) => !c.startsWith('0 ')).length;
    if (matched === 0) lookFailed.push(`LOOK: no rule of the look matches ${lookArm}'s own instance, so the control proves nothing`);
    for (const note of lookNotes) console.log(note);
    console.log(`LOOK: looked from ${lookArm} on ${ENGINE}: ${looked.sheets.length} sheet(s) beyond the ${blankTexts.length} a page with no component adopts, ${vera.counts.length} rules with selectors, ${matched} matching; animated [${vera.animated.join(',')}]; bare floor and empty element raced beside`);
  } finally {
    await check.close();
  }
}

/**
 * **Whether each candidate arm draws as its base** (bench/drawing.mjs), for every race and every such arm: the check above needs a
 * floor that can carry the look, which most races lack, and reads the first arm alone. Its own browser and its own pages, before any sample.
 */
if (CANDIDATE !== undefined && process.env.VERA_RACE_DRY !== '1') {
  const from = performance.now();
  const allows = race.drawsAllows ?? [];
  const used = new Set();
  const plant = process.env.VERA_RACE_DRAWS_PLANT ?? null;
  const drawing = await launches.launch(engine, LAUNCH, `${RACE}:${ENGINE} drawing`);
  try {
    const read = async (arm, planted = null) => {
      const page = await lookPage(drawing, origin, arm);
      /** One control is enough where the page mounts copies; a page with its own mount has built what it works on. */
      await lookWithin(page.evaluate(async (n) => void (await window.mount(n)), VERA[arm].spec.mountOwn ? N : 1), arm);
      const got = await lookWithin(page.evaluate(readDrawing, { each: EACH, plant: planted }), arm);
      await page.close();
      return got;
    };
    for (const cand of Object.keys(VERA).filter((arm) => arm.endsWith(' cand'))) {
      const arm = cand.slice(0, -' cand'.length);
      const [base, copy, own] = [await read(arm), await read(`${arm} A/A`), await read(cand, plant)];
      if (base.elements.length === 0) lookFailed.push(`DRAWS: ${arm} drew no element, so the check proves nothing`);
      const split = apart(base, copy).found;
      if (split.length) lookFailed.push(`DRAWS: ${arm} differs from its own copy in ${split.length}: ${split.slice(0, 3).map(saidApart).join('; ')}`);
      const { found, used: met } = apart(base, own, allows);
      for (const one of met) used.add(one);
      if (found.length) candLookFailed.push(`DRAWS: ${cand} draws differently from ${arm} in ${found.length}: ${found.slice(0, 5).map(saidApart).join('; ')}`);
      console.log(`DRAWS ${arm}: ${split.length ? 'VOID, its own copy differs' : found.length ? `cand differs in ${found.length}` : 'cand draws as it'} (${base.elements.length} elements, ${base.roots} shadow roots, ${base.elements.filter((one) => one.styles).length} read for style)${plant === null ? '' : `; PLANTED ${plant}`}`);
    }
    for (const one of allows) console.log(`DRAWS allows ${one.element} ${one.property} (${one.why}): ${used.has(one) ? 'met' : 'NOT MET, a stale entry'}`);
  } finally {
    await drawing.close();
  }
  console.log(`DRAWS took ${((performance.now() - from) / 1000).toFixed(1)} s`);
  if (process.env.VERA_RACE_DRAWS_ONLY === '1') {
    for (const line of [...lookFailed, ...candLookFailed]) console.log(line);
    process.exit(exitCodeOf({ controls: lookFailed, looks: candLookFailed, plants: [] }));
  }
}

/**
 * Bar (a), Brian 2026-12-05: the Vera arm minus the EMPTY VERA ELEMENT (the component's declared attributes, a setup that
 * does nothing) <= 10% of that empty element's own time (Brian, 2026-12-07: "then we get the benefits of if vera gets a
 * bit faster, but don't keep losing to something that's impossible"), so the allowance moves with Vera's own floor, not
 * plain HTML's; a race without one reads against its plain shell, and says so. A package with no element (popover,
 * tooltip) reads against its floor, the platform's own opening (Brian, 2026-12-08), which carries no Vera runtime.
 */
const BASE = race.empty ? EMPTY_ARM : race.shell ? SHELL : race.barBase === 'floor' ? 'html floor' : null;
const BASE_NAME = BASE === EMPTY_ARM ? ['empty Vera element', 'empty element'] : BASE === SHELL ? ['shell', 'shell'] : ['floor', 'floor'];
/**
 * Bar (a)'s own checks, as every raced cell has them: the base's page twice more. `<base> (A/A)` is a byte copy, so the
 * base's own noise is on record beside the Vera arm's A/A. `<base> (bar plant)` is the base whose mount, after its work
 * and a forced layout, spins for a fifth of the time that took (an open race's timed sum gets the same fifth added):
 * twice the 10% allowance, sized by the page itself, so no reading is needed before the run. Its bar line must read
 * FAILS; if it passes, the bar cannot see twice its allowance and every BAR(a) line of the run is VOID. The plant wraps
 * the page's own `mount` through a setter that runs before the page's module, so any page gets it unchanged.
 */
const BASE_AA = BASE === null ? null : `${BASE} (A/A)`;
const BAR_PLANT = BASE === null ? null : `${BASE} (bar plant)`;
const BAR_PLANT_SCRIPT = '<script>{ let inner; const planted = async (n) => { const t = performance.now(); const own = await inner(n); void document.body.offsetHeight; const spent = typeof own === "number" ? own : performance.now() - t; const end = performance.now() + spent / 5; while (performance.now() < end); return typeof own === "number" ? own + spent / 5 : own; }; Object.defineProperty(window, "mount", { configurable: true, get: () => (inner === undefined ? undefined : planted), set: (f) => { inner = f; } }); }</script>';
if (BASE !== null) {
  if (!PAGES[BASE]?.startsWith('<!DOCTYPE html>')) throw new Error(`[vera] bar (a)'s base page (${BASE}) does not start with a doctype, so the plant cannot be put before its script`);
  PAGES[BASE_AA] = PAGES[BASE];
  PAGES[BAR_PLANT] = PAGES[BASE].replace('<!DOCTYPE html>', `<!DOCTYPE html>${BAR_PLANT_SCRIPT}`);
}

/**
 * The page order (`../order.mjs`): the samples run in ROUNDS of one page per arm, each round a row of a Williams design,
 * so over a block every arm opens in every position and after every other arm equally often WITHIN a round. The pair
 * across a round boundary (one round's last page, the next round's first) is not balanced: 1 transition in n, stated, not counted. One whole-run shuffle with
 * a constant seed (0x5eed until 2026-12-08) held each arm in the same positions on every run and engine: for 12 arms
 * the arms' mean positions spanned 59 to 112 of 180, and a drift within a run could read as an arm difference. The seed
 * is fresh per run and printed (BENCH_SEED replays it); samples per arm must be a whole number of blocks.
 */
/** Bar (a)'s arms and the race's own Vera A/A: left out of a `verdict` or `direct` run (see ARMS_MODE). */
const BAR_A_ARMS = new Set(['html floor', BARE_FLOOR, EMPTY_ARM, BARE_EMPTY, SHELL, BASE_AA, BAR_PLANT, ...Object.keys(race.vera).filter((arm) => arm.includes('A/A'))]);
/** The guard's plant (VERA_RACE_ARMS_PLANT=<arm>): that arm is left out too, and a verdict that reads it must refuse the run. */
if (process.env.VERA_RACE_ARMS_PLANT) BAR_A_ARMS.add(process.env.VERA_RACE_ARMS_PLANT);
const ARMS = Object.keys(PAGES).filter((arm) => ARMS_MODE === 'all' || !BAR_A_ARMS.has(arm));
/** Every arm a CAND or PLANT line reads must be raced: the base, its A/A copy, its /aa route and that one's copy, the candidate, its copy and its P. */
if (CANDIDATE !== undefined) {
  const read = Object.keys(VERA).filter((arm) => arm.endsWith(' cand')).flatMap((cand) => {
    const base = cand.slice(0, -' cand'.length);
    return [base, `${base} A/A`, cand, `${cand}2`, ...(VERA[base].bundled ? [] : [`${base} /aa`, `${base} /aa2`]), ...(HAS_PLANT && !VERA[base].bundled ? [`${base} P`] : [])];
  });
  const missing = read.filter((arm) => !ARMS.includes(arm));
  if (missing.length) throw new Error(`VERA_RACE_ARMS=${ARMS_MODE}: a verdict reads ${missing.join(', ')}, which the rotation leaves out`);
}
console.log(`ARMS ${ARMS_MODE} (${process.env.VERA_RACE_ARMS === undefined ? 'default' : 'VERA_RACE_ARMS'}): ${ARMS.length} arm(s) raced${ARMS_MODE === 'all' ? '' : `, ${Object.keys(PAGES).length - ARMS.length} not (${Object.keys(PAGES).filter((arm) => !ARMS.includes(arm)).join(', ')}); rivals: none; BAR(a): not run (candidate race)${ARMS_MODE === 'direct' ? '; no bundled arm' : ''}`}`);
/** Auto's samples: whole balanced blocks, at least 15. With the plant in the run, at least what the same race gets
 *  without its P arms: adding P can shrink the block (7 arms make a block of 14 and 28 samples, 8 arms a block of 8 and
 *  16), and at 16 samples on select, Chromium, an 8.9 ms plant did not arrive where at 32 it read 8.60 [7.57, 9.80]. And
 *  at least what the same race took without its cand2 and /aa2 arms (9 arms make a block of 18, where 7 gave 28): the copies
 *  cost pages, never samples an arm. */
const autoSamples = (arms) => blockSize(arms) * Math.ceil(15 / blockSize(arms));
const autoOver = (arms, floor) => blockSize(arms) * Math.ceil(floor / blockSize(arms));
const uncopied = ARMS.filter((arm) => !arm.endsWith(' cand2') && !arm.endsWith(' /aa2'));
const floorOf = (arms) => (PLANT_IN_RUN_MS > 0 ? autoSamples(arms.filter((arm) => !arm.endsWith(' P')).length) : 15);
const autoFloor = Math.max(floorOf(ARMS), autoOver(uncopied.length, floorOf(uncopied)));
const SAMPLES = SAMPLES_ASKED === undefined ? autoOver(ARMS.length, autoFloor) : Number(SAMPLES_ASKED);
assertWholeBlocks(ARMS.length, SAMPLES);
const ORDER_SEED = runSeed();
const arranged = createOrder(ARMS, ORDER_SEED);
const order = Array.from({ length: SAMPLES }, (_, r) => arranged.order(r)).flat();
const balance = arranged.control();
console.log(balance.line);
if (!balance.equal) throw new Error('[vera] the page order is not balanced: the run is VOID');
/** The machine's load, on Windows: the top 5 processes by CPU over one second, the disk queue, free memory, and whether
 *  an antivirus (Defender, Avast), an updater (Windows Update, Google's or Dropbox's updater.exe) or the search indexer
 *  is working, logged before the first sample and at the start of every round, so a run whose same-byte arms split
 *  names what else ran (background load is logged, not waited out). Elsewhere it prints nothing.
 *
 *  A sampler process reads it every few seconds for the whole run, and a round prints its latest line: a read made
 *  between pages left a gap of a second or two before each round's first page, which then ran 14 to 20% faster than
 *  its arm's median (select, Chromium, 32 pages per arm; 1.4% without the read), widening every arm's spread. The
 *  sampler runs at Idle priority, so a page never waits on it. */
const LOAD_PS = String.raw`$s = (Get-Counter '\Process(*)\% Processor Time','\PhysicalDisk(_Total)\Current Disk Queue Length','\Memory\Available MBytes' -ErrorAction SilentlyContinue).CounterSamples
$p = $s | Where-Object { $_.Path -like '*\process(*' -and $_.InstanceName -notin '_total','idle' } | Sort-Object CookedValue -Descending
$n = [int]$env:NUMBER_OF_PROCESSORS
$top = ($p | Select-Object -First 5 | ForEach-Object { '{0} {1:N0}%' -f $_.InstanceName, ($_.CookedValue / $n) }) -join ', '
$q = ($s | Where-Object { $_.Path -like '*disk queue*' }).CookedValue
$m = ($s | Where-Object { $_.Path -like '*available mbytes*' }).CookedValue
$bg = ($p | Where-Object { $_.InstanceName -match '^(msmpeng|mpdefendercoreservice|nissrv|avastsvc|aswidsagent|aswengsrv|aswtoolssvc|updater|googleupdate|tiworker|trustedinstaller|wuauclt|usocoreworker|mousocoreworker|searchindexer|searchprotocolhost|searchfilterhost)' -and $_.CookedValue -gt 1 } | ForEach-Object { $_.InstanceName } | Sort-Object -Unique) -join ','
if (-not $bg) { $bg = 'none' }
'top ' + $top + '; disk queue ' + $q + '; free ' + $m + ' MB; antivirus/updater/indexer: ' + $bg`;
/** The sampler's latest line; null where there is no sampler (not Windows). */
let latestLoad = null;
if (process.platform === 'win32') {
  const sampler = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Id $PID).PriorityClass = 'Idle'\nwhile ($true) {\n${LOAD_PS}\nStart-Sleep -Seconds 2\n}`], { stdio: ['ignore', 'pipe', 'ignore'] });
  let pending = '';
  sampler.stdout.setEncoding('utf8');
  sampler.stdout.on('data', (chunk) => {
    const lines = (pending + chunk).split(/\r?\n/);
    pending = lines.pop();
    for (const line of lines) if (line.trim() !== '') latestLoad = line.trim();
  });
  sampler.unref();
  sampler.stdout.unref();
  process.on('exit', () => sampler.kill());
  const until = Date.now() + 20000;
  while (latestLoad === null && Date.now() < until) await new Promise((wake) => setTimeout(wake, 100));
  latestLoad ??= 'unread (the sampler wrote nothing in 20 s)';
}
const loadAtStart = latestLoad;
if (loadAtStart !== null) console.log(`LOAD before the first sample: ${loadAtStart}`);
/** VERA_RACE_DRY=1 stops here, before any browser: the arms, the sample count and the ORDER line, every guard above run. */
if (process.env.VERA_RACE_DRY === '1') {
  console.log(`DRY: ${ARMS.length} arms x ${SAMPLES} samples: ${ARMS.join(' | ')}`);
  process.exit(0);
}

/** Whether an arm's select must draw a window: the import map of the tree it is served from names select's window module. */
const drawsWindow = (arm) => {
  const map = arm.endsWith(' cand') || arm.endsWith(' cand2') ? candMap : arm.endsWith(' P') ? plantMap : veraMap;
  return '@vera-components/select/window' in JSON.parse(map).imports;
};
if (RACE.startsWith('select-long')) console.log(`WINDOW: ${ARMS.map((arm) => `${arm}: ${drawsWindow(arm) ? 'must draw one' : 'must not'}`).join('; ')}`);
const times = Object.fromEntries(ARMS.map((arm) => [arm, []]));
/** Per P arm, the burn its plant timed in place, each sample (a plant that times itself: `window.__veraPlantMs`). */
const burns = {};
/** Per Vera-page arm, each sample's [innerHTML, append, flush, layout] in ms (printed under VERA_RACE_STEPS=1). */
const stepTimes = {};
/** A long-select sample's own steps (`window.raceSteps`), per arm. */
const ownSteps = {};
/** A planted arm's burn calls in each timed sequence, per arm: what VERA_RACE_PLANT_OPENS must be. */
const plantCalls = {};
/** Per arm, the sheets its first sample's page carried before t0 (printed under VERA_RACE_SHEETS=1). */
const sheetsSeen = {};
/** Per arm, a second timed mount on the same page (VERA_RACE_SECOND=1). */
const secondTimes = {};
const failed = [...lookFailed];
const ticks = [];
/** Firefox gets a fresh browser per page (its process reuse carries state between pages); the others a fresh page. */
let browser = ENGINE === 'firefox' ? null : await launches.launch(engine, LAUNCH, `${RACE}:${ENGINE} start`);
let version = '';
/** The planted arms' count, and the burn a sample it plans in ms (see PLANTED). */
let plantCount = 0;
let plantPlannedMs = 0;
if (PLANTED !== undefined) {
  /** The planted build must differ from the candidate's, or P races the candidate against itself. */
  const mins = (root) => Object.fromEntries(['packages', 'packages/components'].flatMap((dir) => {
    try { return readdirSync(join(root, dir)).flatMap((name) => { try { return readdirSync(join(root, dir, name, 'dist')).filter((f) => f.endsWith('.min.js')).map((f) => [`${dir}/${name}/dist/${f}`, readFileSync(join(root, dir, name, 'dist', f), 'utf8')]); } catch { return []; } }); } catch { return []; }
  }));
  const planted = mins(PLANTED);
  const cand = mins(CANDIDATE);
  const differing = Object.keys(cand).filter((file) => planted[file] !== undefined && planted[file] !== cand[file]);
  if (differing.length === 0) throw new Error(`VERA_RACE_PLANTED: its bundles are the candidate's (${Object.keys(cand).length} compared); a plant must differ`);
  console.log(`PLANTED: ${differing.length} bundle(s) differ from the candidate's: ${differing.join(', ')}`);
  /** Steps a ms on this engine: the plant's own loop, a fixed count, timed over tens of ms; the median of three pages. */
  const STEPS = 20_000_000;
  PAGES.__plantcal = `<!DOCTYPE html><body><script>window.measure = () => { const t = performance.now(); let x = 0; for (let i = 0; i < ${STEPS}; i++) x = (x * 31 + i) | 0; window.sink = x; return performance.now() - t; };</script>`;
  const calBrowser = browser ?? (await launches.launch(engine, LAUNCH, `${RACE}:${ENGINE} calibration`));
  const took = [];
  for (let k = 0; k < 3; k++) {
    const page = await calBrowser.newPage();
    await page.goto(`${origin}/page/__plantcal`);
    took.push(await page.evaluate(() => window.measure()));
    await page.close();
  }
  if (browser === null) await calBrowser.close();
  delete PAGES.__plantcal;
  const perMs = STEPS / [...took].sort((a, b) => a - b)[1];
  plantCount = PLANT_COUNT_GIVEN ?? Math.round((PLANT_TOTAL_MS / PLANT_OPENS) * perMs);
  plantPlannedMs = (plantCount * PLANT_OPENS) / perMs;
  for (const arm of Object.keys(PAGES)) if (arm.endsWith(' P')) PAGES[arm] = PAGES[arm].replace('<!DOCTYPE html>', `<!DOCTYPE html><script>window.__veraPlantN = ${plantCount};</script>`);
  console.log(`PLANT: ${plantCount} steps a call × ${PLANT_OPENS} calls a sample = ${plantPlannedMs.toFixed(2)} ms planned (${Math.round(perMs)} steps a ms on this engine, from ${took.map((x) => x.toFixed(1)).join(', ')} ms)`);
}
let sampleAt = 0;
try {
  for (const arm of order) {
    /** Thermal pressure 0 before every sample, outside its timed window; awaited, since Chromium's and WebKit's browser
     *  and this file's server stay open across samples (scripts/heavy-batch.mjs). */
    await thermalWaitAsync();
    if (loadAtStart !== null && sampleAt % ARMS.length === 0) console.log(`LOAD round ${sampleAt / ARMS.length + 1} of ${SAMPLES}: ${latestLoad}`);
    sampleAt++;
    if (ENGINE === 'firefox') browser = await launches.launch(engine, LAUNCH, `${RACE}:${ENGINE} ${arm}`);
    version = browser.version();
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const said = [];
    page.on('pageerror', (e) => said.push(e.message));
    /** The ready plant: frames stall and the page never says ready, so the ready wait is the bound that must catch it on
     *  every engine and arm (a page that sets ready without waiting a frame passes a frame stall alone). */
    if (process.env.VERA_RACE_FRAME_PLANT === 'ready') {
      await page.addInitScript(() => {
        window.requestAnimationFrame = () => 0;
        Object.defineProperty(window, 'ready', { get: () => false, set: () => {} });
      });
    }
    await page.goto(`${origin}/page/${encodeURIComponent(arm)}`);
    await readyWithin(page, arm, said);
    /** After the ready wait: the plant stops the sample's own first frame, where a hidden or sleeping page stalls. */
    if (process.env.VERA_RACE_FRAME_PLANT === '1') await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    const sampled = page.evaluate(async ([n, selector, ramp, settle, again, visible, frameLimit]) => {
      /** Two frames, then the settle; a page that draws no frame says so after `frameLimit` (FRAME_LIMIT_MS, above). */
      const framed = await new Promise((settled) => {
        const limit = setTimeout(() => settled(false), frameLimit);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          clearTimeout(limit);
          setTimeout(() => settled(true), settle);
        }));
      });
      if (!framed) return { noFrame: true };
      const ramped = performance.now() + ramp;
      while (performance.now() < ramped);
      const rules = (sheet) => { try { return [...sheet.cssRules].map((rule) => rule.cssText).join(' '); } catch { return '(unreadable)'; } };
      const sheets = `adopted ${document.adoptedStyleSheets?.length ?? 0} [${[...(document.adoptedStyleSheets ?? [])].map(rules).join(' | ').slice(0, 400)}] styleSheets ${document.styleSheets.length} [${[...document.styleSheets].map(rules).join(' | ').slice(0, 400)}]`;
      /** A plant that times its own burn adds it here, so the burn this sample's work ran is read below. */
      delete window.__veraPlantMs;
      const t0 = performance.now();
      /** A mount that times its own work (opens summed, closes off the clock) returns the sum, which is then the sample. */
      const own = await window.mount(n);
      void document.body.offsetHeight;
      const t1 = performance.now();
      /** Read before a second mount, which would record its own steps over these. */
      const s = window.steps;
      const burnt = typeof window.__veraPlantMs === 'number' ? window.__veraPlantMs : null;
      let second = null;
      if (again) {
        /** Where the second mount's box goes: a child a component appends later (announce's live region) sits after it. */
        const at = document.body.children.length;
        const t2 = performance.now();
        await window.mount(n);
        void document.body.offsetHeight;
        second = performance.now() - t2;
        /** The second mount's box goes, so the controls below count the first mount alone. */
        document.body.children[at].remove();
      }
      /**
       * Counted in the same task as the clock's stop, with nothing able to run in between: the controls the timed work
       * rendered, through every shadow root, so a library that renders after the clock (a later microtask or frame)
       * fails here rather than reading fast.
       */
      const deep = (root) => {
        let found = visible ? [...root.querySelectorAll(selector)].filter((el) => el.checkVisibility()).length : root.querySelectorAll(selector).length;
        for (const el of root.querySelectorAll('*')) if (el.shadowRoot) found += deep(el.shadowRoot);
        return found;
      };
      const seen = deep(document);
      /** The clock's smallest step, read after the timed window (so it costs the sample nothing). */
      let tick = Infinity;
      for (let i = 0, last = performance.now(); i < 2000; i++) {
        const now = performance.now();
        if (now > last) tick = Math.min(tick, now - last);
        last = now;
      }
      /** The mount's own steps where the page records them (Vera's page): innerHTML, append, flush, then the forced layout. */
      const steps = Array.isArray(s) ? [s[1] - s[0], s[2] - s[1], s[3] - s[2], t1 - s[3]] : null;
      return { ms: typeof own === 'number' ? own : t1 - t0, seen, isolated: globalThis.crossOriginIsolated === true, tick, steps, sheets, second, raceSteps: window.raceSteps ?? null, raceWindowed: window.raceWindowed ?? null, raceCalls: window.raceCalls ?? null, burnt };
    }, [N, race.atStop, RAMP_MS, SETTLE_MS, process.env.VERA_RACE_SECOND === '1', race.visible === true, FRAME_LIMIT_MS]);
    const { noFrame, ms, seen, isolated, tick, steps, sheets, second, raceSteps, raceWindowed, raceCalls, burnt } = await within(sampled, SAMPLE_LIMIT_MS, `VOID: ${arm}: the sample did not return in ${SAMPLE_LIMIT_MS / 1000} s: the page is frozen`);
    if (noFrame) throw new Error(`VOID: ${arm}: the page drew no frame in ${FRAME_LIMIT_MS / 1000} s: display off, session locked or window hidden`);
    if (!isolated) failed.push(`${arm}: the page is not cross-origin isolated`);
    ticks.push(tick);
    if (seen !== AT_STOP) failed.push(`${arm}: ${seen} of ${AT_STOP} ${race.atStop} rendered when the clock stopped`);
    /** `name: null` counts the role with any name or none: a control some arm leaves unnamed (Shoelace's split divider). */
    let roles = race.role === null ? null : page.getByRole(race.role, race.name === null ? {} : { name: race.name, exact: true });
    /**
     * What the engine exposes with the role and Playwright's role query does not map (a checkbox with the platform's
     * `switch`): counted where the page's `where` holds, by the same label, and once (`or`), so a query that does map it
     * later still reads N.
     */
    const also = roles !== null && race.roleAlso !== undefined && (await page.evaluate(race.roleAlso.where)) === true;
    if (also) roles = roles.or(page.locator(race.roleAlso.selector).and(page.getByLabel(race.name, { exact: true })));
    const named = roles === null ? N : await roles.count();
    if (named !== N || said.length) failed.push(`${arm}: ${named} ${race.name === null ? '' : 'named '}"${race.role}" roles${also ? ` or ${race.roleAlso.selector}` : ''}${said.length ? `; ${said[0]}` : ''}`);
    /** A race whose control is a container (a tree) also counts what it holds, so an arm that rendered an empty shell fails. */
    if (race.items) {
      const held = await page.getByRole(race.items.role).count();
      const want = race.items.count ?? race.items.each * N;
      if (held !== want) failed.push(`${arm}: ${held} of ${want} "${race.items.role}" roles`);
    }
    for (const mark of VERA[arm]?.spec.ran ?? []) {
      const set = await page.locator(mark).count();
      if (set !== N) failed.push(`${arm}: ${set} of ${mark}, so its setup did not run on every element`);
    }
    times[arm].push(ms);
    if (burnt !== null) (burns[arm] ??= []).push(burnt);
    if (second !== null) (secondTimes[arm] ??= []).push(second);
    if (steps) (stepTimes[arm] ??= []).push(steps);
    if (raceSteps) (ownSteps[arm] ??= []).push(raceSteps);
    if (arm.endsWith(' P') && typeof raceCalls === 'number') (plantCalls[arm] ??= []).push(raceCalls);
    /**
     * A race against its own base: a select draws a window exactly where the tree it is served from ships one (`drawsWindow`).
     * Either way round is the wrong bytes on the page (a window module that did not load, so the page raced the fallback, or a
     * base that is not the base), so the sample fails its CONTROL rather than read as a speed. Read only where the page says
     * (`window.raceWindowed`, the select cells'): a race against its own base with no select (tree-select) has no window.
     */
    if (race.vsBase === true && raceWindowed !== null) {
      const windowFor = drawsWindow(arm);
      if (raceWindowed !== windowFor) failed.push(`${arm}: its select ${raceWindowed ? 'drew' : 'did not draw'} a window, and the tree it is served from ${windowFor ? 'ships one' : 'ships none'}`);
    }
    if (process.env.VERA_RACE_SHEETS === '1' && !(arm in sheetsSeen)) sheetsSeen[arm] = sheets;
    await page.close();
    if (ENGINE === 'firefox') await browser.close();
  }
} finally {
  /** A run that stops partway leaves Firefox's per-sample browser open too, which would hold the process. */
  if (browser?.isConnected()) await browser.close();
  server.close();
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return (s[s.length >> 1] + s[(s.length - 1) >> 1]) / 2;
};
const m = Object.fromEntries(Object.entries(times).map(([arm, xs]) => [arm, median(xs)]));
console.log(`${RACE} x${N}, ${ENGINE} ${version}, ${SAMPLES} fresh pages per arm, settled then a ${RAMP_MS} ms spin before t0`);
console.log(`cross-origin isolated; the clock's smallest step ${(Math.max(...ticks) * 1000).toFixed(2)} µs (the coarsest page)`);
console.log(`versions: react ${versionOf('react')}, @mui/material ${versionOf('@mui/material')}, @chakra-ui/react ${versionOf('@chakra-ui/react')}, @shoelace-style/shoelace ${versionOf('@shoelace-style/shoelace')}`);
for (const [arm, ms] of Object.entries(m).sort((a, b) => a[1] - b[1]))
  console.log(`  ${arm.padEnd(22)} ${ms.toFixed(2).padStart(8)} ms   (min ${Math.min(...times[arm]).toFixed(2)}, max ${Math.max(...times[arm]).toFixed(2)})`);
for (const [arm, xs] of Object.entries(secondTimes)) console.log(`  second ${arm.padEnd(22)} ${[...xs].sort((a, b) => a - b)[xs.length >> 1].toFixed(2)} ms`);
for (const [arm, text] of Object.entries(sheetsSeen)) console.log(`  sheets ${arm.padEnd(22)} ${text}`);
/** Every sample of every arm, sorted (VERA_RACE_SAMPLES=1), and each Vera page's layout steps: a bimodal arm shows as two clusters. */
if (process.env.VERA_RACE_SAMPLES === '1')
  for (const [arm, xs] of Object.entries(times)) {
    console.log(`  samples ${arm.padEnd(22)} ${[...xs].sort((p, q) => p - q).map((x) => x.toFixed(1)).join(' ')}`);
    if (stepTimes[arm]) console.log(`  layouts ${arm.padEnd(22)} ${stepTimes[arm].map((r) => r[3]).sort((p, q) => p - q).map((x) => x.toFixed(1)).join(' ')}`);
  }
/**
 * Every sample of every arm in the order it was taken (VERA_RACE_ROUNDS=1): the sorted list above loses the order, and a
 * stopping rule can be replayed on a finished run only from the samples as they came, block by block. Four decimals: at
 * two, a step is 1% of a 1 ms cell.
 */
if (process.env.VERA_RACE_ROUNDS === '1' || CANDIDATE !== undefined)
  for (const [arm, xs] of Object.entries(times)) console.log(`  rounds ${arm.padEnd(22)} ${xs.map((x) => x.toFixed(4)).join(' ')}`);
/**
 * Whether any position in the round is favored (Windows, where the load is sampled beside the race): per position in
 * the round, the median of each sample over its arm's median, about 1.00 everywhere when none is. A load read between
 * pages once made each round's first page 14 to 20% faster. The rotation puts every arm first equally often, so a
 * favored position shifts no arm against another, but it widens every arm's spread.
 */
if (loadAtStart !== null && ARMS.every((arm) => times[arm].length === SAMPLES)) {
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };
  const armMedian = Object.fromEntries(ARMS.map((arm) => [arm, median(times[arm])]));
  const seen = Object.fromEntries(ARMS.map((arm) => [arm, 0]));
  const byPosition = ARMS.map(() => []);
  order.forEach((arm, k) => byPosition[k % ARMS.length].push(times[arm][seen[arm]++] / armMedian[arm]));
  console.log(`LOAD position in round, sample over its arm's median: ${byPosition.map((xs, i) => `${i + 1}: ${median(xs).toFixed(3)}`).join('  ')}`);
}
if (process.env.VERA_RACE_STEPS === '1')
  for (const [arm, rows] of Object.entries(stepTimes)) {
    const mid = (k) => [...rows.map((r) => r[k])].sort((a, b) => a - b)[rows.length >> 1];
    console.log(`  steps ${arm.padEnd(22)} innerHTML ${mid(0).toFixed(2)}  append ${mid(1).toFixed(2)}  flush ${mid(2).toFixed(2)}  layout ${mid(3).toFixed(2)}`);
  }
const fastest = Math.min(...COMPETITORS.map((arm) => m[arm]));
if (VERA_ONLY) console.log('BAR (b): not read (VERA_RACE_VERA_ONLY=1, no competitor arms)');
/** A failed control voids the verdict: an arm that rendered nothing in time reads fast (a plant read 35x "BEATS"). */
if (!VERA_ONLY)
  for (const arm of Object.keys(VERA).filter((name) => name in times))
  console.log(
    `BAR ${arm} <= fastest competitor (${fastest.toFixed(2)}): ${failed.length ? 'VOID (a control failed)' : m[arm] <= fastest ? 'BEATS' : 'LOSES'} (${(fastest / m[arm]).toFixed(1)}x)`,
  );
if (race.vsBase === true) {
  console.log('BAR(a): not read (cand vs base only)');
  for (const [arm, counts] of Object.entries(plantCalls))
    console.log(`  plant calls ${arm}: median ${median(counts)} a sample (min ${Math.min(...counts)}, max ${Math.max(...counts)}); VERA_RACE_PLANT_OPENS was ${PLANT_OPENS}`);
  for (const [arm, rows] of Object.entries(ownSteps))
    console.log(`  steps ${arm.padEnd(30)} ${LONG_STEPS.map((name, k) => `${name} ${median(rows.map((r) => r[k])).toFixed(2)}`).join('  ')} (medians; read, not judged)`);
}
if (BASE && ARMS_MODE !== 'all') console.log(`BAR(a): not run (candidate race, VERA_RACE_ARMS=${ARMS_MODE})`);
if (BASE && ARMS_MODE === 'all') {
  const limitOf = 0.1 * m[BASE];
  const planted = m[BAR_PLANT] - m[BASE];
  const seen = planted > limitOf;
  console.log(`BAR(a) PLANT ${BAR_PLANT} - ${BASE_NAME[0]} = ${planted.toFixed(2)} <= 10% of the ${BASE_NAME[1]} (${limitOf.toFixed(2)}): ${seen ? 'FAILS, as it must' : 'PASSES, so the bar cannot see twice its allowance: every BAR(a) line is VOID'}`);
  console.log(`BAR(a) BASE A/A ${BASE_AA} - ${BASE_NAME[0]} = ${(m[BASE_AA] - m[BASE]).toFixed(2)} (the base's own noise)`);
  for (const arm of Object.keys(VERA)) {
    if (arm === EMPTY_ARM || arm === BARE_EMPTY || arm.startsWith('shell')) continue;
    const own = m[arm] - m[BASE];
    const limit = 0.1 * m[BASE];
    console.log(`BAR(a) ${arm} - ${BASE_NAME[0]} = ${own.toFixed(2)} <= 10% of the ${BASE_NAME[1]} (${limit.toFixed(2)}): ${failed.length ? 'VOID (a control failed)' : !seen ? 'VOID (the bar plant passed)' : own <= limit ? 'PASSES' : 'FAILS'}`);
    /** Beside it, the reading on the floor and empty element without the look, as every row read before the looked floor. */
    if (looked !== null) {
      const bare = m[arm] - m[BARE_EMPTY];
      const bareLimit = 0.1 * m[BARE_EMPTY];
      console.log(`  bare: ${arm} - bare empty = ${bare.toFixed(2)} <= 10% of the bare empty element (${bareLimit.toFixed(2)}): ${failed.length || !seen ? 'VOID' : bare <= bareLimit ? 'PASSES' : 'FAILS'}`);
    }
  }
}
/**
 * The candidate's bar (2026-12-06): a plain arm's candidate against the base's own bytes on a prefixed route
 * (`/aa`), the noise being the two unprefixed copies (`A/A` against the base); a bundled arm's against the base itself,
 * since every bundle loads from /out/. The route's own cost is printed, so an offset between routes is on record.
 */
/**
 * Brian's number (CLAUDE.md §2), ruled 2026-12-06: a measured cost up to this many ms may land. 0.5 is the bar's resolution
 * at 15 samples a side (checkbox on Chromium: the interval's low end sat 0.45 to 0.64 ms under the point), so nothing the
 * bar could tell from noise passes unseen; a real cost under it can, and several add up, which only more samples narrow.
 */
const CAP_MS = 0.5;
/** A seeded bootstrap of median(a) − median(b): its point and 95% interval over 2,000 resamples of each. */
const bootstrap = (a, b) => {
  let s = 0x5eed1;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const draw = (xs) => median(Array.from(xs, () => xs[Math.floor(rnd() * xs.length)]));
  const diffs = Array.from({ length: 2000 }, () => draw(a) - draw(b)).sort((p, q) => p - q);
  return { point: median(a) - median(b), lo: diffs[49], hi: diffs[1949] };
};
/** Each arm whose plant did not arrive or did not read as a loss: its CAND line is VOID. */
const plantVoid = new Set();
if (HAS_PLANT)
  for (const arm of Object.keys(VERA)) {
    if (!arm.endsWith(' P')) continue;
    const base = arm.slice(0, -' P'.length);
    const p = bootstrap(times[arm], times[`${base} cand`]);
    const vsAa = bootstrap(times[arm], times[`${base} /aa`]);
    const vsBase = m[arm] - m[base];
    if (PLANT_COUNT_GIVEN === 0) {
      console.log(`PLANT ${base} (ZERO CONTROL): P - cand = ${p.point.toFixed(2)} [95% ${p.lo.toFixed(2)}, ${p.hi.toFixed(2)}]; A/A - base ${(m[`${base} A/A`] - m[base]).toFixed(2)}: P must read as cand`);
      continue;
    }
    /**
     * What the burn cost where it ran: a plant inside code that runs once per call (a template prepare) runs its loop cold,
     * ~2× the calibration's warm steps (Chromium, 2026-12-10), so a plant that times itself is read against its own
     * median burn, and one timed in every sample; else against the calibration's plan.
     */
    const own = burns[arm]?.length === times[arm].length ? median(burns[arm]) : null;
    const planned = own ?? (PLANTED === undefined ? PLANT_IN_RUN_MS : plantPlannedMs);
    const arrived = p.point >= planned / 2 && p.point <= planned * 1.5;
    const loses = p.lo > CAP_MS;
    if (!arrived || !loses) plantVoid.add(base);
    console.log(
      `PLANT ${base}: P - cand = ${p.point.toFixed(2)} [95% ${p.lo.toFixed(2)}, ${p.hi.toFixed(2)}] of ${planned.toFixed(2)} ${own === null ? 'planned' : `burnt in place (median; ${plantPlannedMs.toFixed(2)} planned)`}: ${arrived ? 'arrived' : 'DID NOT ARRIVE (x0.5 to x1.5)'}, ${loses ? 'FAILS, as it must' : 'DOES NOT FAIL'}; P - /aa = ${vsAa.point.toFixed(2)} [95% ${vsAa.lo.toFixed(2)}, ${vsAa.hi.toFixed(2)}]; P - base ${vsBase.toFixed(2)}`,
    );
  }
if (CANDIDATE !== undefined)
  for (const arm of Object.keys(VERA)) {
    if (!arm.endsWith(' cand')) continue;
    const base = arm.slice(0, -' cand'.length);
    const ref = VERA[base].bundled ? base : `${base} /aa`;
    const { point, lo, hi } = bootstrap(times[arm], times[ref]);
    const verdict = failed.length ? 'VOID (a control failed)' : plantVoid.has(base) ? 'VOID (its plant did not read)' : candLookFailed.length ? 'VOID (the candidate draws differently)' : lo > CAP_MS ? 'FAILS' : point <= CAP_MS ? 'PASSES' : 'UNCLEAR (repeat)';
    const aa = m[`${base} A/A`] - m[base];
    const copy = m[`${arm}2`] - m[arm];
    console.log(
      `CAND ${base}: cand - ${VERA[base].bundled ? 'base' : '/aa'} = ${point.toFixed(2)} [95% ${lo.toFixed(2)}, ${hi.toFixed(2)}], cap ${CAP_MS}: ${verdict}; A/A - base ${aa.toFixed(2)}; cand2 - cand ${copy.toFixed(2)}${VERA[base].bundled ? '' : `; /aa2 - /aa ${(m[`${ref}2`] - m[ref]).toFixed(2)}; route (/aa - base) ${(m[ref] - m[base]).toFixed(2)}`}${PLANT_MS > 0 ? (VERA[base].bundled ? '; (no plant: the bundle is built without it)' : `; PLANTED +${PLANT_MS} ms on cand`) : ''}`,
    );
  }
if (candLookFailed.length) console.log(`CAND LOOK FAILED:\n  ${candLookFailed.join('\n  ')}`);
console.log(launches.footer());
console.log(failed.length ? `CONTROL FAILED:\n  ${[...new Set(failed)].join('\n  ')}` : `CONTROL: every sample held ${race.role === null ? `${AT_STOP} of ${race.atStop} at the clock's stop, and no page error` : `${N} "${race.role}" roles`}${race.name === null ? '' : ` named "${race.name}"`}${race.items ? `, and ${race.items.count ?? race.items.each * N} "${race.items.role}" roles` : ''}`);
/** Last, once everything is printed: a run whose lines are VOID does not end as a good one. Unequal slots threw before the first page. */
process.exitCode = exitCodeOf({ controls: failed, looks: candLookFailed, plants: [...plantVoid] });
