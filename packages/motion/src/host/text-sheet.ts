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
 * `getPropertyValue` answers the authored text, and the authored-value checks are the ones that hold on the server.
 *
 * Plain objects and closures (CODE-PRINCIPLES §1): it emulates the platform's interface shape, not its classes.
 */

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

/** One declaration block, insertion-ordered as a browser serializes it. */
const textStyle = (): TextStyle => {
  const map = new Map<string, string>();
  return {
    setProperty(property, value) {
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
const declarations = (prelude: string): TextRule => {
  const style = textStyle();
  return {
    style,
    get cssText() {
      return `${prelude} { ${style.cssText} }`;
    },
  };
};

/** Rules that take `insertRule`: the sheet itself, and a grouping rule (`@media`, `@supports`). */
const group = (prelude: string | null): TextRule & { readonly cssRules: TextRule[]; readonly insertRule: (text: string, index?: number) => number } => {
  const cssRules: TextRule[] = [];
  const body = () => cssRules.map((rule) => rule.cssText).join('\n');
  return {
    cssRules,
    insertRule(text, index = cssRules.length) {
      cssRules.splice(index, 0, parse(text.trim()));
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
const STYLE = /^([^{}@][^{}]*?)\s*\{\s*\}$/;

const parse = (text: string): TextRule => {
  let match = GROUP.exec(text);
  if (match) return group(match[1]!);
  match = KEYFRAMES.exec(text);
  if (match) {
    const name = match[1]!;
    const cssRules = [...match[2]!.matchAll(STOP)].map((stop) => declarations(stop[1]!.trim()));
    return {
      cssRules,
      get cssText() {
        return `@keyframes ${name} { ${cssRules.map((rule) => rule.cssText).join(' ')} }`;
      },
    };
  }
  match = STYLE.exec(text);
  if (match) return declarations(match[1]!);
  return { cssText: text };
};

/** A new, empty text sheet; its `cssText` is the whole sheet's text. */
export const textSheet = () => group(null);
