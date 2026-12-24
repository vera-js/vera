/**
 * The selector grammar this DOM answers, and the two different reasons it refuses the rest.
 *
 * `select.js` states an unusual contract: *"It answers, or it refuses — it never guesses."* So there
 * are two properties, and only the first is about correctness:
 *
 * 1. **Every selector it accepts answers exactly as a real DOM does.** A selector accepted and
 *    answered wrongly is the hazard `CLAUDE.md` names — leniency server-side moves the failure to the
 *    client with the context stripped off. Measured over 240 generated selectors: no disagreement.
 * 2. **What it refuses is a list, not a rule.** Both the file and the SSR README used to explain every
 *    refusal with "a pseudo-class needs user state, layout or a document a server does not have".
 *    That is true of `:hover` and false of `:first-child`, which is pure structure and refused
 *    anyway — so a reader following the stated rule would predict it works.
 *
 * Refusing is the right behavior either way: it is loud, and a wrong answer would not be.
 * Implementing the structural set is a **feature** and is deliberately not done here. What this file
 * fixes is that the boundary is now written down as what it is — a list — so a selector crossing it is
 * a decision rather than a surprise.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { CHROMIUM_REFUSES, ENGINES_ALONE, REFUSED, TAKEN, UNANSWERED, takes } from './fixtures/selector-grammar.mjs';

const dom = new JSDOM('<!doctype html><body></body>');
const realDocument = dom.window.document;

/** The map the matcher keeps what it has read in, found by the first selector asked below: nothing else shows its size. */
let kept;
const { set } = Map.prototype;
Map.prototype.set = new Proxy(set, {
  apply(target, map, entry) {
    if (entry[0] === '.find-the-cache') kept = map;
    return Reflect.apply(target, map, entry);
  },
});
await import('@verajs/ssr');
globalThis.document.createDocumentFragment().querySelector('.find-the-cache');
Map.prototype.set = set;
const shimDocument = globalThis.document;

const MARKUP =
  '<p id="p1" class="a" data-n="1"></p><span id="s1"></span><span id="s2" class="a" data-n="12"></span><em id="e1"></em>';

const ask = (D, selector) => {
  const root = D.createElement('div');
  root.innerHTML = MARKUP;
  try {
    return [...root.querySelectorAll(selector)].map((node) => node.id).join(',');
  } catch {
    return 'REFUSED';
  }
};

/**
 * Accepted: type, universal, class, id, attributes, `:not()`, `:disabled`, `:enabled`, and all four combinators.
 * `:disabled` / `:enabled` answer nothing on this markup (it has no form control); their real cases, with the engines
 * as the oracle, are `tests/ssr-disabled.test.mjs`.
 */
const ACCEPTED = [
  '*', 'p', 'span', '.a', '#p1', '[data-n]', '[data-n="1"]', '[data-n^="1"]', '[data-n$="2"]',
  '[data-n*="1"]', '[data-n=""]', ':not(.a)', ':not(p)', 'p span', 'p > span', 'p + span', 'p ~ span',
  'span + span', 'span ~ span', 'p.a', 'span.a[data-n]', 'div p', ':not([data-n])', ':disabled', ':enabled',
  ':not(:disabled)',
];

/** Refused because a server has no user state, no layout and no document. */
const REFUSED_UNANSWERABLE = [':hover', ':focus', ':focus-within', ':target', ':root', ':checked', ':link', ':visible'];

/**
 * Refused although this DOM has everything needed to answer them. **Not** a property of servers — a
 * limit of this matcher, and the distinction the documentation used to lose.
 */
const REFUSED_ANSWERABLE = [
  ':first-child', ':last-child', ':nth-child(2)', ':only-child', ':empty', ':first-of-type',
  ':nth-of-type(1)', ':is(p, span)', ':where(p)', ':has(> em)',
];

test('every accepted selector answers exactly as a real DOM does', () => {
  const wrong = [];
  for (const selector of ACCEPTED) {
    const mine = ask(shimDocument, selector);
    const theirs = ask(realDocument, selector);
    if (mine === 'REFUSED') wrong.push(`${selector} — refused, and a real DOM answers ${JSON.stringify(theirs)}`);
    else if (mine !== theirs) wrong.push(`${selector} — shim ${JSON.stringify(mine)}, jsdom ${JSON.stringify(theirs)}`);
  }
  assert.deepEqual(wrong, [], `these are accepted and answer differently from a real DOM:\n  ${wrong.join('\n  ')}`);
});

test('`+` and `~` are distinct, not one implementation answering for both', () => {
  /**
   * A fixture with one span after the `p` cannot tell these apart, and the first version of this
   * comparison used exactly that — both matched the same element and agreed with jsdom by accident.
   */
  assert.equal(ask(shimDocument, 'p + span'), 's1', 'the adjacent combinator matched more than the next sibling');
  assert.equal(ask(shimDocument, 'p ~ span'), 's1,s2', 'the general combinator matched only the next sibling');
  assert.notEqual(ask(shimDocument, 'p + span'), ask(shimDocument, 'p ~ span'));
});

test('what is refused is refused, and never quietly answered', () => {
  const answered = [];
  for (const selector of [...REFUSED_UNANSWERABLE, ...REFUSED_ANSWERABLE])
    if (ask(shimDocument, selector) !== 'REFUSED')
      answered.push(`${selector} — answered ${JSON.stringify(ask(shimDocument, selector))} instead of refusing`);
  assert.deepEqual(answered, [], `these were answered rather than refused:\n  ${answered.join('\n  ')}`);
});

test('the answerable refusals really are answerable, so the boundary is this matcher and not the server', () => {
  /**
   * The point of the second list. If a real DOM could not answer these either, "a server cannot know"
   * would be the whole story and the documentation would have been right.
   */
  const notActuallyAnswerable = REFUSED_ANSWERABLE.filter((selector) => ask(realDocument, selector) === 'REFUSED');
  assert.deepEqual(
    notActuallyAnswerable,
    [':has(> em)'],
    'the list of "refused but answerable" selectors no longer matches what a real DOM can answer'
  );
});

/**
 * **What is a selector is what the engines say it is**: `tests/browser/selector-grammar.test.js` asks them the same rows.
 * The server took `.1a` and `[x=1]`, which every engine refuses, and refused `[x="a,b"]` and `.a\\:b`, which none does.
 */
test('the server takes and refuses what the engines do, but for what it cannot answer', () => {
  const differ = [];
  /** Each kind's answer asked of a fragment that holds nothing, and of one that holds an element. */
  for (const [rows, ofNothing, ofOne] of [[TAKEN, true, true], [UNANSWERED, true, false], [CHROMIUM_REFUSES, true, false], [REFUSED, false, false], [ENGINES_ALONE, false, false]])
    for (const selector of rows)
      for (const [filled, expected] of [[false, ofNothing], [true, ofOne]]) {
        const got = takes(shimDocument, selector, filled);
        if (got !== expected) differ.push(`${JSON.stringify(selector)} of ${filled ? 'an element' : 'nothing'}: ${got}, table ${expected}`);
      }
  assert.deepEqual(differ, []);
});

test('asked of nothing, a selector the server cannot answer finds nothing; asked of an element, it is refused by its reason', () => {
  const empty = shimDocument.createElement('div');
  assert.equal(empty.querySelector('.a:hover'), null);
  assert.equal(empty.querySelectorAll('.a:hover').length, 0);
  const refusal = (ask) => {
    try {
      return `answered ${ask()}`;
    } catch (error) {
      return `${error.name}: ${error.message}`;
    }
  };
  const root = shimDocument.createElement('div');
  root.innerHTML = MARKUP;
  /** `matches` and `closest` ask the element itself, so nothing is empty there. */
  for (const ask of [() => root.querySelector(':hover'), () => root.querySelectorAll(':hover'), () => empty.matches(':hover'), () => empty.closest(':hover')])
    assert.match(refusal(ask), /^SyntaxError: .*user state/s);
  assert.match(refusal(() => empty.querySelector(':hoverr')), /^SyntaxError: .*:hoverr is no pseudo-class known here/s);
});

test('a name with an escape or a letter outside ASCII finds its element, and a comma in quotes is part of the value', () => {
  const root = shimDocument.createElement('div');
  root.innerHTML = '<p id="one" class="md:flex 1a"></p><p id="two" class="\u00e9t\u00e9" title="a,b"></p><p id="3"></p>';
  const ids = (selector) => [...root.querySelectorAll(selector)].map((node) => node.id).join();
  for (const [selector, expected] of [['.md\\:flex', 'one'], ['.\\31 a', 'one'], ['.\u00e9t\u00e9', 'two'], ['[title="a,b"]', 'two'], ['[title="a,b"], .md\\:flex', 'one,two'], ['#\\33', '3'], [':not([title="a,b"])', 'one,3']])
    assert.equal(ids(selector), expected, selector);
});

test('a hex escape in a quoted value takes the line break after it, and an escaped line break is nothing', () => {
  const root = shimDocument.createElement('div');
  for (const [id, title] of [['one', '\nb'], ['two', 'ab']]) {
    const node = root.appendChild(shimDocument.createElement('p'));
    node.id = id;
    node.setAttribute('title', title);
  }
  const ids = (selector) => [...root.querySelectorAll(selector)].map((node) => node.id).join();
  for (const [selector, expected] of [['[title="\\a b"]', 'one'], ['[title="\\a\nb"]', 'one'], ['[title="\\a\r\nb"]', 'one'], ['[title="\\a\fb"]', 'one'], ['[title="a\\\nb"]', 'two'], ['[title="a\\\r\nb"]', 'two']])
    assert.equal(ids(selector), expected, JSON.stringify(selector));
});

test('what has been read is kept for a number of selectors, not for every one ever asked', () => {
  assert.ok(kept?.has('.find-the-cache'), 'CONTROL: this is the cache');
  const fragment = shimDocument.createDocumentFragment();
  let most = 0;
  for (let id = 0; id < 2000; id++) {
    fragment.querySelector(`[data-id="${id}"]`);
    most = Math.max(most, kept.size);
  }
  assert.equal(most, 500);
  assert.ok(kept.has('[data-id="1999"]'), 'CONTROL: the last one asked is kept');
});

/** Texts of thousands of escapes, none of them a selector: read to the end once each, in the time their length asks for. */
test('a long text of escapes is refused in no time', () => {
  const escapes = '\\aaaaaa'.repeat(2000);
  const spaced = '\\a '.repeat(4000);
  const began = performance.now();
  for (const text of [`[x=${escapes}!`, `[${escapes}!`, `[x=${spaced}!`, `.${escapes}!`, `.${'\\aaaaaa.'.repeat(2000)}!`, `:not(${escapes}!`, `:not(.${escapes}`, `:lang(${escapes}!`, `:lang(${spaced}!`, `:lang(${'a,'.repeat(4000)}!`, `:dir(${escapes}!`, `:is(${escapes}!`, `:nth-child(${'1'.repeat(14000)}!`, `:${escapes}(!`, `[x="${escapes}`])
    assert.equal(takes(shimDocument, text), false, `${text.slice(0, 12)}… of ${text.length}`);
  const took = performance.now() - began;
  assert.ok(took < 2000, `${took.toFixed()} ms`);
  assert.equal(takes(shimDocument, `[x=${escapes}]`), true, 'CONTROL: closed, it is a selector');
});

/**
 * The documentation half. Both the file and the README explained every refusal by one rule, which
 * predicted `:first-child` would work.
 */
test('the SSR README describes the boundary as a list rather than as one rule', () => {
  const readme = readFileSync(new URL('../packages/ssr/README.md', import.meta.url), 'utf8');
  assert.match(readme, /`:not\(\)` and all four\s+combinators/, 'the README no longer names what is accepted');
  assert.match(readme, /:first-child/, 'the README must name a structural pseudo-class as refused-but-answerable');
  assert.match(readme, /two different reasons/, 'the README must keep the two reasons apart');
});
