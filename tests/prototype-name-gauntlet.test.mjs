/**
 * **EVERY LOOKUP OF AN AUTHORED NAME, AGAINST EVERY `Object.prototype` MEMBER.**
 *
 * This class of defect recurred four times in one day, in four unrelated files: `@route.query`'s
 * carrier, motion's `SHIPPED_PACK_KEYS`, `EDGES`/`AXIS`, and the expression tier's `PURE`. Each was
 * the same shape — a plain object used as a lookup table for a name a page author or a visitor
 * chooses — and each was found by someone reading a different file. So the rule gets a test rather
 * than four comments.
 *
 * **The names come from the runtime, not a hand-written list.** `Object.getOwnPropertyNames(
 * Object.prototype)` is what the engine actually inherits, so a future engine adding a member is
 * covered without anyone remembering to add it here.
 *
 * **Each lookup carries a REGISTERED-name control**, asserted first. Without it a table that had
 * stopped answering for anything would satisfy every "behaves like an unknown name" assertion in
 * the file — the vacuity this suite exists to prevent, in the suite meant to prevent it.
 *
 * **The bar is per-lookup, and stating it as one rule was wrong.** The first draft demanded that a
 * prototype name get exactly the same answer as an unknown one, and that failed honestly:
 * `__proto__` is refused by the value grammar's forbidden-key screen BEFORE any registry is
 * consulted, which is stronger than `motion-no-such-key`. A uniform bar would have argued the
 * stronger refusal away. So:
 *
 *   - a REGISTRY lookup must never answer BETTER than it does for an unknown name — never accept,
 *     and never give a bespoke code like `motion-pack-unwired` that says the name meant something;
 *   - a CALL name must refuse exactly as an unregistered one does, because anything else is a
 *     dispatch;
 *   - a URL PARAMETER is data, so a walkable name must read back its own value, and the three
 *     spellings the grammar refuses as path segments must stay unreadable.
 *
 * Treating "unknown" as a special case is how `motion-pack-unwired` came to be reported for
 * `constructor`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { presetResolver } from './motion-presets.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/list' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'getComputedStyle', 'location', 'history', 'PopStateEvent',
  'URLSearchParams']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const doc = dom.window.document;

/** What the engine actually inherits — not a list someone has to remember to extend. */
const PROTOTYPE_NAMES = Object.getOwnPropertyNames(Object.prototype);

/** An ordinary unknown name. Every prototype name must be answered exactly like this one. */
const UNKNOWN = 'zzbogusname';

const { parseMotion, registerVocabulary, MOTION_ATTR } = await load('motion/internal');
registerVocabulary([presetResolver]);

/** Motion's answer for one attribute value: its refusal codes, or what it accepted. */
const motion = (raw) => {
  const el = doc.createElement('div');
  for (let i = 0; i < 2; i++) {
    const child = doc.createElement('span');
    child.setAttribute(MOTION_ATTR, "{ keyframes: { opacity: '0, 1' } }");
    el.appendChild(child);
  }
  const dropped = [];
  const parsed = parseMotion(el, raw, { dropped });
  const codes = [...(parsed?.rejected ?? []), ...dropped.flatMap((d) => d.rejected ?? [])]
    .map((r) => r.code);
  return codes.length ? [...new Set(codes)].sort().join(',') : `accepted:${JSON.stringify(parsed?.settings ?? {})}`;
};

const KEYFRAMES = "keyframes: { opacity: '0, 1' }";

/**
 * One lookup: how to phrase a name, and a name that IS registered.
 *
 * The registered case proves the lookup still answers; the prototype cases prove it does not answer
 * for names nobody registered.
 */
const MOTION_LOOKUPS = [
  { what: 'a keyframes property name', ask: (n) => `{ keyframes: { ${n}: '0, 1' } }`, known: 'opacity' },
  { what: 'a top-level setting name', ask: (n) => `{ ${KEYFRAMES}, ${n}: 1 }`, known: 'play' },
  { what: 'a scroll token', ask: (n) => `{ ${KEYFRAMES}, scroll: '${n}' }`, known: 'top' },
  { what: 'a preset name', ask: (n) => n, known: 'fade-up' },
  { what: 'an easing name', ask: (n) => `{ ${KEYFRAMES}, ease: '${n}' }`, known: 'ease-out' },
];

for (const { what, ask, known } of MOTION_LOOKUPS) {
  test(`PROTOTYPE NAMES: ${what} answers like any unknown name`, () => {
    /** CONTROL FIRST: the lookup works at all. */
    const registered = motion(ask(known));
    const unknown = motion(ask(UNKNOWN));
    assert.notEqual(registered, unknown,
      `the control is vacuous — "${known}" and "${UNKNOWN}" got the same answer, so this lookup answers for nothing`);

    for (const name of PROTOTYPE_NAMES) {
      const answer = motion(ask(name));
      /**
       * **The bar is "never answered BETTER than an unknown name", not "identically".** A prototype
       * name may be refused EARLIER and more strictly — `__proto__` is refused by the value
       * grammar's forbidden-key screen before the registry is consulted, which is a stronger
       * guarantee than `motion-no-such-key`, and demanding sameness would have argued that stronger
       * refusal away. What must never happen is acceptance, or a bespoke code like
       * `motion-pack-unwired` that says the name meant something.
       */
      if (answer === unknown) continue;
      assert.ok(!answer.startsWith('accepted'),
        `"${name}" was ACCEPTED where "${UNKNOWN}" was refused`);
      assert.ok(!answer.includes('pack-unwired'),
        `"${name}" was read as a pack — a name nobody registered is not a special case`);
    }
  });
}

/* ── the expression tier: the lookup that ends in a CALL ──────────────────────────────────── */

const { wireDirectives, interactions, expressions, settled, rejections } = await load('directives');
wireDirectives([expressions, interactions]);

const evaluate = async (source) => {
  const before = rejections().length;
  const host = doc.createElement('div');
  host.innerHTML = `<b data-vd-text="${source.replace(/"/g, '&quot;')}"></b>`;
  doc.body.appendChild(host);
  await settled();
  const text = host.querySelector('b').textContent;
  const codes = [...new Set(rejections().slice(before).map((r) => r.code))].sort();
  host.remove();
  await settled();
  return codes.length ? codes.join(',') : `value:${JSON.stringify(text)}`;
};

test('PROTOTYPE NAMES: an expression CALL name answers like any unknown name', async () => {
  /**
   * The worst of the four, because a wrong answer here is a DISPATCH rather than a wrong
   * diagnostic. Measured before the fix: `constructor(1)` returned `"1"` — it called `Object` —
   * `toString(1)` returned `"[object Undefined]"`, and `valueOf(1)` ran and threw.
   *
   * The dispatch is detached (`fn(...)`, not `PURE[word](...)`), so `this` was `undefined` and the
   * `__defineGetter__` family threw before installing anything. That is why this was a broken
   * contract rather than a sandbox escape — and it is not a reason to rely on it.
   */
  assert.equal(await evaluate('abs(-2)'), 'value:"2"', 'CONTROL: a registered pure function still runs');
  const unknown = await evaluate(`${UNKNOWN}(1)`);
  assert.equal(unknown, 'unknown-action', 'CONTROL: an unregistered name refuses');

  for (const name of PROTOTYPE_NAMES) {
    assert.equal(await evaluate(`${name}(1)`), unknown,
      `"${name}(…)" must refuse exactly like "${UNKNOWN}(…)" — never dispatch`);
  }
});

/* ── the URL, where the names are a VISITOR's to choose ───────────────────────────────────── */

const { query } = await load('directives');
wireDirectives([query]);

test('PROTOTYPE NAMES: a URL query parameter is data, never a prototype member', async () => {
  /**
   * The only one of these whose names an UNTRUSTED party chooses. Before the carrier lost its
   * prototype, `?toString=a` put a native function into `@route.query` and a `data-vd-text` binding
   * RENDERED its source into the page.
   *
   * **Two bars, because the grammar already refuses some of these spellings as PATH SEGMENTS.**
   * A name that can be walked must read back as exactly the string the link carried — it is DATA,
   * not an unknown key. A name the grammar refuses (`__proto__`, `constructor`, `prototype`) cannot
   * be read at all, which is the stronger answer; asserting it reads back would be asserting that
   * the refusal is gone.
   */
  const read = async (name) => {
    dom.window.history.replaceState({}, '', `/list?${encodeURIComponent(name)}=sentinel`);
    const host = doc.createElement('div');
    host.innerHTML = `<div data-vd-route></div><b data-vd-text="@route.query.${name}"></b>`;
    doc.body.appendChild(host);
    await settled();
    const text = host.querySelector('b').textContent;
    host.remove();
    await settled();
    return text;
  };

  assert.equal(await read('tab'), 'sentinel', 'CONTROL: an ordinary parameter reads back');

  /** The spellings the expression grammar refuses to walk, whatever the carrier holds. */
  const UNWALKABLE = new Set(['__proto__', 'constructor', 'prototype']);

  let walked = 0;
  for (const name of PROTOTYPE_NAMES) {
    if (UNWALKABLE.has(name)) {
      assert.equal(await read(name), '', `"${name}" must stay unreadable as a path segment`);
      continue;
    }
    walked++;
    assert.equal(await read(name), 'sentinel',
      `?${name}=sentinel must read back as its own value, not as ${name} from the prototype`);
  }
  /** The walked set must not be empty, or the loop above proved nothing about data. */
  assert.ok(walked > 5, `only ${walked} names were actually readable — the bar below is vacuous`);
});
