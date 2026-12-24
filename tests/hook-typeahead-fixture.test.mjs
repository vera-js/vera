/**
 * **`@verajs/hooks/typeahead` keeps the shared typeahead contract** (`docs/hooks-spec/fixtures/typeahead.json`), which
 * another engine's list runs too, so typing to an item is the same in both. Runs against both builds.
 *
 * The file is held to its own rules as well: an engine with any one of them broken must fail at least one case, so a case
 * cannot be dropped, or a rule left with none, unseen.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from './dist.mjs';

const fixture = JSON.parse(readFileSync(new URL('../docs/hooks-spec/fixtures/typeahead.json', import.meta.url), 'utf8'));
const { createTypeahead } = await load('hooks/typeahead');

/** Every item the case's keys land on, `null` for no match, from an engine of the hook's shape. */
const land = (create, { items, disabled = [], at, keys, needs }) => {
  const engine = create(needs ? { [needs]: true } : {}), rows = items.map((label, i) => ({ label, disabled: disabled.includes(i) }));
  let now = 1000, active = at;
  return keys.map(({ key, after = 0 }) => {
    const to = engine.type(key, (now += after), rows, active);
    if (to >= 0) active = to;
    return to < 0 ? null : to;
  });
};
const wrong = (create) => fixture.cases.filter((c) => JSON.stringify(land(create, c)) !== JSON.stringify(c.keys.map((k) => k.lands))).map((c) => c.name);

test('every case lands where the contract says', () => {
  assert.equal(fixture.cases.length, 22);
  for (const c of fixture.cases) assert.deepEqual(land(createTypeahead, c), c.keys.map((k) => k.lands), c.name);
});

test('a space is a character inside the window, and a press outside it', () => {
  assert.equal(fixture.spaces.length, 4);
  for (const { since, is } of fixture.spaces) {
    const engine = createTypeahead();
    if (since !== null) engine.type('a', 1000, [{ label: 'Apple' }], -1);
    assert.equal(engine.warm(1000 + (since ?? 0)), is === 'character', `${since} ms`);
  }
});

/** The contract again in a few lines, with one rule broken by name. */
const broken = (rule) => ({ doubled = false } = {}) => {
  let typed = '', typedAt = -Infinity;
  const fold = (s) => (rule === 'case' ? s : s.toLowerCase());
  return {
    type: (key, now, rows, active) => {
      const window = rule === 'short' ? 450 : rule === 'long' ? 600 : fixture.windowMs;
      typed = (now - typedAt < window ? typed : '') + fold(key);
      if (rule !== 'still' || typed.length === 1) typedAt = now;
      const find = (needle, from) => {
        for (let step = from; step <= (rule === 'end' ? rows.length - 1 - active : rows.length); step++) {
          const i = (active + step) % rows.length, row = rows[i];
          if (row && (!row.disabled || rule === 'disabled') && fold(row.label).startsWith(needle)) return i;
        }
        return -1;
      };
      const one = rule !== 'join' && [...typed].every((c) => c === typed[0]);
      if (!one) return find(typed, rule === 'narrow' ? 1 : 0);
      const whole = doubled && rule !== 'doubled' && typed.length > 1 ? find(typed, 0) : -1;
      return whole >= 0 ? whole : find(typed[0], rule === 'next' ? 0 : 1);
    },
  };
};

test('each rule has a case that sees it broken (CONTROL: with none broken, every case holds)', () => {
  assert.deepEqual(wrong(broken('none')), [], 'CONTROL');
  const rules = ['short', 'long', 'still', 'next', 'end', 'narrow', 'join', 'case', 'disabled', 'doubled'];
  for (const rule of rules) assert.notDeepEqual(wrong(broken(rule)), [], `nothing sees "${rule}" broken`);
});
