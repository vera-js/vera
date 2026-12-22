/**
 * **The race's verdict reader answers what is already known**: logs made with a true difference and a true noise, one for each thing it can
 * say, the ways a run is VOID, everything it must refuse, and how often it errs over many made races. The logs are written in
 * `components/race.mjs`'s own words, and one row reads those words in its source, so a line reworded there fails here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mulberry32 } from '../bench/order.mjs';
import { compare, exitCodeOf, median, readBar, readLog, readRace, Refused, report, twin, twoSided } from '../bench/race-verdict.mjs';

const ROW = 'vera select';
/** Normal noise around a time, from a seed: `sd` is one page's, as a share. */
const normals = (seed) => {
  const random = mulberry32(seed);
  return () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
};
const pages = (next, n, ms, sd) => Array.from({ length: n }, () => ms * (1 + sd * next()));
/** A plain row's arms: `slower` the candidate's true cost, `copies` what each copy alone is off by, `plant` the burn, as shares. */
const arms = ({ seed = 1, n = 66, ms = 40, sd = 0.01, slower = 0, copies = {}, plant = 0.2, draw = pages } = {}) => {
  const next = normals(seed);
  const at = (share) => draw(next, n, ms * (1 + share), sd);
  return { [ROW]: at(0), [`${ROW} A/A`]: at(0), [`${ROW} /aa`]: at(0), [`${ROW} /aa2`]: at(copies.reference ?? 0), [`${ROW} cand`]: at(slower), [`${ROW} cand2`]: at(slower + (copies.cand ?? 0)), [`${ROW} P`]: at(slower + plant) };
};
const logOf = (samples, { race = 'select', engine = 'chromium', planned = 8, row = ROW, end = 'CONTROL: every sample held 200 "combobox" roles', order = 'slots equal' } = {}) => [
  `ORDER seed 7 — run: ${order} ×6..6, within-round neighbors equal 42/42 pairs ×6..6`,
  `${race} x200, ${engine} 159.0.1, ${Object.values(samples)[0].length} fresh pages per arm, settled then a 100 ms spin before t0`,
  "cross-origin isolated; the clock's smallest step 5.00 µs (the coarsest page)",
  ...Object.entries(samples).map(([arm, values]) => `  rounds ${arm.padEnd(22)} ${values.map((value) => value.toFixed(4)).join(' ')}`),
  ...(planned === null ? [] : [`PLANT ${row}: P - cand = 8.00 [95% 7.00, 9.00] of ${planned.toFixed(2)} planned: arrived, FAILS, as it must`]),
  end,
].join('\n');
const LOGS = ['a.log', 'b.log', 'c.log'].map((file) => ({ file, machine: 'air' }));
const QUIET = { race: 'select', engine: 'chromium', row: ROW, class: 'QUIET', rounds: 66, se: 0.0012, machine: 'air', logs: LOGS };
const NOISY = { ...QUIET, class: 'NOISY', se: 0.01 };
const barOf = (...rows) => ({ M: 0.01, rows });
const race = (row, ...logs) => readRace(barOf(row), logs.map((text, at) => readLog(text, `run ${at + 1}`)))[0];
const quiet = (options, more) => logOf(arms({ sd: 0.005, ...options }), more);
const noisy = (options, more) => logOf(arms({ sd: 0.05, ...options }), more);
const refused = (act, why) => assert.throws(act, (error) => error instanceof Refused && why.test(error.message), String(why));

test('QUIET: equal speed passes, 3% slower fails, half of M passes and is called slower, and one it cannot settle is run again', () => {
  assert.equal(race(QUIET, quiet()).state, 'PASS');
  assert.equal(race(QUIET, quiet({ slower: 0.03 })).state, 'FAIL');
  const small = race(QUIET, quiet({ slower: 0.005 }));
  assert.equal(small.state, 'PASS');
  assert.match(report([small], 0.01).text, /PASS, slower, under 1\.00%/);
  const unclear = race(QUIET, quiet({ sd: 0.05, seed: 3 }));
  assert.deepEqual([unclear.state, unclear.runs[0].verdict, unclear.why], ['RUN AGAIN', 'UNCLEAR', 'UNCLEAR: one fresh run, twice the rounds']);
});

test('the second run is read alone: it settles an UNCLEAR one, whatever pooling both would say, and UNCLEAR twice goes to a person', () => {
  const first = quiet({ sd: 0.05, seed: 3 });
  assert.equal(race(QUIET, first, quiet({ n: 132, seed: 4 })).state, 'PASS');
  assert.equal(race(QUIET, first, quiet({ n: 132, seed: 5, slower: 0.03 })).state, 'FAIL');
  assert.equal(race(QUIET, first, quiet({ n: 132, seed: 6, sd: 0.08 })).state, 'UNRESOLVED');
});

test('NOISY never passes: equal speed is no loss shown with its X, and only two FAILs in a row block', () => {
  const equal = race(NOISY, noisy());
  assert.equal(equal.state, 'NO LOSS SHOWN');
  const { d, X } = equal.runs[0];
  assert.equal(X, Math.max(d.high, 4.2 * d.se));
  assert.ok(X >= 4.2 * d.se && X > 0.01, `X ${X} is what the row can hide`);
  assert.match(report([equal], 0.01).text, /no loss shown, could hide up to \d+\.\d\d% \(never a PASS\)/);
  const slow = noisy({ slower: 0.2, seed: 2 });
  assert.equal(race(NOISY, slow).state, 'RUN AGAIN');
  assert.deepEqual([race(NOISY, slow, noisy({ slower: 0.2, seed: 8 })).state, race(NOISY, slow, noisy({ seed: 9 })).state], ['FAIL', 'NO LOSS SHOWN']);
  /** The same small, sure loss: a PASS where M can be told, and a FAIL where the class says it cannot. */
  const sure = logOf(arms({ sd: 0.002, slower: 0.005 }));
  assert.deepEqual([race(QUIET, sure).runs[0].verdict, race(NOISY, sure).runs[0].verdict], ['PASS', 'FAIL']);
});

test('VOID: a copy off its twin, on either side; a plant that is missing, does not arrive or does not read FAIL; a control the race failed', () => {
  const voids = (text, why, row = QUIET) => {
    const read = race(row, text);
    assert.equal(read.runs[0].verdict, 'VOID', String(why));
    assert.ok(read.runs[0].voids.some((said) => why.test(said)), `${why}: ${read.runs[0].voids}`);
    assert.equal(read.state, 'RUN AGAIN');
  };
  voids(quiet({ copies: { cand: 0.05 } }), /the cand's copy differs/);
  voids(quiet({ copies: { reference: 0.05 } }), /the reference's copy differs/);
  /** A candidate 1% slow whose copy reads 1% fast pools to nothing: the copy gives it away. */
  voids(quiet({ sd: 0.002, slower: 0.01, copies: { cand: -0.02 } }), /the cand's copy differs/);
  voids(logOf(Object.fromEntries(Object.entries(arms()).filter(([arm]) => !arm.endsWith(' P')))), /no plant in the run/);
  voids(quiet({}, { planned: null }), /no plant in the run/);
  voids(quiet({ plant: 0.05 }), /the plant read/);
  voids(quiet({ plant: 0.005 }, { planned: 0.2 }), /the plant does not read FAIL/);
  voids(noisy({ plant: 0.005, sd: 0.08 }, { planned: 0.2 }), /plant/, NOISY);
  voids(quiet({}, { end: 'CONTROL FAILED:\n  vera select cand: 199 of 200' }), /a control of the race failed/);
  voids(quiet({}, { end: 'CAND LOOK FAILED:\n  x\nCONTROL: every sample held' }), /draws differently/);
  voids(quiet({}, { end: '' }), /ends before its controls/);
  voids(quiet({}, { order: 'slots UNEQUAL' }), /slots were equal/);
  const twice = race(QUIET, quiet({}, { end: '' }), quiet({ seed: 2 }, { end: '' }));
  assert.equal(twice.state, 'UNRESOLVED');
  assert.equal(race(QUIET, quiet({}, { end: '' }), quiet({ seed: 2 })).state, 'PASS', 'one VOID run is run again and read alone');
});

test('a twin\'s error comes from its own samples: two copies far apart are told apart (CONTROL: drawn from both, the gap hides)', () => {
  const next = normals(11);
  const [one, far] = [pages(next, 40, 100, 0.01), pages(next, 40, 110, 0.01)];
  assert.ok(twin(far, one).z > 20, `${twin(far, one).z}`);
  const pool = [...one, ...far];
  const random = mulberry32(5);
  const mixed = () => Array.from({ length: 40 }, () => pool[Math.floor(random() * 80)]);
  assert.ok(twin(mixed(), mixed()).z < 6, 'CONTROL');
});

test('two modes 4% apart are never a PASS by luck of the median: the row is wide, and says so', () => {
  const modes = (next, n, ms, sd) => Array.from({ length: n }, (_, k) => ms * ((k + Math.round(next())) % 2 ? 1.04 : 1) * (1 + sd * next()));
  const read = race(QUIET, logOf(arms({ sd: 0.002, draw: modes })));
  assert.notEqual(read.state, 'PASS');
  assert.ok(read.runs[0].d.se > 0.002, `SE ${read.runs[0].d.se}`);
});

test('a bundled row is read against the base and its A/A, with the plain row\'s plant', () => {
  const plain = arms({ sd: 0.005 });
  const next = normals(21);
  const bundle = `${ROW} (bundle)`;
  const samples = { ...plain, ...Object.fromEntries([['', 0], [' A/A', 0], [' cand', 0.03], [' cand2', 0.03]].map(([arm, slower]) => [bundle + arm, pages(next, 66, 30 * (1 + slower), 0.005)])) };
  const rows = readRace(barOf(QUIET, { ...QUIET, row: bundle }), [readLog(logOf(samples))]);
  assert.deepEqual(rows.map(({ state }) => state), ['PASS', 'FAIL']);
  assert.ok(Math.abs(rows[1].runs[0].ms - 30) < 0.2, 'its own base');
});

/** A cell of two rows, as a race prints it: `bundled` the options of its bundled row. */
const cellOf = (plain, bundled) => {
  const own = arms({ sd: 0.005, ...plain });
  const { n = 66, seed = 90, sd = 0.005, slower = 0, copy = 0 } = { ...plain, ...bundled };
  const next = normals(seed + 500);
  const bundle = `${ROW} (bundle)`;
  return logOf({ ...own, ...Object.fromEntries([['', 0], [' A/A', 0], [' cand', slower], [' cand2', slower + copy]].map(([arm, off]) => [bundle + arm, pages(next, n, 30 * (1 + off), sd)])) });
};
const CELL = barOf(QUIET, { ...QUIET, row: `${ROW} (bundle)` });
const cell = (bar, ...texts) => readRace(bar, texts.map((text, at) => readLog(text, `run ${at + 1}`)));

test('a run is a whole cell: a row its first run settled is not read in the next, whatever it says there, and the report names that log', () => {
  const first = cellOf({ sd: 0.05, seed: 3 }, { sd: 0.005 });
  const once = cell(CELL, first);
  assert.deepEqual(once.map(({ state, next }) => [state, next]), [['RUN AGAIN', 132], ['PASS', undefined]]);
  assert.match(report(once, 0.01).text, /NEXT: the whole cell once more, 132 rounds/);
  /** The bundled row is 3% slower in the second run: its first reading stands. */
  const both = cell(CELL, first, cellOf({ n: 132, seed: 4 }, { slower: 0.03 }));
  assert.deepEqual(both.map(({ state, runs, unread }) => [state, runs.length, unread]), [['PASS', 2, []], ['PASS', 1, ['run 2']]]);
  assert.match(report(both, 0.01).text, /not read, it was already settled: run 2/);
  refused(() => cell(CELL, first, cellOf({ n: 66, seed: 4 })), /66 rounds, and .* is to have 132/);
});

test('two rows that ask for different sizes run once at the larger, and at no other', () => {
  const first = cellOf({ sd: 0.05, seed: 3 }, { sd: 0.005, copy: 0.05 });
  const once = cell(CELL, first);
  assert.deepEqual(once.map(({ runs, next }) => [runs[0].verdict, next]), [['UNCLEAR', 132], ['VOID', 132]]);
  assert.deepEqual(cell(CELL, first, cellOf({ n: 132, seed: 4 })).map(({ state, runs }) => [state, runs.length]), [['PASS', 2], ['PASS', 2]]);
  for (const n of [66, 198]) refused(() => cell(CELL, first, cellOf({ n, seed: 4 })), /is to have 132/);
  /** Twice is what an UNCLEAR neighbor asks for: a VOID row alone takes its own size, and only that. */
  const alone = cellOf({}, { copy: 0.05 });
  assert.deepEqual(cell(CELL, alone, cellOf({ seed: 4 })).map(({ state, runs }) => [state, runs.length]), [['PASS', 1], ['PASS', 2]]);
  refused(() => cell(CELL, alone, cellOf({ n: 132, seed: 4 })), /is to have 66/);
});

test('a cell whose every row is settled takes no further log', () => {
  refused(() => cell(CELL, cellOf(), cellOf({ seed: 4 })), /nothing asked for it/);
});

test('a second run that is VOID is run once more at its own size, and the third is what counts; VOID again goes to a person', () => {
  const unclear = quiet({ sd: 0.05, seed: 3 });
  const broken = (seed) => quiet({ n: 132, seed }, { end: '' });
  const twice = race(QUIET, unclear, broken(4));
  assert.deepEqual([twice.state, twice.next], ['RUN AGAIN', 132]);
  assert.equal(race(QUIET, unclear, broken(4), quiet({ n: 132, seed: 5 })).state, 'PASS');
  assert.equal(race(QUIET, unclear, broken(4), quiet({ n: 132, seed: 5, slower: 0.03 })).state, 'FAIL');
  assert.equal(race(QUIET, unclear, broken(4), broken(5)).state, 'UNRESOLVED');
  refused(() => race(QUIET, unclear, broken(4), broken(5), quiet({ n: 132, seed: 6 })), /nothing asked for it/);
});

test('refused, never read: a class its noise does not earn, a bar that leaves something out, logs that are not what the bar says', () => {
  readBar(barOf(QUIET, { ...NOISY, engine: 'firefox' }));
  refused(() => readBar(barOf({ ...QUIET, se: 0.004 })), /called QUIET.*make it NOISY/);
  refused(() => readBar(barOf({ ...NOISY, se: 0.001 })), /called NOISY.*make it QUIET/);
  /** One log asks for 6 standard errors in M where several ask for 5.2. */
  const between = { ...QUIET, se: 0.0018 };
  readBar(barOf(between));
  refused(() => readBar(barOf({ ...between, logs: LOGS.slice(0, 1) })), /6 standard errors.*make it NOISY/);
  refused(() => readBar(barOf({ ...QUIET, logs: [] })), /comes from noise that logs show/);
  refused(() => readBar(barOf({ ...QUIET, logs: ['a.log', 'b.log'] })), /its file and its machine/);
  refused(() => readBar(barOf({ ...QUIET, logs: [...LOGS, { file: 'd.log', machine: 'laptop' }] })), /from elsewhere cannot be among them/);
  readBar(barOf({ ...QUIET, logs: [...LOGS.slice(1), { file: 'd.log', machine: 'laptop' }] }));
  for (const field of ['race', 'engine', 'row', 'class', 'rounds', 'se', 'machine', 'logs']) refused(() => readBar(barOf({ ...QUIET, [field]: undefined })), new RegExp(`gives no ${field}`));
  refused(() => readBar(barOf(QUIET, QUIET)), /named twice/);
  refused(() => readBar({ M: 1, rows: [QUIET] }), /M is 1/);
  refused(() => race({ ...QUIET, engine: 'webkit' }, quiet()), /does not name select chromium/);
  refused(() => race(QUIET, quiet({ n: 44 })), /44 rounds, and .* is to have 66/);
  refused(() => race(QUIET, quiet({ sd: 0.05, seed: 3 }), quiet({ seed: 4 })), /66 rounds, and .* is to have 132/);
  refused(() => race(QUIET, quiet(), quiet({ seed: 2 })), /nothing asked for it/);
  refused(() => race(QUIET, quiet({ sd: 0.05, seed: 3 }), quiet({ sd: 0.05, seed: 3 })), /given twice/);
  refused(() => race(QUIET, quiet().replace(/^ {2}rounds .*$/gm, '')), /no samples by round/);
  refused(() => race(QUIET, quiet().replace(/(\.\d\d)\d\d(?= |$)/gm, '$1')), /no samples by round, to four decimals/);
  refused(() => race(QUIET, quiet().replace(/(rounds vera select cand .*) \S+$/m, '$1')), /holds 65 samples of 66/);
  refused(() => race(QUIET, quiet().replace(/^ {2}rounds vera select \/aa2 .*$/m, '')), /no arm vera select \/aa2/);
  refused(() => race(QUIET, `${quiet()}\n${quiet()}`), /2 race headers/);
});

test('a row of the bar with no log is NOT RUN, and the race is not settled', () => {
  const rows = readRace(barOf(QUIET, { ...NOISY, engine: 'firefox' }), [readLog(quiet())]);
  assert.deepEqual([rows.map(({ state }) => state), report(rows, 0.01).code], [['PASS', 'NOT RUN'], 2]);
  assert.deepEqual([report(rows.slice(0, 1), 0.01).code, report([race(QUIET, quiet({ slower: 0.03 }))], 0.01).code], [0, 1]);
});

test('the arithmetic: medians, the interval of a known difference, and the normal\'s own values', () => {
  assert.deepEqual([median([3, 1, 2]), median([4, 1, 3, 2]), median([10, 9, 100])], [2, 2.5, 10]);
  const flat = compare([[11, 11, 11]], [[10, 10, 10]]);
  for (const value of [flat.point, flat.low, flat.high]) assert.ok(Math.abs(value - 0.1) < 1e-12, `${value}`);
  assert.ok(flat.se < 1e-12, `${flat.se}`);
  for (const [level, z] of [[0.05, 1.95996], [0.01, 2.57583], [0.01 / 24, 3.5293], [0.001, 3.29053]]) assert.ok(Math.abs(twoSided(level) - z) < 1e-4, `${level}: ${twoSided(level)} for ${z}`);
  /** The median of 2n normal pages has a standard error of about 1.2533 sd / sqrt(2n), and D has two. */
  const { cand, cand2, aa, aa2 } = Object.fromEntries(['cand', 'cand2', 'aa', 'aa2'].map((name, at) => [name, pages(normals(30 + at), 2000, 100, 0.01)]));
  const known = (1.2533 * 0.01 * Math.SQRT2) / Math.sqrt(4000);
  const { se } = compare([cand, cand2], [aa, aa2]);
  assert.ok(se > 0.8 * known && se < 1.25 * known, `SE ${se} for about ${known}`);
});

test('how often it errs, over 150 made races each: a row sized as the bar asks passes at equal speed, and a loss of M rarely passes', () => {
  const sd = 0.0106;
  const count = (slower) => {
    let passed = 0;
    for (let k = 0; k < 150; k++) {
      const made = arms({ seed: 1000 + k, n: 44, sd, slower });
      passed += compare([made[`${ROW} cand`], made[`${ROW} cand2`]], [made[`${ROW} /aa`], made[`${ROW} /aa2`]], k, 500).high <= 0.01;
    }
    return passed;
  };
  const [equal, slow] = [count(0), count(0.01)];
  assert.ok(equal >= 130, `${equal} of 150 at equal speed`);
  assert.ok(slow <= 12, `${slow} of 150 with a true loss of M`);
});

test('a race whose readings are void ends with exit code 1, after everything is printed', () => {
  const held = { controls: [], looks: [], plants: [] };
  assert.equal(exitCodeOf(held), 0);
  for (const what of Object.keys(held)) assert.equal(exitCodeOf({ ...held, [what]: ['x'] }), 1, what);
  const source = readFileSync(new URL('../bench/components/race.mjs', import.meta.url), 'utf8').trimEnd();
  assert.ok(source.endsWith('process.exitCode = exitCodeOf({ controls: failed, looks: candLookFailed, plants: [...plantVoid] });'), 'the last statement');
  const [stop, first] = [source.indexOf("if (!balance.equal) throw new Error("), source.indexOf('for (const arm of order) {')];
  assert.ok(stop > 0 && first > stop, 'unequal slots throw before the first sample');
});

test('the lines the reader reads are the lines the race prints', () => {
  const source = readFileSync(new URL('../bench/components/race.mjs', import.meta.url), 'utf8');
  for (const said of ['`${RACE} x${N}, ${ENGINE} ${version}, ${SAMPLES} fresh pages per arm,', "the clock's smallest step ${", '`  rounds ${arm.padEnd(22)} ${xs.map((x) => x.toFixed(4)).join(\' \')}`', '`PLANT ${base}: P - cand = ${', '] of ${planned.toFixed(2)} ${own === null ? \'planned\' : `burnt', '`CONTROL FAILED:\\n', '`CONTROL: every sample held ', '`CAND LOOK FAILED:\\n', "if (process.env.VERA_RACE_ROUNDS === '1' || CANDIDATE !== undefined)", '[`${arm} /aa2`, '])
    assert.ok(source.includes(said), said);
  assert.ok(readFileSync(new URL('../bench/order.mjs', import.meta.url), 'utf8').includes("slots ${slotsEqual ? 'equal' : 'UNEQUAL'}"));
});
