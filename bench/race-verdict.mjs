/**
 * **Reads a candidate race's verdict from its log**, against a bar written before the data.
 *
 *   node bench/race-verdict.mjs <bar.json> <log> [<log> …]
 *
 * The logs are `components/race.mjs`'s, in the order they were run. A row's second run is read ALONE, never pooled with its
 * first, and only where the first asks for one. A run is a whole cell, so its log holds every row of it: a row already settled is not
 * read again there, whatever it says, and the report names the log it was not read in. Where two rows of a cell ask for different
 * sizes, the cell runs once at the larger. A log that no row of it asked for is refused.
 *
 * **What is compared.** D is the median of the candidate and its copy, pooled, minus the median of the reference and its copy,
 * pooled, as a share of the reference. The reference is loaded by the candidate's own kind of route: `/aa` and `/aa2` on a plain
 * row, the base and its `A/A` on a bundled one. Its 95% interval comes from a bootstrap that draws whole rounds, so the samples one
 * round took together stay together.
 *
 * **Two classes, fixed in the bar before any data**, from the noise older logs show:
 *
 * - QUIET: the row can tell a slowdown of M. PASS when the interval's top is at most M (`slower, under M` when its bottom is above
 *   0 too); FAIL when its bottom is above 0 and its top above M; else UNCLEAR, which takes one fresh run of twice the rounds.
 * - NOISY: it cannot, so it never passes. FAIL when the interval's bottom is above 0, which takes one fresh run, and a second FAIL
 *   blocks. Anything else is `no loss shown, could hide up to X%`: X is the larger of the interval's top and 4.2 standard errors,
 *   the smallest slowdown two runs in a row would both see 97.5% of the time.
 *
 * **What makes a row VOID**, so that it says nothing: a copy that differs from its twin, at 1% shared by every twin test of the whole
 * bar; a plant that did not arrive or does not read FAIL; a control the race itself failed. Each twin's error comes from its OWN
 * samples: drawn from the pool of both, a real gap widens its own error and hides itself.
 *
 * It cannot see a loss that one faulty copy hides: a copy 1% fast beside a candidate 1% slow pools to nothing unless the twin test
 * fires. Both twin gaps are printed on every row for that reason.
 *
 * **The bar**: `{ "M": 0.01, "rows": [{ "race", "engine", "row", "class", "rounds", "se", "machine",
 * "logs": [{ "file", "machine" }, …] }] }`. `machine` is where the row is raced. `se` is the standard error of D that the logs
 * predict at `rounds`, as a share; with three logs or more from the row's own machine, no other machine's may be among them. The class must follow from it: M is at least 5.2
 * of them (6 when one log alone gave it) for QUIET, and less for NOISY.
 *
 * Exit: 0 every row passed or showed no loss; 1 a row failed; 2 a row needs another run, or a person; 3 refused.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { mulberry32 } from './order.mjs';

/** What stops a reading: the inputs are not what the bar says. Never a verdict. */
export class Refused extends Error {}
const refuse = (why) => {
  throw new Refused(why);
};

/** How the race itself ends: 1 when anything voids its readings (a control, a candidate that draws differently, a plant that did not read), whatever it measured. */
export const exitCodeOf = ({ controls, looks, plants }) => (controls.length || looks.length || plants.length ? 1 : 0);

const RESAMPLES = 4000;
/** Standard errors of D that fit in M: 5.2 with the noise known from several logs, 6 when one log alone gave it. */
const SIZE = { several: 5.2, one: 6 };
/** 1.96 + 2.24: two runs both read a loss this many standard errors large, 97.5% of the time. */
const SEEN_TWICE = 4.2;
const TWIN_LEVEL = 0.01;

export const median = (values) => {
  const sorted = Float64Array.from(values).sort();
  return (sorted[sorted.length >> 1] + sorted[(sorted.length - 1) >> 1]) / 2;
};
const deviation = (values) => {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1));
};
/** The standard normal's upper tail beyond `z`, by its continued fraction and, near 0, its series. */
const tail = (z) => {
  const density = Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
  if (z < 2) {
    let sum = z;
    for (let k = 1, term = z; k < 60; k++) sum += term *= (z * z) / (2 * k + 1);
    return 0.5 - density * sum;
  }
  let fraction = z;
  for (let k = 60; k > 0; k--) fraction = z + k / fraction;
  return density / fraction;
};
/** The z whose two tails hold `level`. */
export const twoSided = (level) => {
  let [low, high] = [0, 10];
  for (let k = 0; k < 80; k++) {
    const middle = (low + high) / 2;
    if (2 * tail(middle) > level) low = middle;
    else high = middle;
  }
  return high;
};

/** Every resample's rounds, drawn once per reading, so each arm of a round is drawn with the others. */
const draws = (rounds, seed, resamples) => {
  const random = mulberry32(seed);
  return Array.from({ length: resamples }, () => Int32Array.from({ length: rounds }, () => Math.floor(random() * rounds)));
};
/** Some arms' samples of the rounds drawn, pooled. */
const pick = (arms, rounds) => {
  const pooled = new Float64Array(arms.length * rounds.length);
  let at = 0;
  for (const arm of arms) for (const round of rounds) pooled[at++] = arm[round];
  return pooled;
};

/** `a` (its arms pooled) against `b` (its arms pooled): the difference and its interval, as shares of `b`. */
export const compare = (a, b, seed = 1, resamples = RESAMPLES) => {
  const share = (left, right) => median(left) / median(right) - 1;
  const drawn = draws(a[0].length, seed, resamples).map((rounds) => share(pick(a, rounds), pick(b, rounds)));
  const se = deviation(drawn);
  drawn.sort((p, q) => p - q);
  return { point: share(a.flat(), b.flat()), low: drawn[Math.floor(0.025 * resamples)], high: drawn[Math.ceil(0.975 * resamples) - 1], se };
};
/** A copy against its twin: the gap as a share, and that gap in its own standard errors, each drawn from its own samples. */
export const twin = (copy, one, seed = 2) => {
  const { point, se } = compare([copy], [one], seed);
  return { gap: point, z: se === 0 ? (point === 0 ? 0 : Infinity) : Math.abs(point) / se };
};

/** One log: its race, engine and rounds, its samples by arm in run order, its plants, and whatever voids all of it. */
export const readLog = (text, name = 'log') => {
  const head = [...text.matchAll(/^(\S+) x\d+, (chromium|firefox|webkit) [\d.]+, (\d+) fresh pages per arm/gm)];
  if (head.length !== 1) refuse(`${name}: ${head.length} race headers, and a log holds one whole race`);
  const [, race, engine, rounds] = head[0];
  const samples = new Map();
  for (const [, arm, values] of text.matchAll(/^ {2}rounds (.+?) +((?:\d+\.\d{4} ?)+)$/gm)) {
    if (samples.has(arm)) refuse(`${name}: two lists of rounds for ${arm}`);
    samples.set(arm, values.trim().split(' ').map(Number));
  }
  if (samples.size === 0) refuse(`${name}: no samples by round, to four decimals (a candidate race of today's race.mjs prints them)`);
  for (const [arm, values] of samples) if (values.length !== Number(rounds)) refuse(`${name}: ${arm} holds ${values.length} samples of ${rounds}`);
  const planned = new Map([...text.matchAll(/^PLANT (.+?): P - cand = .*?\] of ([\d.]+) (?:planned|burnt)/gm)].map(([, row, ms]) => [row, Number(ms)]));
  const step = /the clock's smallest step ([\d.]+) µs/.exec(text);
  const broken = [];
  if (!/^ORDER seed .*slots equal/m.test(text)) broken.push('the log does not say its slots were equal');
  if (/^CONTROL FAILED/m.test(text)) broken.push('a control of the race failed');
  else if (!/^CONTROL: every sample held/m.test(text)) broken.push('the log ends before its controls');
  if (/^CAND LOOK FAILED/m.test(text)) broken.push('the candidate draws differently');
  return { name, race, engine, rounds: Number(rounds), samples, planned, step: step === null ? null : Number(step[1]) / 1000, broken };
};
/** The rows a log can be read for: each arm that has a candidate. */
export const rowsOf = ({ samples }) => [...samples.keys()].filter((arm) => arm.endsWith(' cand')).map((arm) => arm.slice(0, -' cand'.length));

const FIELDS = ['race', 'engine', 'row', 'class', 'rounds', 'se', 'machine', 'logs'];
/** This many logs of a row's own machine show its noise, so another machine's have no place beside them. */
const OWN_LOGS = 3;
export const readBar = (bar) => {
  if (!(bar.M > 0 && bar.M < 0.1)) refuse(`the bar's M is ${bar.M}, and it is a share such as 0.01`);
  if (!Array.isArray(bar.rows) || bar.rows.length === 0) refuse('the bar names no row');
  const seen = new Set();
  for (const row of bar.rows) {
    const id = idOf(row);
    for (const field of FIELDS) if (row[field] === undefined) refuse(`${id}: the bar gives no ${field}`);
    if (seen.has(id)) refuse(`${id}: named twice in the bar`);
    seen.add(id);
    if (row.class !== 'QUIET' && row.class !== 'NOISY') refuse(`${id}: the class is QUIET or NOISY, not ${row.class}`);
    if (!(Number.isInteger(row.rounds) && row.rounds > 0)) refuse(`${id}: rounds is ${row.rounds}`);
    if (!(row.se > 0) || !Array.isArray(row.logs) || row.logs.length === 0) refuse(`${id}: a class comes from noise that logs show: se and the logs it was read from`);
    if (row.logs.some(({ file, machine }) => typeof file !== 'string' || typeof machine !== 'string')) refuse(`${id}: each log its se comes from gives its file and its machine`);
    const own = row.logs.filter(({ machine }) => machine === row.machine).length;
    if (own >= OWN_LOGS && own < row.logs.length) refuse(`${id}: ${own} of its logs are from ${row.machine}, where it is raced, so the ${row.logs.length - own} from elsewhere cannot be among them`);
    const size = row.logs.length === 1 ? SIZE.one : SIZE.several;
    const earned = row.se * size <= bar.M ? 'QUIET' : 'NOISY';
    if (row.class !== earned) refuse(`${id}: called ${row.class}, and ${size} standard errors of ${percent(row.se)} against M ${percent(bar.M)} make it ${earned}`);
  }
  return bar;
};
const idOf = ({ race, engine, row }) => `${race} ${engine}: ${row}`;
const percent = (share) => `${(share * 100).toFixed(2)}%`;

/** One run of one row, read alone. `level` is the twin test's, already shared among the bar's rows. */
export const readRun = (log, row, { M, class: kind }, level) => {
  const bundled = !log.samples.has(`${row} /aa`);
  const need = (arm) => log.samples.get(arm) ?? refuse(`${log.name}: ${row} has no arm ${arm}`);
  const cand = [need(`${row} cand`), need(`${row} cand2`)];
  const reference = bundled ? [need(row), need(`${row} A/A`)] : [need(`${row} /aa`), need(`${row} /aa2`)];
  const d = compare(cand, reference);
  const twins = { cand: twin(cand[1], cand[0]), reference: twin(reference[1], reference[0]) };
  const reads = ({ low, high }) => (kind === 'QUIET' ? (high <= M ? 'PASS' : low > 0 ? 'FAIL' : 'UNCLEAR') : low > 0 ? 'FAIL' : 'NO LOSS SHOWN');
  const voids = [...log.broken];
  const limit = twoSided(level);
  for (const [name, { gap, z }] of Object.entries(twins)) if (z > limit) voids.push(`the ${name}'s copy differs from it by ${percent(gap)}, ${z.toFixed(1)} of its standard errors (limit ${limit.toFixed(2)})`);
  /** A bundled row has no plant of its own: the plain row's in the same run shows that the run could see a loss. */
  const planted = bundled ? row.replace(/ \(bundle\)$/, '') : row;
  let plant = null;
  if (!log.samples.has(`${planted} P`) || !log.planned.has(planted)) voids.push('no plant in the run');
  else {
    const own = [need(`${planted} cand`), need(`${planted} cand2`)];
    plant = { ...compare([need(`${planted} P`)], own), planned: log.planned.get(planted) / median(own.flat()) };
    if (plant.point < plant.planned / 2 || plant.point > plant.planned * 1.5) voids.push(`the plant read ${percent(plant.point)} of the ${percent(plant.planned)} it cost (0.5 to 1.5 times)`);
    else if (reads(plant) !== 'FAIL') voids.push('the plant does not read FAIL');
  }
  const base = median(reference.flat());
  return { verdict: voids.length ? 'VOID' : reads(d), voids, d, twins, plant, bundled, ms: base, X: Math.max(d.high, SEEN_TWICE * d.se), step: log.step === null ? null : log.step / base };
};

/**
 * What a row's runs come to, each read alone. `state` is what the bar's reader acts on. A VOID run says nothing, so the one after it
 * stands in its place; two VOID in a row go to a person.
 */
export const settle = (kind, runs) => {
  const verdicts = runs.map(({ verdict }) => verdict);
  if (verdicts.at(-1) === 'VOID') return verdicts.at(-2) === 'VOID' ? { state: 'UNRESOLVED', why: 'VOID twice: it goes to a person with its twin gaps' } : { state: 'RUN AGAIN', why: 'VOID: one fresh run, the same rounds, alone' };
  const [first, second] = verdicts.filter((verdict) => verdict !== 'VOID');
  if (second === undefined) {
    if (first === 'UNCLEAR') return { state: 'RUN AGAIN', why: 'UNCLEAR: one fresh run, twice the rounds' };
    if (kind === 'NOISY' && first === 'FAIL') return { state: 'RUN AGAIN', why: 'FAIL: one fresh run, the same rounds' };
    return { state: first, why: '' };
  }
  if (first === 'UNCLEAR') return second === 'UNCLEAR' ? { state: 'UNRESOLVED', why: 'UNCLEAR twice: it goes to a person' } : { state: second, why: 'by its second run' };
  return second === 'FAIL' ? { state: 'FAIL', why: 'two runs in a row' } : { state: second, why: 'by its second run; the first read FAIL' };
};

/** The rounds a row's next run is to have, or null once it is settled. Twice is twice the bar's, however many runs came before. */
const asks = ({ class: kind, rounds }, runs) => {
  if (runs.length === 0) return rounds;
  if (settle(kind, runs).state !== 'RUN AGAIN') return null;
  return runs.some(({ verdict }) => verdict === 'UNCLEAR') ? rounds * 2 : rounds;
};

/** The whole reading: every row of the bar, in the bar's order. */
export const readRace = (bar, logs) => {
  readBar(bar);
  const prints = logs.map(({ samples }) => JSON.stringify([...samples]));
  if (new Set(prints).size !== prints.length) refuse('one log is given twice: a second run is a fresh one');
  const named = new Map(bar.rows.map((row) => [idOf(row), { row, runs: [], unread: [] }]));
  /** Two twins a row, over every row of the bar, run or not. */
  const level = TWIN_LEVEL / (2 * bar.rows.length);
  for (const log of logs) {
    const cell = rowsOf(log).map((row) => named.get(idOf({ ...log, row })) ?? refuse(`${log.name}: the bar does not name ${idOf({ ...log, row })}, so it has no class`));
    const wants = cell.map(({ row, runs }) => asks(row, runs));
    if (wants.every((want) => want === null)) refuse(`${log.name}: nothing asked for it, every row of ${log.race} ${log.engine} is settled`);
    const largest = Math.max(...wants.filter((want) => want !== null));
    for (const [at, { row, runs, unread }] of cell.entries()) {
      if (wants[at] === null) {
        unread.push(log.name);
        continue;
      }
      /** A first run is the bar's own size, whatever a neighbor asks for. */
      const want = runs.length === 0 ? row.rounds : largest;
      if (log.rounds !== want) refuse(`${log.name}: ${log.rounds} rounds, and ${idOf(row)} is to have ${want}`);
      runs.push({ ...readRun(log, row.row, { M: bar.M, class: row.class }, level), rounds: log.rounds, log: log.name });
    }
  }
  const read = [...named.values()].map(({ row, runs, unread }) => ({ ...row, id: idOf(row), runs, unread, ...(runs.length === 0 ? { state: 'NOT RUN', why: 'no log' } : settle(row.class, runs)) }));
  /** What each row still open runs at next: its cell's largest. */
  return read.map((row) => {
    if (row.state !== 'RUN AGAIN') return row;
    const open = read.filter((other) => other.race === row.race && other.engine === row.engine && other.state === 'RUN AGAIN');
    return { ...row, next: Math.max(...open.map((other) => asks(other, other.runs))) };
  });
};

const line = (run, M) => {
  const { d, twins, plant } = run;
  const small = run.verdict === 'PASS' && d.low > 0 ? `, slower, under ${percent(M)}` : '';
  return [
    `    ${run.verdict}${small}: D ${percent(d.point)} [${percent(d.low)}, ${percent(d.high)}], SE ${percent(d.se)}, of ${run.ms.toFixed(2)} ms; ${run.rounds} rounds; ${run.log}`,
    `      copies: cand's ${percent(twins.cand.gap)} (${twins.cand.z.toFixed(1)} SE), the reference's ${percent(twins.reference.gap)} (${twins.reference.z.toFixed(1)} SE)`,
    `      plant: ${plant === null ? 'none' : `${percent(plant.point)} [${percent(plant.low)}, ${percent(plant.high)}] for ${percent(plant.planned)}${run.bundled ? ", the plain row's" : ''}`}${run.step !== null && run.step > M / 4 ? `; CLOCK: one step is ${percent(run.step)} of the time` : ''}`,
    ...run.voids.map((why) => `      VOID: ${why}`),
  ];
};
export const report = (rows, M) => {
  const out = [`M ${percent(M)}; ${rows.length} rows; a copy is refused at ${percent(TWIN_LEVEL)} shared by ${2 * rows.length} twin tests`];
  for (const row of rows) {
    const last = row.runs[row.runs.length - 1];
    const said = row.state === 'NO LOSS SHOWN' ? `no loss shown, could hide up to ${percent(last.X)} (never a PASS)` : row.state;
    out.push(`${row.id} [${row.class}]: ${said}${row.why ? ` (${row.why})` : ''}`, ...row.runs.flatMap((run) => line(run, M)));
    if (row.next !== undefined) out.push(`    NEXT: the whole cell once more, ${row.next} rounds`);
    for (const log of row.unread) out.push(`    not read, it was already settled: ${log}`);
  }
  const has = (...states) => rows.some(({ state }) => states.includes(state));
  const code = has('FAIL') ? 1 : has('RUN AGAIN', 'UNRESOLVED', 'NOT RUN') ? 2 : 0;
  out.push(code === 1 ? 'A ROW FAILED' : code === 2 ? 'NOT SETTLED' : 'SETTLED: every row passed or showed no loss');
  return { text: out.join('\n'), code };
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [barFile, ...files] = process.argv.slice(2);
  try {
    if (files.length === 0) refuse('usage: node bench/race-verdict.mjs <bar.json> <log> [<log> …]');
    const bar = JSON.parse(readFileSync(barFile, 'utf8'));
    const { text, code } = report(readRace(bar, files.map((file) => readLog(readFileSync(file, 'utf8'), file))), bar.M);
    console.log(text);
    process.exitCode = code;
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    console.error(`REFUSED: ${error.message}`);
    process.exitCode = 3;
  }
}
