/**
 * **A stylesheet as text, for the server**: the part of the CSSOM the lean host's writers call (`writeRule`,
 * `writeKeyframes`, `mediaBlock`, a driver's `@supports` block), kept as rules and serialized on demand. A server
 * DOM's `<style>` has no `sheet` (vera's DOM and a parsed document alike), so the host's own writers run against
 * this one instead, and the server writes the SAME rules, under the SAME names, as the client would: the client's
 * delivery then adopts the server's `<style>` by those names and writes nothing twice.
 *
 * It parses only the rule shapes the writers insert, always with an EMPTY body: `selector{}`, `@media …{}`,
 * `@supports …{}` and `@keyframes name{from{}to{}}`; every declaration then arrives through `setProperty`, never as
 * text. A rule inserted with a body is kept verbatim. Values are stored as written (a server does not normalize), so
 * `getPropertyValue` answers the authored text.
 *
 * **It takes what an engine's `setProperty` and `insertRule` would**: a declaration whose name is a property's and whose
 * value stays inside it (`contained`, the check kinetics' own server pass makes), under a selector that closes what it opens.
 * One that holds any other isn't served (`whole`): the client adopts a served motion by its name and writes nothing of it, so
 * a motion with a part left out would stay without that part, at rest where nothing moves it.
 *
 * Plain objects and closures (CODE-PRINCIPLES §1): it emulates the platform's interface shape, not its classes.
 */
import { contained } from '../schema.js';

declare const __DEV__: boolean;

/** A rule as the writers read it back: its text, and a style block or child rules where it has them. */
export type TextRule = {
  readonly cssText: string;
  readonly style?: TextStyle;
  readonly cssRules?: TextRule[];
  readonly insertRule?: (text: string, index?: number) => number;
};

type TextStyle = {
  setProperty(property: string, value: string): void;
  getPropertyValue(property: string): string;
  removeProperty(property: string): string;
  readonly cssText: string;
};

/** A text that can't be written, as the server pass's report names it. */
type Refused = { readonly code: string; readonly args: readonly string[] };

/** What one sheet asks of a text before it is written, what it does of one that can't be, and the rules written since `whole` began. */
type Asks = {
  readonly stays: (text: string) => boolean;
  readonly refuse: (code: string, args: readonly string[]) => void;
  readonly told: Refused[];
  readonly whole: (write: () => unknown) => boolean;
  readonly added: (rules: TextRule[], rule: TextRule) => void;
};

/** A CSS property's name, a custom one included. No escape: `setProperty` reads none in a name. */
const NAME = /^(?:--|-?[a-z_\x80-\uffff])[\w\x80-\uffff-]*$/i;

/**
 * An unquoted address of plain characters, which reads the same as a `url(…)` or as any function's argument: a page that
 * allows URLs may write one, and `contained` refuses every unquoted `url(`.
 */
const PLAIN_URL = /url\([ \t]*[\w./:?&=%#~+@,-]+[ \t]*\)/gi;

/**
 * A value of plain characters, in brackets one deep at the most (`translateY(40px)`), which `contained` always takes: most of
 * a page's values, and one test where the walk makes one for each token. Not after `url`: an address is asked whole.
 *
 * Only in a server's file: Safari reads a lookbehind from 16.4 on, and before that a script with one doesn't load at all. So it stays
 * out of `schema.ts`, which the client loads.
 */
const PLAIN = /^(?:[\w.%# ,+-]|(?<![uU][rR][lL])\([\w.%# ,+-]*\))*$/;

/**
 * This sheet's questions.
 *
 * **Nothing here reaches the page being served**: every rule holds these questions, and what they reach outlives V8's young
 * collections with them. Two things did, each enough alone: a callback of the pass's that reported a refusal (what is refused is
 * kept as strings now, for the pass to take: `told`), and this function's own scope once a minifier had pasted its one caller into
 * the pass (the call there is kept one). A page of 8 motions took 19% more instructions to serve with both, and with the second
 * alone (Node 24.24, the production file, 2026-12-24).
 */
const asking = (): Asks => {
  const said = new Set<string>();
  const told: Refused[] = [];
  let since: (readonly [rules: TextRule[], rule: TextRule])[] = [];
  let refused = false;
  return {
    stays: (text) => PLAIN.test(text) || contained(text.includes('(') ? text.replace(PLAIN_URL, 'u()') : text),
    refuse(code, args) {
      refused = true;
      if (!__DEV__) return;
      const line = JSON.stringify([code, args]);
      if (said.has(line)) return;
      said.add(line);
      told.push({ code, args });
    },
    told,
    added(rules, rule) {
      since.push([rules, rule]);
    },
    whole(write) {
      since = [];
      refused = false;
      write();
      if (refused) for (const [rules, rule] of since) rules.splice(rules.indexOf(rule), 1);
      return !refused;
    },
  };
};

/** One declaration block, insertion-ordered as a browser serializes it. */
const textStyle = (asks: Asks): TextStyle => {
  const map = new Map<string, string>();
  return {
    setProperty(property, value) {
      if (!NAME.test(property) || !asks.stays(value)) return asks.refuse('motion-invalid-css', [property, value]);
      map.delete(property);
      map.set(property, value);
    },
    getPropertyValue: (property) => map.get(property) ?? '',
    removeProperty(property) {
      const was = map.get(property) ?? '';
      map.delete(property);
      return was;
    },
    get cssText() {
      return [...map].map(([property, value]) => `${property}: ${value};`).join(' ');
    },
  };
};

/** A block of declarations under a prelude: a style rule (`selector`) or one keyframe (`from`, `to`, `40%`). */
const declarations = (prelude: string, asks: Asks): TextRule => {
  const style = textStyle(asks);
  /** Of a selector, only a gate's `:where(…)` holds authored text. */
  if (prelude.includes(':where(') && !asks.stays(prelude)) asks.refuse('motion-setting-selector', ['when']);
  return {
    style,
    get cssText() {
      return `${prelude} { ${style.cssText} }`;
    },
  };
};

/** Rules that take `insertRule`: the sheet itself, and a grouping rule (`@media`, `@supports`). */
const group = (prelude: string | null, asks: Asks): TextRule & { readonly cssRules: TextRule[]; readonly insertRule: (text: string, index?: number) => number } => {
  const cssRules: TextRule[] = [];
  const body = () => cssRules.map((rule) => rule.cssText).join('\n');
  return {
    cssRules,
    insertRule(text, index = cssRules.length) {
      const rule = parse(text.trim(), asks);
      cssRules.splice(index, 0, rule);
      asks.added(cssRules, rule);
      return index;
    },
    get cssText() {
      return prelude === null ? body() : `${prelude} {\n${body()}\n}`;
    },
  };
};

/** The empty-bodied shapes the writers insert; anything else is kept as it came. */
const GROUP = /^(@(?:media|supports)\s[^{]*?)\s*\{\s*\}$/;
const KEYFRAMES = /^@keyframes\s+([^\s{]+)\s*\{((?:\s*[^{}]+\{\s*\})*)\s*\}$/;
const STOP = /([^{}]+)\{\s*\}/g;
/** A brace may stand in the selector's own strings (`[data-x="{"]`). */
const STYLE = /^([^@][^]*?)\s*\{\s*\}$/;

const parse = (text: string, asks: Asks): TextRule => {
  let match = GROUP.exec(text);
  if (match) return group(match[1]!, asks);
  match = KEYFRAMES.exec(text);
  if (match) {
    const name = match[1]!;
    const cssRules = [...match[2]!.matchAll(STOP)].map((stop) => declarations(stop[1]!.trim(), asks));
    return {
      cssRules,
      get cssText() {
        return `@keyframes ${name} { ${cssRules.map((rule) => rule.cssText).join(' ')} }`;
      },
    };
  }
  match = STYLE.exec(text);
  if (match) return declarations(match[1]!, asks);
  return { cssText: text };
};

/**
 * A new, empty text sheet; its `cssText` is the whole sheet's text. `whole(write)` keeps every rule `write` inserts, or, where
 * one of their texts can't be written, none, and answers which. `told` is, in development and once a sheet, each such text.
 */
export const textSheet = () => {
  const asks = asking();
  return Object.assign(group(null, asks), { whole: asks.whole, told: asks.told });
};
