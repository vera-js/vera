/**
 * The element properties that are a *view of an attribute* — `dataset`, `style`, `classList`, `part`.
 *
 * Each returns an object whose every write goes through to the attribute it reflects, because a
 * plain object would accept `this.dataset.x = 'y'` and lose it. Shared from here rather than written
 * per class: `classList` and `part` are one token list over two attribute names, and having them as
 * two copies is how the shims drifted apart the first time.
 */

import { asciiLower, CSS_ESCAPE } from './escaping.js';
import type { ElementShim } from './nodes.js';

/** One declaration of a `style` attribute, by property name: its value and whether it was `!important`. */
type Declaration = { value: string; priority: string };

/**
 * `element.style` as this DOM answers it: `cssText`, the declaration count, the CSSOM methods, and every
 * property by name — camel-cased or custom — read as its value or `''`.
 */
type StyleView = {
  cssText: string;
  readonly length: number;
  setProperty(name: unknown, value: unknown, priority?: unknown): void;
  removeProperty(name: unknown): string;
  getPropertyValue(name: unknown): string;
  getPropertyPriority(name: unknown): string;
  item(index: number): string;
  [property: string]: unknown;
};

/** `backgroundColor` -> `background-color`, for the `style` and `dataset` views below. */
const dashed = (name: string): string => name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

/**
 * The attribute a `dataset` key names, or `null` for a key no attribute can produce (2026-11-23): a hyphen followed by
 * a lowercase letter (`'a-b'`) has no camel-cased spelling, so every engine reads it as absent, deletes nothing and
 * refuses to set it with a `SyntaxError`.
 */
const dataName = (key: PropertyKey): string | null => {
  const name = String(key);
  return /-[a-z]/.test(name) ? null : `data-${dashed(name)}`;
};

/**
 * `dataset` and `style` are **views over an attribute**, not stores of their own: an assignment that
 * does not reach the markup is an assignment the server loses. Written as proxies over the element
 * so `this.dataset.userId = '7'` and `this.style.color = 'red'` end up in the tag, which is what
 * they do in a browser.
 */
export const datasetView = (element: ElementShim): Record<string, string | undefined> =>
  new Proxy(
    {},
    {
      get: (_, key) => {
        const name = dataName(key);
        return name === null ? undefined : (element.getAttribute(name) ?? undefined);
      },
      set: (_, key, value) => {
        const name = dataName(key);
        if (name === null)
          throw new DOMException(`Failed to set a named property '${String(key)}' on 'DOMStringMap': '${String(key)}' is not a valid property name.`, 'SyntaxError');
        element.setAttribute(name, value);
        return true;
      },
      deleteProperty: (_, key) => {
        const name = dataName(key);
        if (name !== null) element.removeAttribute(name);
        return true;
      },
      has: (_, key) => {
        const name = dataName(key);
        return name !== null && element.hasAttribute(name);
      },
    }
  );

/**
 * A `DOMTokenList` over a space-separated attribute — `class` for `classList`, `part` for `part`.
 *
 * Shared because they are the same thing: `classList` was written first and `part` would have been
 * a second copy of it, which is how `ElementShim` and `ShadowRootShim` came to disagree.
 */
export const tokenListView = (element: ElementShim, attribute: string) => {
  const tokens = (): string[] => (element.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean);
  /**
   * **Emptying an attribute is not removing it.** A browser leaves `class=""` behind when the last
   * token goes, and only leaves the attribute absent when it was never there to begin with. Removing
   * it outright made the server's markup differ from the client's for an element that had ever
   * carried a class, which is the whole class of difference this package exists not to produce.
   */
  const write = (list: string[]): void => {
    if (list.length) element.setAttribute(attribute, list.join(' '));
    else if (element.hasAttribute(attribute)) element.setAttribute(attribute, '');
  };
  /**
   * A token has to be a token. A browser throws on an empty string and on one containing whitespace,
   * with those two names, and it is worth throwing here for the same reason `connectedCallback` is
   * refused when it is `async`: code that cannot work in the browser should not quietly work here.
   */
  const check = (...names: string[]): void => {
    for (const name of names) {
      if (name === '') throw new DOMException('The token provided must not be empty.', 'SyntaxError');
      if (/\s/.test(String(name)))
        throw new DOMException(
          `The token provided ('${name}') contains HTML space characters, which are not valid in tokens.`,
          'InvalidCharacterError'
        );
    }
  };
  const list = {
    add: (...names: string[]): void => {
      check(...names);
      const current = tokens();
      for (const name of names) if (!current.includes(name)) current.push(name);
      write(current);
    },
    remove: (...names: string[]): void => {
      check(...names);
      write(tokens().filter((token) => !names.includes(token)));
    },
    toggle: (name: string, force?: boolean): boolean => {
      check(name);
      const current = tokens();
      const wanted = force ?? !current.includes(name);
      write(
        wanted ? [...current.filter((token) => token !== name), name] : current.filter((token) => token !== name)
      );
      return wanted;
    },
    /** Replaces in place, and answers `false` without writing when the old token is not there. */
    replace: (oldToken: string, newToken: string): boolean => {
      check(oldToken, newToken);
      const current = tokens();
      const at = current.indexOf(oldToken);
      if (at === -1) return false;
      current[at] = newToken;
      write(current.filter((token, index) => current.indexOf(token) === index));
      return true;
    },
    contains: (name: string): boolean => tokens().includes(name),
    /**
     * `supports` throws for these two lists in every engine — `class` and `part` define no supported
     * tokens, and the spec says a `DOMTokenList` with none raises `TypeError`. Present and throwing
     * is the accurate shim; absent would be a `TypeError` too, but the wrong one.
     */
    supports: (): never => {
      throw new TypeError('supports() is not applicable to this attribute.');
    },
    item: (index: number): string | null => tokens()[index] ?? null,
    forEach: (callback: (token: string, index: number, list: string[]) => void, thisArg?: unknown): void =>
      tokens().forEach(callback, thisArg),
    keys: (): ArrayIterator<number> => tokens().keys(),
    values: (): ArrayIterator<string> => tokens().values(),
    entries: (): ArrayIterator<[number, string]> => tokens().entries(),
    /** `String(el.classList)` is the attribute's value, not `[object Object]`. */
    toString: (): string => element.getAttribute(attribute) ?? '',
    get value(): string {
      return element.getAttribute(attribute) ?? '';
    },
    set value(text: unknown) {
      element.setAttribute(attribute, String(text));
    },
    get length(): number {
      return tokens().length;
    },
    [Symbol.iterator]: (): ArrayIterator<string> => tokens()[Symbol.iterator](),
  };
  /** `list[0]` is indexed access on a real `DOMTokenList`, which a plain object cannot answer. */
  return new Proxy(list, {
    get: (target, key, receiver) =>
      typeof key === 'string' && /^\d+$/.test(key) ? tokens()[Number(key)] : Reflect.get(target, key, receiver),
    has: (target, key) => (typeof key === 'string' && /^\d+$/.test(key) ? Number(key) < tokens().length : key in target),
  });
};

/** What a string holds: an escape, an escaped line break (CR LF is one), or any character but its quote, a `\` and a line break. */
const HELD = (quote: string): string => String.raw`(?:[^${quote}\\\n\r\f]|${CSS_ESCAPE}|\\(?:\r\n|[\n\r\f]))*`;
/**
 * The pieces a style is read in: a comment, `<!--`, a string (its closing quote captured), a name with the `(` after it (captured; a `#` or
 * `@` before it included; U+0000 is a name's, as U+FFFD), or one character. A string ends at its quote or before a line break; a comment never closed takes the rest.
 */
const PIECE = new RegExp(
  String.raw`\/\*[^]*?(?:\*\/|$)|<!--|"${HELD('"')}("?)|'${HELD("'")}('?)|[#@]?(?:[\w-]|[^\x01-\x7f]|${CSS_ESCAPE})+(\()?|[^]`,
  'g'
);
/** After `url(`: whether a quote follows, which makes it a function like any other. */
const QUOTED = /[ \t\n\r\f]*["']/y;
/** The text of an unquoted `url(`, to the first `)` that is not escaped, and one that a browser takes: no quote, `(` or white space in it. */
const ADDRESS = /(?:[^)\\]|\\[^])*\)?/y;
const PLAIN_ADDRESS = new RegExp(String.raw`^[ \t\n\r\f]*(?:[^"'()\\\0-\x20\x7f]|${CSS_ESCAPE})*[ \t\n\r\f]*\)$`);
const CLOSES: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };
/** A style with none of these is words alone, and only a `;` or a `!` can mean anything in it. */
const SIGNS = /["'()[\]{}\\/]/;

type Reading = { sound: string[]; whole: boolean };
/**
 * `readStyle`, piece by piece: for a text with an escape, a comment, a square bracket, a brace, a string that is not plain, or an
 * address without quotes. The usual text has none of them, and pieces take two to three times as long.
 */
const readPieces = (text: string): Reading => {
  const sound: string[] = [];
  let start = 0;
  let broken = false;
  let marked = false;
  const open: string[] = [];
  PIECE.lastIndex = 0;
  for (let hit = PIECE.exec(text); hit; hit = PIECE.exec(text)) {
    const piece = hit[0];
    const first = piece[0]!;
    if (piece.length === 1 && first in CLOSES) {
      open.push(CLOSES[first]!);
      if (first === '{') marked = true;
    } else if (first === ')' || first === ']' || first === '}') {
      if (open[open.length - 1] === first) open.pop();
      else broken = true;
    } else if (first === '"' || first === "'") {
      if (!hit[1] && !hit[2]) broken = true;
    } else if (first === '/' && piece.length > 1) {
      if (piece.length < 4 || !piece.endsWith('*/')) broken = true;
    } else if (piece === '\\') broken = true;
    else if (open.length === 0 && (first === '!' || piece === '<!--')) marked = true;
    else if (open.length === 0 && first === ';') {
      if (!broken) sound.push(text.slice(start, hit.index));
      start = hit.index + 1;
      broken = false;
      marked = true;
    } else if (hit[3]) {
      const at = PIECE.lastIndex;
      QUOTED.lastIndex = at;
      if (/^url\($/i.test(piece) && !QUOTED.test(text)) {
        ADDRESS.lastIndex = at;
        const address = ADDRESS.exec(text)![0];
        if (!PLAIN_ADDRESS.test(address)) broken = true;
        PIECE.lastIndex = at + address.length;
      } else {
        /** A name with an escape, or one that only ends in `url`, is a `url(` to one reading and not to another. */
        if (piece.includes('\\') || (/url\($/i.test(piece) && !/^(?:url|--[\w-]+)\($/i.test(piece))) broken = true;
        open.push(')');
      }
    }
  }
  if (!broken && open.length === 0) sound.push(text.slice(start));
  return { sound, whole: !marked && sound.length === 1 };
};

/**
 * **A style's text, read as CSS reads it, and split at the semicolons that separate declarations**: one in a string, a comment, a
 * bracket or an unquoted `url(…)` separates nothing (`background: url("data:image/svg+xml;base64,…")` is one declaration).
 *
 * `sound` holds the declarations with nothing broken in them: not closed, closed twice, or read differently by engines. `whole`
 * says that the text is one of them, with no `!` outside brackets and no brace. One reading for both callers: a value is checked by
 * it before it is written, and the attribute is split by it after.
 */
const readStyle = (text: string): Reading => {
  const sound: string[] = [];
  let start = 0;
  let broken = false;
  let marked = false;
  let depth = 0;
  for (let at = 0; at < text.length; at++) {
    /** A small letter, a digit, `-` or `.`: most of any text, and never a sign. */
    const code = text.charCodeAt(at);
    if ((code > 96 && code < 123) || (code > 44 && code < 58 && code !== 47)) continue;
    const ch = text[at];
    if (ch === '(') {
      /** With a quote after it and no name before it `url(` is a function like any other; else it is read piece by piece. */
      if (text[at - 1] === 'l' || text[at - 1] === 'L') {
        const near = text.slice(Math.max(0, at - 4), at + 2);
        if (/url\(/i.test(near) && !/(?:^|[ :,])url\(["']$/i.test(near)) return readPieces(text);
      }
      depth++;
    } else if (ch === ')') {
      if (depth > 0) depth--;
      else broken = true;
    } else if (ch === '"' || ch === "'") {
      const end = text.indexOf(ch, at + 1);
      if (end === -1 || /[\\\n\r\f]/.test(text.slice(at + 1, end))) return readPieces(text);
      at = end;
    } else if (ch === '\\' || ch === '[' || ch === ']' || ch === '{' || ch === '}' || (ch === '/' && text[at + 1] === '*')) return readPieces(text);
    else if (depth === 0 && ch === '!') marked = true;
    else if (depth === 0 && ch === ';') {
      if (!broken) sound.push(text.slice(start, at));
      start = at + 1;
      broken = false;
      marked = true;
    }
  }
  if (!broken && depth === 0) sound.push(text.slice(start));
  return { sound, whole: !marked && sound.length === 1 };
};

/**
 * The declarations in a `style` attribute. One that is broken is left out, as a browser leaves it out of `style`: written back with
 * others after it, it would take them in. One left open at the end of the attribute, which a browser closes there, goes too.
 */
const declarations = (text: string): string[] => (SIGNS.test(text) ? readStyle(text).sound : text.split(';'));

/**
 * **A value a browser refuses whole when it is set as ONE property** (`setProperty`, `style.color = …`): the server then
 * sets nothing, as the browser does.
 *
 * Refused: a `;` or `!` outside brackets (a second declaration, or a priority, which is its own argument), any `{` or `}`,
 * and whatever is broken (`readStyle`). A browser closes a quote, a comment or a bracket left open at the end of a value and
 * keeps it, so the server is stricter there than an engine, on purpose: in the attribute it would run into the next
 * declaration. A `{}` block in a custom property, which engines accept, is refused here too (the same reason).
 */
const refusedValue = (value: string): boolean => (SIGNS.test(value) ? !readStyle(value).whole : value.includes(';') || value.includes('!'));

/** Whether a `\` stands before `at` that no `\` before it escapes. */
const escapes = (text: string, at: number): boolean => {
  let from = at;
  while (text[from - 1] === '\\') from--;
  return (at - from) % 2 === 1;
};
/** A value without the white space around it; one that a `\` escapes at its end is a character of a name, and stays. */
const trimmed = (value: string): string => {
  const text = value.trim();
  return escapes(text, text.length) ? text + (value.trimStart()[text.length] ?? '') : text;
};
const IMPORTANT = /!\s*important$/i;

/**
 * **A property name that can be written into the attribute**: a custom property (`--` then name characters) or a
 * standard one, dashed (letters, digits and `-`, an optional leading `-` for a vendor prefix). Anything else, a `:`,
 * `;`, space, quote or brace among them, is no property a browser would set, and written as `${name}: …` it would add
 * declarations through the name (2026-12-06, with `refusedValue`).
 */
const settableName = (name: string): boolean => /^--[\w\u00A0-\uFFFF-]+$/u.test(name) || /^-?[a-z][a-z0-9-]*$/.test(name);

/**
 * **A style method's name, as CSSOM converts it**: a custom property verbatim, any other name ASCII-lower-cased by the
 * package's one fold (`asciiLower`), not `toLowerCase()`: that maps the Kelvin sign (U+212A) to `k`, so
 * `'font-\u212Aerning'` would set `font-kerning`, a name no engine reads from it (jsdom does lower-case it fully, so
 * the browser layer pins this).
 */
const propertyName = (name: string): string => (name.startsWith('--') ? name : asciiLower(name));

export const styleView = (element: ElementShim): StyleView => {
  /** `[name, value, priority]` per declaration, in source order. */
  const read = (): Map<string, Declaration> => {
    /**
     * A loop rather than `map().filter(Boolean)`: the filter does not narrow, so the entries reach
     * `new Map` typed as `(any[] | null)[]` and the type check rejects them. Building the map directly
     * says the same thing without a cast.
     */
    const rules = new Map<string, Declaration>();
    for (const rule of declarations(element.getAttribute('style') ?? '')) {
      const at = rule.indexOf(':');
      if (at === -1) continue;
      const name = rule.slice(0, at).trim();
      let value = trimmed(rule.slice(at + 1));
      let priority = '';
      const important = value.includes('!') ? IMPORTANT.exec(value) : null;
      if (important && !escapes(value, important.index)) {
        value = trimmed(value.slice(0, important.index));
        priority = 'important';
      }
      if (name && value) rules.set(name, { value, priority });
    }
    return rules;
  };
  /**
   * Each declaration ends in a semicolon, including the last, because that is what a browser writes
   * into the attribute when you set a property — `style.color = 'red'` gives `style="color: red;"`.
   * Dropping the final one made every component that styles itself disagree with the client on its
   * own host attribute.
   *
   * An emptied `style` stays as `style=""` rather than being removed, for the reason the token list
   * above does the same: a browser removes the declarations, not the attribute.
   */
  const write = (rules: Map<string, Declaration>): void => {
    const text = [...rules]
      .map(([name, { value, priority }]) => `${name}: ${value}${priority ? ' !important' : ''};`)
      .join(' ');
    if (text) element.setAttribute('style', text);
    else if (element.hasAttribute('style')) element.setAttribute('style', '');
  };
  /**
   * Two spellings of one property, as in a browser. A PROPERTY ACCESS (`style.backgroundColor`) is camel-cased in JS and
   * dashed here (`cssName`); a name given to a METHOD (`setProperty`, `getPropertyValue`, `removeProperty`,
   * `getPropertyPriority`) is the CSS name as written, ASCII-lower-cased (`propertyName`, CSSOM's rule). A custom
   * property keeps its name verbatim in both. Dashing a method's name made the server set `background-color` for
   * `setProperty('backgroundColor', …)`, which every engine and jsdom ignore, and `-c-o-l-o-r` for `'COLOR'`, which
   * they set as `color` (2026-12-09, a differential row). `propertyName` is at module scope.
   */
  const cssName = (key: string): string => (key.startsWith('--') ? key : dashed(key));
  /**
   * The write both spellings share, on a name already converted, so a property write converts its name once (it
   * delegated to `setProperty` for that: written out separately, the name was converted twice and the value
   * stringified twice, ~5% of a style-writing render, 500 writes; node, 2026-12-07 ablation). A name that is no
   * property (`settableName`), a refused value (`refusedValue`) or a priority other than `important` sets nothing, as
   * in a browser. An empty value removes the property, as there.
   */
  const put = (key: string, value: unknown, priority: unknown): void => {
    const text = String(value);
    const marked = String(priority ?? '').toLowerCase();
    if (!settableName(key) || refusedValue(text) || (marked !== '' && marked !== 'important')) return;
    write(read().set(key, { value: text, priority: marked ? 'important' : '' }));
  };
  const remove = (key: string): string => {
    const rules = read();
    const previous = rules.get(key)?.value ?? '';
    rules.delete(key);
    write(rules);
    return previous;
  };
  const methods = {
    /** An empty value removes the property, and `null` is an empty one, as in CSSOM; `undefined` is the word. */
    setProperty: (name: unknown, value: unknown, priority: unknown = ''): void => {
      if (value === null || value === '') remove(propertyName(String(name)));
      else put(propertyName(String(name)), value, priority);
    },
    removeProperty: (name: unknown): string => remove(propertyName(String(name))),
    getPropertyValue: (name: unknown): string => read().get(propertyName(String(name)))?.value ?? '',
    getPropertyPriority: (name: unknown): string => read().get(propertyName(String(name)))?.priority ?? '',
    item: (index: number): string => [...read().keys()][index] ?? '',
  };
  /** The target is never read — every trap answers from the attribute — so it is typed as the proxy's answers. */
  return new Proxy(
    {} as StyleView,
    {
      get: (_, key) => {
        if (key === 'cssText') return element.getAttribute('style') ?? '';
        if (key === 'length') return read().size;
        if (key in methods) return methods[key as keyof typeof methods];
        if (typeof key === 'string' && /^\d+$/.test(key)) return methods.item(Number(key));
        return read().get(cssName(String(key)))?.value ?? '';
      },
      set: (_, key, value) => {
        /** Round-tripped rather than stored verbatim, so `cssText = 'color: red'` normalizes the way a browser does. */
        if (key === 'cssText') {
          element.setAttribute('style', String(value));
          write(read());
        } else if (value === '' || value == null) remove(cssName(String(key)));
        /** A property write is `put` without a priority, on the dashed name: one conversion and one check per write. */
        else put(cssName(String(key)), value, '');
        return true;
      },
      has: (_, key) => key === 'cssText' || key === 'length' || key in methods || read().has(cssName(String(key))),
    }
  );
};
