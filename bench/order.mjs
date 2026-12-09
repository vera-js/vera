/**
 * **The arm order for every bench tool that times arms against each other** (2026-12-08). One order, balanced for
 * POSITION and for NEIGHBOR, from a seed the run prints, so a run replays and two runs differ.
 *
 * Why not the simpler orders the tools used before:
 * - A fixed order puts every arm in the same slot every round, and a slot effect (a GC left by the arm before, a
 *   frequency step, a cache the previous arm warmed) reads as an arm effect.
 * - A rotation (`names[(i + r) % n]`) balances slots but keeps every arm beside the same neighbors: in one Firefox race
 *   the copy launched just before the plant read +5.11% over its own bytes.
 * - A shuffle seeded by a constant per round is the same "random" order every run, so its slot effects never average.
 * - `[...arms].sort(() => rand() - 0.5)` is not a shuffle: V8's sort with a random comparator keeps roughly the input
 *   order. `ORDER_PLANT=1` restores it, as the plant this module's control must catch.
 *
 * The design is a Williams square: row 0 is 0, 1, n-1, 2, n-2, …; row i adds i mod n; for odd n the n rows are followed
 * by their mirror images. Over one BLOCK (n rounds for even n, 2n for odd) every arm sits in every slot equally often
 * AND every ordered pair of distinct arms runs back to back equally often. The arm labels are permuted per block by a
 * seeded Fisher–Yates (mulberry32), so blocks differ while each stays balanced.
 */

/** Rounds per balanced block for `n` arms: a run is balanced only when its rounds per mode are a multiple of this. */
export const blockSize = (n) => (n % 2 === 1 ? 2 * n : n);

/** The Williams rows for `n` arms, as index arrays (`blockSize(n)` rows). */
export const williams = (n) => {
  const first = [0];
  for (let k = 1; first.length < n; k++) {
    first.push(k);
    if (first.length < n) first.push(n - k);
  }
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(first.map((v) => (v + i) % n));
  if (n % 2 === 1) for (let i = 0; i < n; i++) rows.push([...rows[i]].reverse());
  return rows;
};

/** mulberry32: a full-period 32-bit generator (Math.imul keeps every step exact), uniform in [0, 1). */
export const mulberry32 = (seed) => {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * The run's seed: `BENCH_SEED` when given (to replay a run), else a fresh one from the clock, so consecutive runs use
 * different orders. The caller prints it.
 */
export const runSeed = (env = process.env) => {
  const given = env.BENCH_SEED;
  if (given !== undefined && given !== '') {
    const seed = Number(given);
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error(`[vera] BENCH_SEED must be an integer in 0..2^32-1, got ${given}`);
    return seed;
  }
  return (Date.now() ^ (process.pid << 16)) >>> 0;
};

/**
 * Checks a run's round count before any sample is taken: a count that is not a whole number of blocks leaves some arm
 * in some slot more often than the rest, so the run is refused rather than read.
 */
export const assertWholeBlocks = (arms, rounds) => {
  const block = blockSize(arms);
  if (!Number.isInteger(rounds) || rounds < block || rounds % block !== 0) {
    throw new Error(`[vera] ${rounds} rounds for ${arms} arms is not a whole number of balanced blocks: use a multiple of ${block}`);
  }
};

/**
 * One run's order. `names` are the arm names (at least 2, distinct); `seed` from `runSeed()`. `order(r, mode)` is round
 * `r`'s arm order in `mode` (a tool timing cold and steady separately balances each on its own); `control()` counts the
 * slots and the adjacent ordered pairs actually handed out and says whether both are equal in every mode: a tool prints
 * its line and reads the run as VOID when `equal` is false.
 */
export const createOrder = (names, seed, env = process.env) => {
  const n = names.length;
  if (n < 2 || new Set(names).size !== n) throw new Error(`[vera] an order needs 2 or more distinct arm names, got ${names.join(', ')}`);
  const rand = mulberry32(seed);
  const plant = env.ORDER_PLANT === '1';
  const rows = williams(n);
  const perms = new Map();
  const slots = new Map();
  const pairs = new Map();
  const order = (r, mode = '') => {
    let out;
    if (plant) out = [...names].sort(() => rand() - 0.5);
    else {
      const key = `${mode}\u0000${Math.floor(r / rows.length)}`;
      let p = perms.get(key);
      if (p === undefined) {
        p = [...names];
        for (let i = n - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [p[i], p[j]] = [p[j], p[i]];
        }
        perms.set(key, p);
      }
      out = rows[r % rows.length].map((i) => p[i]);
    }
    const s = slots.get(mode) ?? slots.set(mode, new Map()).get(mode);
    const q = pairs.get(mode) ?? pairs.set(mode, new Map()).get(mode);
    for (let k = 0; k < n; k++) {
      const counts = s.get(out[k]) ?? s.set(out[k], new Array(n).fill(0)).get(out[k]);
      counts[k]++;
      if (k > 0) {
        const id = `${out[k - 1]} > ${out[k]}`;
        q.set(id, (q.get(id) ?? 0) + 1);
      }
    }
    return out;
  };
  const control = () => {
    const parts = [];
    let equal = slots.size > 0;
    for (const [mode, s] of slots) {
      const all = [...s.values()].flat();
      const slotsEqual = s.size === n && all.every((c) => c === all[0]);
      const pc = [...pairs.get(mode).values()];
      const pairsEqual = pc.length === n * (n - 1) && pc.every((c) => c === pc[0]);
      equal &&= slotsEqual && pairsEqual;
      parts.push(`${mode || 'run'}: slots ${slotsEqual ? 'equal' : 'UNEQUAL'} ×${Math.min(...all)}..${Math.max(...all)}, within-round neighbors ${pairsEqual ? 'equal' : 'UNEQUAL'} ${pc.length}/${n * (n - 1)} pairs ×${Math.min(...pc)}..${Math.max(...pc)}`);
    }
    return { equal, line: `ORDER seed ${seed}${plant ? ' (ORDER_PLANT)' : ''} — ${parts.join('; ') || 'no rounds ordered'}` };
  };
  return { order, control };
};
