/**
 * **A re-run whose reads diverge from its last run's keeps exact links** (2026-12-02). The first read that differs unlinks
 * every source not yet matched, and that can compact the very cell about to be linked: its position count, taken before
 * the unlink, was then stale. The new link was recorded at a position that did not exist, so a later write missed the
 * reader (a lost update, silent), woke one that had left, or threw inside the engine.
 *
 * Two rows: the shortest known sequence, and generated read sets checked against a plain oracle: an effect runs once for a
 * write to a key its current set holds, and not at all for any other. Both directions are counted, because a link in the
 * wrong place shows as a missed run in one cell and an extra run in another.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const { createStore, effect, flush } = await load('core');

/** An effect with a plain-object owner, so no DOM is needed; `run()` is its first run. */
const reading = (fn) => effect(fn, { owner: {} }).run();

test('the shortest sequence: a re-run that diverges into a cell its own unlink compacted still hears the key', () => {
  const s = createStore({ a: 0, b: 0, one: '', two: '' });
  let runs = 0;
  reading(() => {
    for (const key of s.one) void s[key];
  });
  reading(() => {
    runs++;
    for (const key of s.two) void s[key];
  });
  const set = (name, keys) => {
    s[name] = keys;
    flush();
  };
  const heard = () => {
    const before = runs;
    s.a++;
    flush();
    return runs - before;
  };

  set('two', 'a');
  assert.equal(heard(), 1, 'CONTROL: a plain read of `a` is heard once');
  set('two', '');
  assert.equal(heard(), 0, 'CONTROL: and not at all once it is no longer read');

  set('one', 'ba');
  set('two', 'a');
  set('two', '');
  set('one', 'a');
  set('two', 'a');
  set('one', '');
  assert.equal(heard(), 1, 'the second effect reads `a`, so a write to it runs it once');
});

const KEYS = ['a', 'b', 'c', 'd'];
const EFFECTS = 4;
const STEPS = 60;
const STORES = 8;
const SEEDS = extendSeeds([1, 7, 42, 1009, 7919, 65537]);

const rng = (seed) => () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff), seed / 0x80000000);

test('generated read sets: every effect runs once for a key it reads and never for one it does not', () => {
  const found = { lost: 0, extra: 0, errors: 0 };
  const examples = [];
  let checks = 0;
  let wanted = 0;
  let repeats = 0;
  const note = (kind, text) => {
    found[kind]++;
    if (examples.length < 5) examples.push(`${kind}: ${text}`);
  };
  /** The engine catches a hook that throws and reports it here: a report is an error of this run, never output to read past. */
  const report = console.error;
  let where = '';
  console.error = (...args) => note('errors', `${where}: ${args.map(String).join(' ').slice(0, 160)}`);
  /** One store: its effects take new read sets, and each write's runs are checked against the sets held at that moment. */
  const play = (random) => {
    const below = (n) => Math.floor(random() * n);
    const s = createStore({ a: 0, b: 0, c: 0, d: 0, r0: '', r1: '', r2: '', r3: '' });
    const runs = new Array(EFFECTS).fill(0);
    for (let e = 0; e < EFFECTS; e++)
      reading(() => {
        runs[e]++;
        for (const key of s[`r${e}`]) void s[key];
      });
    for (let step = 0; step < STEPS; step++) {
      let reads = '';
      for (let length = below(5); length > 0; length--) reads += KEYS[below(KEYS.length)];
      if (new Set(reads).size < reads.length) repeats++;
      s[`r${below(EFFECTS)}`] = reads;
      flush();
      const key = KEYS[below(KEYS.length)];
      const before = [...runs];
      s[key]++;
      flush();
      for (let e = 0; e < EFFECTS; e++) {
        checks++;
        const want = s[`r${e}`].includes(key) ? 1 : 0;
        wanted += want;
        const got = runs[e] - before[e];
        if (got !== want) note(got < want ? 'lost' : 'extra', `${where} step ${step}: effect ${e} ran ${got} time(s) for a write to \`${key}\`, wanted ${want}`);
      }
    }
  };
  try {
    for (const seed of SEEDS) {
      const random = rng(seed);
      for (let store = 0; store < STORES; store++) {
        where = `seed ${seed} store ${store}`;
        try {
          play(random);
        } catch (error) {
          /** The engine's own bookkeeping threw out of a write; that store is over. */
          note('errors', `${where}: ${error}`);
        }
      }
    }
  } finally {
    console.error = report;
  }

  assert.deepEqual(found, { lost: 0, extra: 0, errors: 0 }, `${found.lost} lost, ${found.extra} extra run(s) and ${found.errors} error(s) in ${checks} checks:\n  ${examples.join('\n  ')}`);
  assert.equal(checks, SEEDS.length * STORES * STEPS * EFFECTS, 'the generator did not make the expected number of checks');
  assert.ok(wanted > checks / 10 && wanted < (checks * 9) / 10, `CONTROL: ${wanted} of ${checks} checks want a run, so one direction is barely exercised`);
  assert.ok(repeats > 100, `CONTROL: only ${repeats} read sets repeat a key`);
});
