/**
 * A selector matcher for the node view.
 *
 * **It answers, or it refuses — it never guesses.** Every query used to return `null` or an empty
 * list whatever was asked, so `this.matches('[data-open]')` was `false` on an element that plainly
 * had the attribute and a component branched the wrong way with nothing said. Replacing that with a
 * matcher that silently mishandles `:hover` would be the same defect in a new place, so anything
 * outside the grammar below throws and names itself.
 *
 * ## What it accepts
 *
 * Type, universal, class, id, every attribute operator with the `i`/`s` flag, `:not()` over one
 * compound, and all four combinators — descendant, `>`, `+`, `~`. Names are read as CSS writes them: an escape
 * (`.md\:flex`) or a letter outside ASCII is part of one, and a digit does not start one.
 *
 * ## What it refuses, and why that is two different reasons
 *
 * What every engine refuses is refused here with the engines' error: `.1a`, `[data-k=1]` (written `[data-k="1"]`), a
 * quoted value with a line break in it, a type that is not first. `tests/fixtures/selector-grammar.mjs` is the table, and
 * the engines are asked it too.
 *
 * Most other refusals need something a server does not have: user state (`:hover`, `:focus`, `:checked`),
 * layout (`:visible`), or a document (`:root`, `:target`).
 *
 * **But not all of them, and the difference used to be papered over.** `:first-child`,
 * `:last-child`, `:nth-child()`, `:only-child`, `:empty`, `:first-of-type` and `:nth-of-type()` are
 * pure structure — this DOM has everything needed to answer them — and they are refused too, because
 * this matcher does not implement them. So are `:is()`, `:where()` and `:has()`.
 *
 * Saying only "a pseudo-class needs user state, layout or a document" made that sound like a
 * property of servers rather than a limit of this file, and a reader following the rule would predict
 * `:first-child` works. Refusing is still the right behavior — it is loud, and a wrong answer would
 * not be — but the reason has to be the true one. Implementing the structural set is a **feature**,
 * not a fix, and is not being done here on the way past.
 *
 * **`:disabled` and `:enabled` are answered**: HTML's "actually disabled" is structure plus attributes, which this DOM
 * has, and a component that queries its form's disabled controls threw in a server render without them (`isDisabled`).
 *
 * `tests/ssr-selector-grammar.test.mjs` holds the boundary as a list, so a selector moving from one side
 * to the other is a decision rather than a surprise.
 */

import type { ContainerShim, ElementShim, FragmentShim } from './nodes.js';
import { PROSE } from './diagnostics.js';
import { HTML_NS, parseChunks, sayDeclined } from './nodes.js';
import { asciiLower } from './escaping.js';
import { own, quoted, ssrMisuse } from './report.js';
import { registry } from './registry.js';

/** One test of a compound against a candidate element; `scope` is the node the query started from, for `:scope`. */
type Test = (element: ElementShim, scope: ContainerShim) => boolean;

/** A parsed compound selector: its tests, and how much of the source it consumed. */
type Compound = { tests: Test[]; consumed: number };

/** A parsed complex selector or list of them, and how much of the source it consumed. */
type Complex = { steps: Step[]; consumed: number };
type List = { list: Step[][]; consumed: number };

/** One step of a complex selector: its compound's tests, and the combinator before it (`null` on the first). */
type Step = { tests: Test[]; combinator: string | null };

/**
 * **The attributes whose values an HTML selector matches case-insensitively** without an `i` flag (HTML's list, for an
 * element in the HTML namespace; an `s` flag makes the match exact again): `[lang|=EN]` matches `lang="en-US"`, and
 * `[type=CHECKBOX]` an `<input type=checkbox>`. The shim matched exactly, so those answered nothing where every engine
 * answers the element.
 */
const CASELESS_VALUES = new Set(['accept', 'accept-charset', 'align', 'alink', 'axis', 'bgcolor', 'charset', 'checked', 'clear',
  'codetype', 'color', 'compact', 'declare', 'defer', 'dir', 'direction', 'disabled', 'enctype', 'face', 'frame', 'hreflang',
  'http-equiv', 'lang', 'language', 'link', 'media', 'method', 'multiple', 'nohref', 'noresize', 'noshade', 'nowrap',
  'readonly', 'rel', 'rev', 'rules', 'scope', 'scrolling', 'selected', 'shape', 'target', 'text', 'type', 'valign',
  'valuetype', 'vlink']);
/**
 * **A CSS identifier**, which a type, a class, an id, an attribute's name and a bare value each are: it starts with a letter,
 * `_`, a character outside ASCII or an escape, after one `-` or none, or with `--`; digits only after that. `.1a`,
 * `[data-k=1]` and a lone `-` are none, and every engine refuses them.
 *
 * **An escape's digits are taken in one way only**: six, or fewer where no digit follows. A digit is also a letter of a name,
 * so any other reading would leave each escape several ways to end.
 */
const ESCAPED = String.raw`\\(?:(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{1,5}(?![0-9a-fA-F]))(?:\r\n|[ \t\n\r\f])?|[^\n\r\f0-9a-fA-F])`;
const IDENT = String.raw`(?:--|-?(?:[a-zA-Z_]|[^\0-\x7f]|${ESCAPED}))(?:[\w-]|[^\0-\x7f]|${ESCAPED})*`;
/** White space as CSS has it: JavaScript's `\s` also takes a vertical tab, which is none, and U+00A0, which is part of a name. */
const SPACE = String.raw`[ \t\n\r\f]`;
const SPACES = /^[ \t\n\r\f]*/;
/**
 * `[name op "value" i]` — every attribute operator the platform defines. A value may hold CSS escapes (`\"`, `\\`,
 * `\31 `), in quotes or bare: a quoted value used to end at its first quote, escaped or not, so `[x="a\"b"]` fell
 * through to the bare form and matched a value WITH its quotes, a wrong answer. A quoted value ends on its line, unless
 * the break is escaped; a bare one is an identifier.
 */
const ATTRIBUTE = new RegExp(String.raw`^\[${SPACE}*(${IDENT})${SPACE}*(?:([~^$*|]?=)${SPACE}*(?:"((?:[^"\\\n\r\f]|\\[\s\S])*)"|'((?:[^'\\\n\r\f]|\\[\s\S])*)'|(${IDENT}))${SPACE}*(?:([iIsS])${SPACE}*)?)?\]`);
/** A CSS escape: hex (one optional whitespace after it), a line continuation (inside a string, it is nothing), or one character as itself. */
const ESCAPE = /\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|(\r\n|[\n\r\f])|([\s\S]))/g;
const decodeEscape = (_: string, hex: string | undefined, newline: string | undefined, character: string | undefined): string => {
  if (hex === undefined) return newline === undefined ? character! : '';
  const point = parseInt(hex, 16);
  /** Zero, a surrogate or past U+10FFFF is the replacement character, as CSS says. */
  return point === 0 || (point >= 0xd800 && point <= 0xdfff) || point > 0x10ffff ? '\ufffd' : String.fromCodePoint(point);
};
const unescaped = (value: string): string => (value.includes('\\') ? value.replace(ESCAPE, decodeEscape) : value);
const NAME = new RegExp(String.raw`^(?:\*|${IDENT})`);
const CLASS = new RegExp(String.raw`^\.(${IDENT})`);
const ID = new RegExp(String.raw`^#(${IDENT})`);
/** A pseudo-class's name and, for one that takes an argument, its `(`. */
const PSEUDO = new RegExp(String.raw`^:(${IDENT})(\(?)`);

/** Why one that is no mistake is refused. */
const UNANSWERED = 'a pseudo-class needs user state, layout or a document, and a server has none';
const refuse: (selector: string, why: string) => never = (selector, why) => {
  /** A `SyntaxError` DOMException, the error every engine raises for a selector it cannot read (2026-11-23). */
  throw own(new DOMException(ssrMisuse('ssr-selector-unsupported', PROSE['ssr-selector-unsupported']!(quoted(selector), why)), 'SyntaxError'));
};

/** The elements whose own `disabled` attribute, or a disabled `fieldset` around them, disables them. */
const FIELDSET_DISABLED = new Set(['button', 'input', 'select', 'textarea', 'fieldset']);

/**
 * **A form-associated custom element**: an UPGRADED one whose definition says `static formAssociated = true` (read as
 * a property, so an inherited one counts, as an engine reads it at `define()`). The engines upgrade an element of a
 * defined tag wherever it is parsed in the document, connected or not, and never one inside a `template`'s content (or
 * a clone of it, until connected): that one matches neither `:disabled` nor `:enabled`. This DOM does not upgrade
 * parsed markup (only `createElement` constructs the class), so an element is taken as upgraded when it is an
 * instance of its definition, or when its tag is defined and no inert content holds it (`FragmentShim._inert`).
 */
const formAssociated = (element: ElementShim): boolean => {
  if (!element.localName.includes('-')) return false;
  const definition = registry.get(element.localName) as { formAssociated?: unknown } | undefined;
  if (!definition?.formAssociated) return false;
  if ((element.constructor as unknown) === definition) return true;
  for (let at = element._parent; at; at = at._parent) if ((at as FragmentShim)._inert) return false;
  return true;
};

/** A fieldset's first `legend` child, by a plain walk of its entries (no list is built per disabled ancestor). */
const firstLegend = (fieldset: ElementShim): ElementShim | null => {
  for (const entry of fieldset._entries) {
    if (typeof entry === 'string' || !(entry as { openTag?: unknown }).openTag) continue;
    const element = entry as ElementShim;
    if (element.localName === 'legend' && element._ns === HTML_NS) return element;
  }
  return null;
};

/**
 * **HTML's "actually disabled"**, for an element in the HTML namespace:
 * - `option`: its own `disabled` attribute, or its nearest `optgroup` ancestor's, within its `select`;
 * - `optgroup`: its own `disabled` attribute;
 * - `button`, `input`, `select`, `textarea`, `fieldset` and a form-associated custom element: its own `disabled`
 *   attribute, or a `fieldset[disabled]` ancestor it is not inside the FIRST `legend` child of.
 *
 * The engines are the oracle, not jsdom, which answers a fieldset-inherited control both `:disabled` and `:enabled`.
 * One case splits the engines: an `option` or `optgroup` in a `select` under `fieldset[disabled]` is `:disabled` in
 * Chromium and WebKit, and not in Firefox, which is the spec; the server follows the spec. Ancestors are the element's
 * own tree's (`elementParent` stops at a shadow root), as the spec's are.
 */
const isDisabled = (element: ElementShim): boolean => {
  if (element._ns !== HTML_NS) return false;
  const name = element.localName;
  if (name === 'option') {
    if (element.hasAttribute('disabled')) return true;
    /**
     * The NEAREST `optgroup` ancestor decides, as all three engines answer: elements between count for nothing, an
     * enabled inner `optgroup` shields it from a disabled outer one, and a `select` between them ends the walk.
     */
    for (let at = elementParent(element); at; at = elementParent(at)) {
      if (at._ns !== HTML_NS) continue;
      if (at.localName === 'optgroup') return at.hasAttribute('disabled');
      if (at.localName === 'select') return false;
    }
    return false;
  }
  if (name === 'optgroup') return element.hasAttribute('disabled');
  if (!FIELDSET_DISABLED.has(name) && !formAssociated(element)) return false;
  if (element.hasAttribute('disabled')) return true;
  for (let child = element, at = elementParent(element); at; child = at, at = elementParent(at)) {
    if (at.localName !== 'fieldset' || at._ns !== HTML_NS || !at.hasAttribute('disabled')) continue;
    /** Exempt only inside this fieldset's first `legend` child; an outer disabled fieldset is still asked. */
    if (!(child.localName === 'legend' && child._ns === HTML_NS && child === firstLegend(at))) return true;
  }
  return false;
};

/** `:enabled`: an element `:disabled` applies to (the list above) that is not disabled. Anything else matches neither. */
const isEnabled = (element: ElementShim): boolean =>
  element._ns === HTML_NS &&
  (element.localName === 'option' || element.localName === 'optgroup' || FIELDSET_DISABLED.has(element.localName) || formAssociated(element)) &&
  !isDisabled(element);

/**
 * One compound selector — `div.a#b[c=d]:not(.e)` — as a list of tests.
 * Returns the parsed compound and how much of the string it consumed.
 */
const parseCompound = (source: string, selector: string): Compound => {
  const tests: Test[] = [];
  let rest = source;
  let consumed = 0;
  /**
   * Every branch below assigns this before it is read; `refuse` throws rather than falling through. A branch
   * that measures its own length assigns `{ 0: text }`, which never carries a regex match's `index` — that is
   * what lets a regex branch's assignment narrow back to the match.
   */
  let match: RegExpExecArray | { readonly 0: string; readonly index?: undefined } | null;
  for (;;) {
    if (rest === '' || /^[ \t\n\r\f,>+~)]/.test(rest)) break;
    /** A type comes first or not at all: `[x]b` is no selector. */
    if (consumed === 0 && (match = NAME.exec(rest))) {
      const name = asciiLower(unescaped(match[0]));
      if (match[0] !== '*') tests.push((element) => element.localName === name);
    } else if ((match = CLASS.exec(rest))) {
      const wanted = unescaped(match[1]!);
      tests.push((element) => (element.getAttribute('class') ?? '').split(/[ \t\n\r\f]+/).includes(wanted));
    } else if ((match = ID.exec(rest))) {
      const wanted = unescaped(match[1]!);
      tests.push((element) => element.getAttribute('id') === wanted);
    } else if ((match = ATTRIBUTE.exec(rest))) {
      const [, written, operator, quoted, single, bare, flag] = match;
      const name = unescaped(written!);
      const wanted = unescaped(quoted ?? single ?? bare ?? '');
      const fold = flag === 'i' || flag === 'I';
      const caseless = flag === undefined && CASELESS_VALUES.has(asciiLower(name));
      tests.push((element) => {
        let actual = element.getAttribute(name);
        if (actual === null) return false;
        if (!operator) return true;
        let target = wanted;
        if (fold || (caseless && element._ns === HTML_NS)) {
          actual = asciiLower(actual);
          target = asciiLower(target);
        }
        switch (operator) {
          case '=':
            return actual === target;
          case '~=':
            return target !== '' && actual.split(/[ \t\n\r\f]+/).includes(target);
          case '|=':
            return actual === target || actual.startsWith(`${target}-`);
          case '^=':
            return target !== '' && actual.startsWith(target);
          case '$=':
            return target !== '' && actual.endsWith(target);
          case '*=':
            return target !== '' && actual.includes(target);
          default:
            return false;
        }
      });
    } else if ((match = PSEUDO.exec(rest))) {
      const name = asciiLower(unescaped(match[1]!));
      if (match[2] !== '') {
        if (name !== 'not') refuse(selector, UNANSWERED);
        const { list, consumed: inside } = parseList(rest.slice(match[0].length), selector, true);
        if (list.length !== 1 || list[0]!.length !== 1) refuse(selector, ':not() takes a single compound selector here');
        const inner = list[0]![0]!.tests;
        tests.push((element, scope) => !inner.every((test) => test(element, scope)));
        match = { 0: rest.slice(0, match[0].length + inside + 1) };
      } else if (name === 'scope') {
        /**
         * **`:scope` is the element the query started from**, which is knowable here — unlike the
         * other pseudo-classes, which need user state, layout or a document. It is what makes
         * `element.querySelector(':scope > b')` mean "a direct child", the usual reason to reach for
         * a pseudo-class in a server render at all.
         */
        tests.push((element, scope) => element === scope);
      } else if (name === 'disabled' || name === 'enabled') {
        /** Structure and attributes, which a server has: a render that queries a form's disabled controls answers. */
        tests.push(name === 'disabled' ? isDisabled : isEnabled);
      } else refuse(selector, UNANSWERED);
    } else {
      refuse(selector, 'it is not a selector this parser understands');
    }
    rest = rest.slice(match[0].length);
    consumed += match[0].length;
  }
  if (consumed === 0) refuse(selector, 'it is empty, or a part of it is');
  return { tests, consumed };
};

/** One complex selector — compounds joined by combinators — up to a `,`, a `)` or the end; matched right to left. */
const parseComplex = (source: string, selector: string): Complex => {
  const steps: Step[] = [];
  let combinator: string | null = null;
  let at = SPACES.exec(source)![0].length;
  for (;;) {
    const compound = parseCompound(source.slice(at), selector);
    steps.push({ tests: compound.tests, combinator });
    at += compound.consumed;
    const gap = SPACES.exec(source.slice(at))![0].length;
    const next = source[at + gap];
    if (next === undefined || next === ',' || next === ')') return { steps, consumed: at + gap };
    combinator = next === '>' || next === '+' || next === '~' ? next : ' ';
    at += gap;
    if (combinator !== ' ') at += 1 + SPACES.exec(source.slice(at + 1))![0].length;
  }
};

/** A list, up to the end, or up to the `)` that closes it. A comma inside quotes or brackets belongs to what holds it. */
const parseList = (source: string, selector: string, nested: boolean): List => {
  const list: Step[][] = [];
  for (let at = 0; ; at++) {
    const { steps, consumed } = parseComplex(source.slice(at), selector);
    list.push(steps);
    at += consumed;
    if (source[at] === ',') continue;
    if ((source[at] === ')') !== nested) refuse(selector, nested ? 'a bracket in it is not closed' : 'it closes a bracket it does not open');
    return { list, consumed: at };
  }
};

const cache = new Map<string, Step[][]>();
const compile = (selector: string): Step[][] => {
  if (typeof selector !== 'string') selector = `${selector}`;
  let compiled = cache.get(selector);
  if (compiled) return compiled;
  compiled = parseList(selector, selector, false).list;
  cache.set(selector, compiled);
  return compiled;
};

/** **Elements only.** A selector matches elements; text and comment nodes are not candidates. */
const childrenOf = (node: ContainerShim | null | undefined): ElementShim[] =>
  (node?._entries ?? []).filter(
    (entry) => typeof entry !== 'string' && (entry as ElementShim).openTag
  ) as ElementShim[];
const siblingsOf = (element: ElementShim): ElementShim[] => childrenOf(element._parent);
/**
 * **The parent a combinator walks to, only when it is an ELEMENT** — `parentElement`, never `parentNode`. A shadow root,
 * fragment or document above an element is not a candidate for `>` or a descendant combinator: walked onto, it was
 * tested as one, so `* > i` matched a shadow root's top-level child (the root passed `*`) and `.a b` THREW reading an
 * element property off the root. The browser's answer, measured against jsdom, is no match.
 */
const elementParent = (element: ElementShim): ElementShim | null => {
  const parent = element._parent as ElementShim | null | undefined;
  return parent?.openTag ? parent : null;
};

/** Match one complex selector against one element, walking its steps from right to left. */
const matchesComplex = (element: ElementShim, steps: Step[], scope: ContainerShim): boolean => {
  const last = steps[steps.length - 1];
  if (!last.tests.every((test) => test(element, scope))) return false;

  let current = element;
  for (let i = steps.length - 2; i >= 0; i--) {
    const step = steps[i];
    const combinator = steps[i + 1].combinator;
    const passes = (candidate: ElementShim | null | undefined): boolean | null | undefined =>
      candidate && step.tests.every((test) => test(candidate, scope));
    if (combinator === '>') {
      const parent = elementParent(current);
      if (parent === null || !passes(parent)) return false;
      current = parent;
    } else if (combinator === '+') {
      const siblings = siblingsOf(current);
      current = siblings[siblings.indexOf(current) - 1];
      if (!passes(current)) return false;
    } else if (combinator === '~') {
      const siblings = siblingsOf(current);
      const before = siblings.slice(0, siblings.indexOf(current)).reverse().find(passes);
      if (!before) return false;
      current = before;
    } else {
      let above = elementParent(current);
      while (above && !passes(above)) above = elementParent(above);
      if (!above) return false;
      current = above;
    }
  }
  return true;
};

export const matches = (element: ElementShim, selector: string, scope: ContainerShim = element): boolean =>
  compile(selector).some((steps) => matchesComplex(element, steps, scope));

/**
 * Every descendant, in document order. **Each container's markup is parsed as the walk reaches it**: a child filled by
 * `innerHTML` holds a string until something asks for its nodes, and the walk read only nodes, so every query on an
 * ancestor (`querySelector`, `getElementById`, `getElementsByTagName`, …) missed what was assigned below it while the
 * child's own query found it. A container whose markup was declined says so (`sayDeclined`), as `children` does.
 * **A template's content is not its children** in the platform (it is a separate fragment),
 * so the walk stops at an HTML `<template>`: once nested markup was parsed, `#t` inside one was found.
 */
const descendants = (node: ContainerShim, out: ElementShim[] = []): ElementShim[] => {
  sayDeclined(node);
  for (const child of childrenOf(node)) {
    out.push(child);
    if (child.localName === 'template' && child._ns === HTML_NS) continue;
    parseChunks(child);
    descendants(child, out);
  }
  return out;
};

/**
 * **Whether markup can hold an element whose id is `wanted`.** Ids compare as strings, case and all, so an element with
 * that id is written with the id's own characters — unless the markup spells them another way: a character reference
 * (`&#104;7` is `h7`), a carriage return (an attribute value's `\r\n` is read as `\n`) or a NUL (read as U+FFFD).
 * Markup holding none of those, and not the id itself, cannot hold the element.
 */
const mayHoldId = (markup: string, wanted: string): boolean =>
  markup.includes(wanted) || markup.includes('&') || markup.includes('\r') || markup.includes('\0');

/**
 * **The first descendant whose id is `wanted`, in document order — parsing only markup that can hold it.** Answering
 * `getElementById` by the general walk parsed every chunk below the query: a 50 KB article assigned as `.innerHTML`
 * cost 1.3 ms to search for an id it did not hold (median, 300 rounds, warm). A container whose unparsed markup cannot
 * hold the id (`mayHoldId`) is not parsed for it; its elements are still searched, and a later query that needs its
 * nodes parses it then. Where it is parsed, a declined chunk says so, as in the general walk.
 */
export const elementById = (node: ContainerShim, wanted: string): ElementShim | null => {
  /** A plain loop, not `some` with an arrow: the arrow would capture `wanted` on every container of every lookup. */
  let parse = node._parsed === true;
  for (let i = 0, entries = node._entries; !parse && i < entries.length; i++) {
    const entry = entries[i];
    if (typeof entry === 'string' && mayHoldId(entry, wanted)) parse = true;
  }
  if (parse) {
    parseChunks(node);
    sayDeclined(node);
  }
  for (const child of childrenOf(node)) {
    if (child.getAttribute('id') === wanted) return child;
    if (child.localName === 'template' && child._ns === HTML_NS) continue;
    const found = elementById(child, wanted);
    if (found !== null) return found;
  }
  return null;
};

/** Every descendant element, in document order — shared with the collection queries. */
export const descendantsOf = (node: ContainerShim): ElementShim[] => descendants(node);

export const querySelectorAll = (node: ContainerShim, selector: string): ElementShim[] => {
  const compiled = compile(selector);
  return descendants(node).filter((element) => compiled.some((steps) => matchesComplex(element, steps, node)));
};

export const querySelector = (node: ContainerShim, selector: string): ElementShim | null => {
  const compiled = compile(selector);
  return descendants(node).find((element) => compiled.some((steps) => matchesComplex(element, steps, node))) ?? null;
};

export const closest = (element: ElementShim, selector: string): ElementShim | null => {
  const compiled = compile(selector);
  for (let current: ElementShim | null = element; current; current = current._parent as ElementShim | null)
    if (current.localName && compiled.some((steps) => matchesComplex(current, steps, element))) return current;
  return null;
};
