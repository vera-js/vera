/**
 * **A diagnostics table as published entries**, what `scripts/sync-diagnostics.mjs` writes into each package's
 * `diagnostics.json`. Its own module, so a test reads the tables through it from source, with nothing built.
 *
 * Placeholders come from the entry functions' own parameter names — calling
 * `(key) => [\`"${key}" was not declared…\`]` with the string `{key}` yields
 * `"{key}" was not declared…`, so the published sentence documents its own interpolation without a
 * second format to keep in step.
 */

/**
 * A wording other than the entry's own, said when the parameters in `without` are empty.
 *
 * @typedef {{ without: string[], message: string, fix?: string }} Wording
 * @typedef {{ code: string, params: string[], message: string, fix?: string, others?: Wording[] }} Entry
 */

/** The parameter names, so a published sentence carries `{key}` where the console carries a value. */
const paramsOf = (fn) => {
  const source = fn.toString();
  const head = source.slice(source.indexOf('(') + 1, source.indexOf(')'));
  return head.split(',').map((p) => p.split(':')[0].trim().replace(/\?$/, '')).filter(Boolean);
};

/** What `fn` says with every parameter given except those in `without`; undefined where it cannot do without them. */
const said = (fn, params, without = []) => {
  try {
    const [message, fix] = fn(...params.map((p) => (without.includes(p) ? undefined : `{${p}}`)));
    return { message, ...(fix ? { fix } : {}) };
  } catch (error) {
    if (without.length) return undefined;
    throw error;
  }
};

const undefinedsIn = ({ message, fix = '' }) => `${message} ${fix}`.split('undefined').length;

/** Whether `text` is `full`, or `full` less one stretch that held an omitted parameter's placeholder. */
const cutFrom = (full, text, without) => {
  if (text === full) return true;
  for (let at = 0; at <= text.length; at++) {
    const cut = full.slice(at, full.length - (text.length - at));
    if (full.startsWith(text.slice(0, at)) && full.endsWith(text.slice(at)) && without.some((p) => cut.includes(`{${p}}`))) return true;
  }
  return false;
};

/** Every non-empty choice of `params`, smallest first, so a wording is listed under the fewest that bring it about. */
const choicesOf = (params) =>
  params
    .reduce((choices, p) => [...choices, ...choices.map((choice) => [...choice, p])], [[]])
    .slice(1)
    .sort((a, b) => a.length - b.length);

/**
 * The wordings `fn` has besides the full one. The types are gone by the time this runs (Node strips them, an optional
 * parameter's `?` too), so nothing says which parameters may be left out: each choice is left out in turn, and the
 * result counts only if it says something of its own. It does not where the parameter was simply needed (it throws, or
 * prints `undefined`), nor where it is a wording already known less the stretch that held the parameter
 * (`could not parse "{raw}": {detail}.` → `could not parse "{raw}".`), which tells a reader nothing more.
 *
 * A wording chosen by a parameter's VALUE (`option === 'routes'`) is not found: no value is guessed.
 */
const othersOf = (fn, params, full) => {
  const known = [full];
  const others = [];
  for (const without of choicesOf(params)) {
    const wording = said(fn, params, without);
    if (!wording || undefinedsIn(wording) > undefinedsIn(full)) continue;
    if (known.some(({ message, fix = '' }) => cutFrom(message, wording.message, without) && cutFrom(fix, wording.fix ?? '', without))) continue;
    known.push(wording);
    others.push({ without, ...wording });
  }
  return others;
};

/**
 * A table as published entries — every package's the same way, so a docs page reads one shape.
 *
 * @param {Record<string, (...args: string[]) => readonly [string, string?]>} table
 * @returns {Entry[]}
 */
export const entriesOf = (table) =>
  Object.keys(table).sort().map((code) => {
    const params = paramsOf(table[code]);
    const full = said(table[code], params);
    const others = othersOf(table[code], params, full);
    return { code, params, ...full, ...(others.length ? { others } : {}) };
  });
