/**
 * **The server answers `:disabled` and `:enabled` as the engines do**, case by case (`tests/ssr-disabled-cases.mjs`,
 * whose answers `tests/browser/ssr-disabled-engines.test.js` re-derives on all three engines). Where the engines split,
 * the server gives the spec's answer, which the table names. A render that queried a form's disabled controls threw
 * before: the matcher refused every pseudo-class but `:scope`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { CASES, ANSWERS, JSDOM_DIFFERS, SERVER_DECLINES, SERVER_DIVERGES, answer, expected } from './ssr-disabled-cases.mjs';

await import('@verajs/ssr');

test('every case answers as the engines do, and as the spec does where they split', () => {
  assert.equal(CASES.length, ANSWERS.length, 'CONTROL: one recorded answer per case');
  assert.equal(CASES.length, 47, 'the case count (a row added or lost is a decision, not an accident)');
  const wrong = [];
  CASES.forEach((c, i) => {
    const got = answer(globalThis, c);
    const want = i in SERVER_DECLINES ? 'MISSING' : i in SERVER_DIVERGES ? SERVER_DIVERGES[i] : expected(i);
    if (got !== want) wrong.push(`row ${i}: server ${got}, expected ${want} (Cr Fx Wk ${ANSWERS[i].join(' ')})  ${c[1]}  ${c[0]}`);
  });
  assert.deepEqual(wrong, [], `the server answers differently:\n  ${wrong.join('\n  ')}`);
});

test('each named divergence still is one: the engines agree on another answer than the server gives', () => {
  for (const [i, server] of Object.entries(SERVER_DIVERGES)) {
    const [cr, fx, wk] = ANSWERS[i];
    assert.ok(cr === fx && fx === wk, `row ${i}: the engines no longer agree (${cr} ${fx} ${wk}); re-read the divergence`);
    assert.notEqual(cr, server, `row ${i}: the engines now answer ${cr}, as the server does; drop it from SERVER_DIVERGES`);
  }
  assert.equal(Object.keys(SERVER_DIVERGES).length, 1, 'the divergence count (row 44, the define order on a detached parse)');
});

test('a selector naming neither pseudo-class is not changed by them, and a longer name is not read as one', () => {
  document.body.innerHTML = '<fieldset disabled><button id="b">b</button></fieldset>';
  assert.equal(document.body.querySelector('fieldset button')?.id, 'b', 'CONTROL: the plain selector finds the control');
  assert.equal(document.body.querySelector('button:disabled')?.id, 'b');
  assert.equal(document.body.querySelector('button:enabled'), null);
  assert.equal(document.body.querySelector(':not(:disabled)'), null, 'the fieldset and its button are both disabled');
  assert.throws(() => document.body.querySelector('button:disabled-ish'), { name: 'SyntaxError' }, 'an unknown pseudo-class still throws');
  assert.equal(document.body.querySelector('BUTTON:DISABLED')?.id, 'b', 'pseudo-class names are ASCII case-insensitive');
});

test('the rows the server cannot parse, built with createElement, answer as the engines do', () => {
  /** `[outer disabled, inner disabled, inside a select]` → the row it mirrors. */
  const build = (outer, inner, select) => {
    const make = (tag, disabled) => {
      const element = document.createElement(tag);
      if (disabled) element.setAttribute('disabled', '');
      return element;
    };
    const option = make('option', false);
    const inside = make('optgroup', inner);
    inside.append(option);
    const top = select ? make('select', false) : make('optgroup', outer);
    top.append(inside);
    document.body.replaceChildren(top);
    return `${option.matches(':disabled') ? 'D' : '-'}${option.matches(':enabled') ? 'E' : '-'}`;
  };
  assert.equal(build(true, false, false), expected(38), 'row 38: an enabled inner optgroup shields the option');
  assert.equal(build(false, true, false), expected(39), 'row 39: the nearest optgroup is disabled');
  assert.equal(build(false, true, true), expected(24), 'row 24: an option under a disabled optgroup in a select');
});

test('jsdom differs from the engines on exactly the rows named, so it is the net here and never the oracle', () => {
  const { window } = new JSDOM('<!doctype html><body></body>');
  const differ = CASES.map((c, i) => (answer(window, c) === expected(i) ? -1 : i)).filter((i) => i >= 0);
  assert.ok(differ.length > 0, 'CONTROL: jsdom answers some row otherwise (a run comparing nothing would read 0)');
  assert.deepEqual(differ, Object.values(JSDOM_DIFFERS).flat().sort((a, b) => a - b),
    'jsdom changed its answers: re-read JSDOM_DIFFERS (a row it now answers as the engines do leaves the list)');
});
