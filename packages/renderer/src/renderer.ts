/**
 * @verajs/renderer — a template-identity renderer.
 *
 * A tagged template's `strings` array is interned per call site, so it keys a parsed `<template>`.
 * An instance clones it and binds the expression positions; every later render of the same shape
 * commits only the values that changed. Lists reconcile by index here, by key through
 * `@verajs/renderer/keyed`.
 *
 * Contracts the speed pays for:
 * - The renderer owns its container below the mount point: a part that owns a whole parent clears it
 *   with one `textContent = ''`.
 * - Do not `normalize()` rendered content — child anchors are text nodes.
 * - A string renders as text, never as markup. There is no `innerHTML` sink.
 *
 * Internal members are `_`-prefixed because the production build mangles `/^_[a-z]/`. `$`-named
 * members cross bundle boundaries (keyed, spread, slots) and survive mangling by not matching it.
 */

import {
  adoptProperty,
  call,
  CONTENT_PROPERTY,
  contentClash,
  ownsContent,
  TAG_NAME_HOLE,
  tagHole,
  INLINE_HANDLER,
  isSelection,
  saySelectMultiple,
  read,
  reportTo,
  hostOf,
  SCRIPT_URL,
  SCRIPT_URL_ITEM,
  URL_SINK,
  refusedMeta,
  isRefreshGate,
  dataBlock,
  JSON_BLOCK,
  closedRawText,
  encodeText,
  diagnostic,
  dispatch,
  hasWarned,
  checkForeign,
  landing,
  misuse,
  SHARED,
  tagShape,
  warnOnce,
  warnUnknownOptions,
  attributeValueKind,
  eventKey,
  eventNameGuess,
} from '@verajs/shared-utils';
import { PROSE } from './renderer-diagnostics.js';
import type { RefreshGate, Untracked, PropertyHost } from '@verajs/shared-utils';

import type { InstanceHook, RendererOptions, TemplateResult } from './types.js';
import { RENDERER } from './options.js';
import { PROTOCOL, IGNORED, CHILD, SOLE, ATTR, PROPERTY, BOOLEAN, EVENT, REF, SELECT_REF, ADOPT, LIVE, SELECT, LIVE_CUSTOM, REFUSED, SELECT_INDEX, RAW_STYLE, RAW_JSON, RAW_ENCODED, REFRESH, EMPTY, TEXT, TEMPLATE, LIST, NODE } from './kinds.js';

export type { TemplateResult } from './types.js';

/**
 * The marker the one parse per template writes into each hole — into an attribute name (`0\uFFFF`), a bogus
 * comment (`<?\uFFFF0>`) and raw text (`\uFFFF0\uFFFF`). U+FFFF is a Unicode noncharacter: real text never contains
 * it, so an author's statics cannot collide with it, and the HTML preprocessor keeps it (a parse error, never a
 * rewrite) — in every engine, `tests/browser/template-marker.test.js`. Data never reaches the parsed string at all:
 * values are committed through the DOM, and the one path that builds strings at runtime (`tag`) refuses any name
 * outside `[a-zA-Z0-9._-]`. Fixed rather than random, so the parse is deterministic.
 */
const MARKER = '\uFFFF';
/**
 * A name as HTML folds it: A–Z only (`toLowerCase` folds the Kelvin sign into `k`, a name the parser keeps apart). A name
 * `toLowerCase` leaves as it is has nothing to fold, and skips the replace: nearly every name, and the walk runs cold.
 */
const asciiLower = (name: string) => (name.toLowerCase() === name ? name : name.replace(/[A-Z]/g, (c) => c.toLowerCase()));
/** Every marker as a nested `<template>` serializes it: an addressed attribute, a child comment, a raw-text pair. */
const INERT_MARKERS = / \d+\uFFFF(?:="[^"]*")?|<!--\?\uFFFF\d+-->|\uFFFF\d+\uFFFF/g;

const doc = document;
const comment = () => doc.createComment('');

/**
 * The scanner — one regex per state, each finding the next thing that matters (lit-html's design). It
 * decides only what each expression position IS; the browser's parser builds the tree. Every marker
 * carries its binding's index, so pairing is ADDRESSED: an element the parser drops takes only its own
 * binding with it and never shifts a later value onto another element (a security property —
 * `tests/dropped-element-bindings.test.mjs`).
 */
/** `<!-->` and `<!--->` are not opened at all: they close themselves (the tokenizer's abrupt close), so they stay text. */
const TEXT_END = /<(?:(!--(?!-?>)|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\t\n\f\r ]*)|(\/?$))/g;
/**
 * A comment ends at `-->` or `--!>` — read as a comment past either, a value after one was dropped while the browser
 * rendered it. The abrupt `<!-->`/`<!--->` never open one (`TEXT_END`'s lookahead; a lookBEHIND would not even parse
 * in an older Safari).
 */
const COMMENT_END = /--!?>/g;
const COMMENT2_END = />/g;
/**
 * `>`, or whitespace then an attribute name (with `=` and the start of its value), or the string's end. The name is the
 * tokenizer's: a first character that may be anything but whitespace, `/` and `>` (so `=` or a quote may open it), then
 * the name class, which is anything but whitespace, `/`, `>` and `=`, quotes and `<` included. Measured 2026-12-20 over
 * 41 parser-made names on Chromium 159, Firefox 159 and WebKit 27.2: a narrower class (no quotes, no leading `=`) read
 * `a"b=${v}` and `=x=${v}` as no binding, and the value was dropped with no word while the server bound it. A name
 * starting with `=` is then refused (`attribute-name-refused`).
 */
const TAG_END = />|[ \t\n\f\r](?:([^\t\n\f\r >/][^\t\n\f\r >=/]*)([ \t\n\f\r]*=[ \t\n\f\r]*(?:[^ \t\n\f\r"'`<>=]|("|')|))|$)/g;
const DOUBLE_QUOTE_END = /"/g;


/**
 * **An expression inside an attribute NAME is refused in development** (`<p data-${k}="1">`, `<b ${name}="x">`,
 * `<p ${k}-x>`): the parser sees the marker before the value exists, so no position can hold it, and the server
 * refuses the same template in every build. Development only, by Brian's call (2026-09-30): a template is fixed
 * source, so its first render in development finds it, and production pays nothing (the check cost 101 B). A name known only at runtime is a one-key spread, which applies the
 * refusals a runtime name needs (handlers, `srcdoc`, URL values); development shows the rewrite. A hole is in a name
 * when, inside a tag and outside a value, a name character touches it on either side — never a ref (whitespace or
 * `>`/`/>` around it) and never the TAG name (`<${tag}>`, the tag entry's).
 */
/** A name character ends the static, after a space or quote since the tag's `<` — so never a TAG-name hole (`<my-${x}`). */
const NAME_BEFORE = /[\t\n\f\r "'][^\t\n\f\r <>]*[^\t\n\f\r "'>=/<]$/;
/** A name character after the hole: `TAG_END`'s class (quotes count), or a `=` that makes the hole the name. */
const NAME_AFTER = /^(?:[^\t\n\f\r >=/]|[ \t\n\f\r]*=)/;
/**
 * Whether a hole inside a tag and outside a value touches a name: a name character before it, one after it, or, before it, a
 * quote that closed no value (`closed`, where the scan last closed one in `before`) or a `=` that opened none: both are name
 * characters there. Development only.
 */
const inName = (before: string, closed: number, after: string): boolean =>
  NAME_BEFORE.test(before) || NAME_AFTER.test(after) || (closed !== before.length && /["'=]$/.test(before));
const nameHole = (before: string, after: string): never => {
  /** A quote or a `=` right before the hole is the name's own last character, so the name is shown with it. */
  const prefix = (/["'=]$/.test(before) ? /[^\t\n\f\r >=/]*=?$/ : /[^\t\n\f\r "'>=/]*$/).exec(before)![0];
  const suffix = /^[^\t\n\f\r >=/]*/.exec(after)![0];
  const value = /^[ \t\n\f\r]*=[ \t\n\f\r]*(?:"([^"]*)("?)|'([^']*)('?)|([^\t\n\f\r >]*))/.exec(after.slice(suffix.length));
  /** The value as spread takes it: a closed static is that string, an open one (or none written) is a binding. */
  const given =
    value === null ? "''" : value[2] === '"' ? JSON.stringify(value[1]) : value[4] === "'" ? JSON.stringify(value[3]) : value[5] ? JSON.stringify(value[5]) : '…';
  throw new Error(misuse('renderer', 'name-expression', __DEV__ && SHARED.nameExpression(`${prefix}\${…}${suffix}`, given)));
};
const SINGLE_QUOTE_END = /'/g;
/**
 * Elements whose content the parser reads as TEXT, so a comment marker cannot live there: the scan
 * writes a text marker and construction turns it into an anchor. `noscript` because Firefox parses it
 * as raw text in a template while Chromium and WebKit do not — listed, it is right in both.
 * The same list as shared-utils' development `tagShape` reads (`tests/raw-text-tags-twins.test.mjs` holds them equal):
 * imported, it moved this bundle's bytes.
 */
const RAW_TEXT_TAGS = /^(?:script|style|textarea|title|iframe|noscript|xmp|noembed|noframes|plaintext)$/i;
/**
 * The HTML elements whose content is never shown — their holes render as encoded text (`RAW_ENCODED`). `tagName` is
 * upper case exactly for an HTML element. (`xmp` shows its text, as text: encoded, a value reads the same.)
 */
const NEVER_SHOWN = /^(?:IFRAME|NOSCRIPT|XMP|NOEMBED|NOFRAMES|PLAINTEXT)$/;

/** A binding slot's value before its first commit — never equal to a user value. */
const UNSET = {};
/** The value slot of a child binding whose node slot holds a `ChildPart`. */
const UPGRADED = {};

/**
 * A template's bindings are indexed by VALUE position: a multi-part attribute sits at its first value
 * and the positions of its other values are `IGNORED`, so the commit loop needs no bookkeeping.
 */
/**
 * Said at the template's FIRST instance, not at construction: `namespaces` constructs an HTML build of a template it
 * then only ever instantiates in SVG, and that build's shape is not a mistake anyone wrote.
 */
/**
 * **A `<slot>` rendered into LIGHT DOM that nothing will distribute** — slots not wired, or wired after this template
 * was built. Said once per host tag and case; a shadow root is never warned about, the platform slots there.
 */
const saySlotless = () => {
  const host = renderRoot;
  if (host === null || host.nodeType !== 1) return;
  const tag = (host as Element).localName;
  /** Slots wired = its protocol entry (`_$capture$`, set at wire); `_$done$` is installed only at slots' first need. */
  const late = (registry as { _$capture$?: unknown } | null)?._$capture$ !== undefined;
  /** Late: the same fact core says at wire time (`late-template-module`), seen here at the host it bit. Once per tag. */
  if (late) warnOnce('renderer', `<${tag}>`, 'late-template-module', __DEV__ && (() => SHARED.lateTemplateModule()), tag);
  else warnOnce('renderer', `<${tag}>`, 'slots-unwired', __DEV__ && (() => PROSE['slots-unwired']()), tag);
};
export const sayShape = (template: Template) => {
  const shape = template._shape;
  if (shape !== undefined) {
    template._shape = undefined;
    /** Each code written out, so the manifest (`diagnostics-tables`) reads every raise from the source. */
    for (const [code, tag] of shape)
      if (code === 'self-closed-tag') console.warn(diagnostic('renderer', `<${tag}>`, 'self-closed-tag', __DEV__ && PROSE['self-closed-tag'](tag)));
      else console.warn(diagnostic('renderer', `<${tag}>`, 'void-end-tag', __DEV__ && PROSE['void-end-tag'](tag)));
  }
};

class Template {
  /** What an instance clones: the single root element, or the whole content fragment. */
  $R: Node;
  /** No element in it can be custom — see `instantiate`. */
  _plain = true;
  $K: number[];
  $N: string[];
  /** The statics around a bound attribute's values; `null` for one full-value expression. */
  $J: (string[] | null)[];
  /** Child-index hops from `$R` to each binding's node. */
  $P: number[][] = [];
  /** The template statically writes the attribute too, so a first nullish commit must still remove it. */
  _present: boolean[];
  /**
   * Per binding, whether it names a URL a browser navigates to (a `javascript:` value is refused, see `SCRIPT_URL`):
   * 0 not one; 1 converted once, and that string checked and written; 2 a custom element's property — strings only.
   */
  $L: number[];
  /**
   * **An extension marked this template** (`'template'` insert): namespaces' resolver, an instance hook. False for
   * every template of an app that wires none — ONE read per instance created, never a per-row cost otherwise.
   */
  $X = false;
  /** Namespaces' resolver: which template to build at a position, given its parent. */
  declare _$at$?: (parent: Node) => Template;
  /** The namespace this template was parsed in, for a resolver asked about a detached fragment. */
  declare _$ns$?: string | null;
  /** The instance hook — elements (and slots): claim at creation, mount at the render's end, unmount at teardown. */
  declare _$inst$?: InstanceHook;
  /** Development only: tag-shape mistakes found at construction, said at the template's FIRST instance (`sayShape`). */
  declare _shape?: [string, string][];
  /**
   * Development only: element positions on an element a SOLE binding owns — see `ownsContent`. Marked per instance in
   * `instantiate`; hydration needs no mark, because the server's output carries the content or its empty anchor.
   */
  declare _owned?: number[];
  /** Development only: the template holds a `<slot>` and was built while light-DOM slots was not wired (`saySlotless`). */
  declare _slotless?: boolean;

  constructor(result: TemplateResult) {
    const strings = result.strings;
    const count = strings.length - 1;
    const kinds = (this.$K = new Array(count).fill(IGNORED));
    const names = (this.$N = new Array(count).fill(''));
    const statics = (this.$J = new Array(count).fill(null));
    const present = (this._present = new Array(count).fill(false));
    const urls = (this.$L = new Array(count).fill(0));
    const nodes: (Node | null)[] = new Array(count).fill(null);
    /**
     * Development bookkeeping for a binding whose marker never arrives: the tag it was written in, whether it is an
     * element position (a ref has no name), and which bindings sat in a nested `<template>`'s inert content — so a
     * DROPPED element is told apart from inert markup. Read only; production never builds them.
     */
    let tags: string[] | undefined;
    let refs: boolean[] | undefined;
    let inert: Set<number> | undefined;
    if (__DEV__) {
      tags = [];
      refs = [];
      inert = new Set();
      this._shape = tagShape('renderer', strings, result._$litType$ ?? 1);
    }

    // ── scan ──
    let markup = '';
    let regex = TEXT_END;
    let rawEnd: RegExp | undefined;
    /**
     * Where the start tag of the raw-text element being opened begins (its string, its offset), its name, and, once its
     * `>` enters raw text, that start tag as written — in every build, since a script hole is refused in every build (`MARKER` where a hole sat in it) — the tag that OPENED
     * the raw text a hole sits in, never one found by searching back (a `<script…>` inside a script's text is no tag).
     */
    let rawOpen: [number, number] | undefined;
    let rawName = '';
    let rawTag = '';
    /** The previous binding opened an UNQUOTED value, so a string that matches nothing continues it (`a=${x}${y}`). */
    let open: boolean = false;
    /** Development also scans the LAST static, so a template that ends inside a tag is refused (below); production does not. */
    for (let i = 0; __DEV__ ? i <= count : i < count; i++) {
      const s = strings[i];
      if (__DEV__ && i > 0) tags![i] = tags![i - 1];
      /** Where this string's bound attribute name ends (≥ 0), -1 for none, -2 for an element position. */
      let nameEnd = -1;
      let continues: boolean = open;
      let name = '';
      let at = 0;
      let match: RegExpExecArray | null;
      /** Development: where this string last closed a quoted value. A quote elsewhere at its end is part of a name (`<p a"${v}>`). */
      let closed = -1;
      while (at < s.length) {
        regex.lastIndex = at;
        if ((match = regex.exec(s)) === null) break;
        at = regex.lastIndex;
        if (regex === TEXT_END) {
          if (match[1] === '!--') regex = COMMENT_END;
          else if (match[1] !== undefined) regex = COMMENT2_END;
          else {
            if (match[2] !== undefined && RAW_TEXT_TAGS.test(match[2])) {
              /**
               * The end tag needs the tokenizer's boundary after its name (whitespace, `/`, `>`): `</stylex>` ends
               * nothing. Or the string's end: `</style${x}` is a tag-name position (refused in development).
               * `<plaintext>` never ends: everything after it is its text, as the parser reads it.
               */
              rawEnd = /^plaintext$/i.test(match[2]) ? /(?!)/g : new RegExp(`</${match[2]}(?=[\\t\\n\\f\\r />]|$)`, 'gi');
              if (__DEV__) {
                rawOpen = [i, match.index];
                rawName = match[2].toLowerCase();
              }
            }
            if (__DEV__) tags![i] = match[2] ?? '';
            regex = TAG_END;
          }
        } else if (regex === TAG_END) {
          continues = false;
          if (match[0] === '>') {
            regex = rawEnd ?? TEXT_END;
            nameEnd = -1;
            if (__DEV__ && rawOpen !== undefined) {
              const [from, offset] = rawOpen;
              rawTag =
                from === i ? s.slice(offset, at)
                : strings[from]!.slice(offset) + MARKER + strings.slice(from + 1, i).map((t) => t + MARKER).join('') + s.slice(0, at);
              rawOpen = undefined;
            }
          } else if (match[1] === undefined) nameEnd = -2;
          else {
            name = match[1];
            nameEnd = at - match[2].length;
            regex = match[3] === undefined ? TAG_END : match[3] === '"' ? DOUBLE_QUOTE_END : SINGLE_QUOTE_END;
          }
        } else if (regex === DOUBLE_QUOTE_END || regex === SINGLE_QUOTE_END) {
          regex = TAG_END;
          if (__DEV__) closed = at;
          /** A value that closes with nothing after it before the expression: the expression is an element position. */
          nameEnd = -2;
        } else if (regex === COMMENT_END || regex === COMMENT2_END) regex = TEXT_END;
        else {
          regex = TAG_END;
          rawEnd = undefined;
        }
      }
      /**
       * A template that ends INSIDE a tag (`<b title="${x}`) renders nothing of it: the parser drops an unfinished tag
       * whole. Refused, as the server refuses it in every build — there, left open, the tag swallowed the markup after
       * the template into its attributes.
       */
      if (__DEV__ && i === count) {
        if (regex !== TEXT_END && regex !== rawEnd && regex !== COMMENT_END && regex !== COMMENT2_END)
          throw new Error(misuse('renderer', 'unfinished-tag', __DEV__ && SHARED.unfinishedTag()));
        break;
      }
      /**
       * Development: a script hole is refused unless the script is a JSON data block, judged exactly as the server judges
       * it (`dataBlock`, on the start tag as written that opened it). PRODUCTION refuses the same holes after the parse,
       * below — cheaper (+35 B against +261 B for this scan's tracking), reading the type the parser decoded.
       */
      if (__DEV__ && regex === rawEnd && rawName === 'script' && (!dataBlock(rawTag) || rawTag.includes(MARKER)))
        throw new Error(misuse('renderer', 'script-hole', __DEV__ && PROSE['script-hole']()));
      if (regex === TEXT_END) {
        markup += `${s}<?${MARKER}${i}>`;
        kinds[i] = CHILD;
      } else if (regex === rawEnd) {
        markup += `${s}${MARKER}${i}${MARKER}`;
        kinds[i] = CHILD;
      } else if (regex === COMMENT_END || regex === COMMENT2_END) markup += s;
      else if (nameEnd >= 0) {
        /** An unquoted value ended at a space since, and what follows it touches the hole: a name (`<p a=x b${v}>`), not that value. */
        if (__DEV__ && regex === TAG_END && /[\t\n\f\r ]/.test(s.slice(at))) nameHole(s, strings[i + 1]);
        /** The attribute is renamed to its binding's address; the value keeps its statics, split by the marker. */
        names[i] = name;
        markup += `${s.slice(0, nameEnd - name.length)}${i}${MARKER}${s.slice(nameEnd)}${MARKER}`;
        /** An unquoted value followed by `/>` would absorb the slash. */
        if (regex === TAG_END && strings[i + 1].startsWith('/>')) markup += ' ';
      } else if (nameEnd === -2) {
        if (__DEV__ && inName(s, closed, strings[i + 1])) nameHole(s, strings[i + 1]);
        if (__DEV__) refs![i] = true;
        markup += `${s} ${i}${MARKER}`;
      }
      else if (continues || regex !== TAG_END) markup += s + MARKER; // another value of the attribute a previous binding opened
      /**
       * A tag-name position (`<${x}>`, `</${x}>`, `<my-${x}>` — no whitespace since the `<`): refused in development.
       * Production keeps no marker, consumes the value and stays aligned.
       */
      else {
        if (__DEV__ && TAG_NAME_HOLE.test(s)) tagHole('renderer');
        /**
         * A name character on either side, the server's rule: what follows decides when nothing before it does
         * (`${ref}${n}="x"`), and after a quote that the tokenizer reads as a name character (`<p ="${v}">`,
         * `<p a"${v}">`), where the static ends in a character `NAME_BEFORE` cannot tell from a value's closing quote.
         */
        if (__DEV__ && inName(s, closed, strings[i + 1])) nameHole(s, strings[i + 1]);
        /** Nothing between it and a value in an element position: it has no place of its own, and is dropped. */
        if (__DEV__ && s === '') console.warn(diagnostic('renderer', tags![i] ? `<${tags![i]}>` : 'an element', 'touching-values', __DEV__ && PROSE['touching-values']()));
        markup += s;
      }
      open = regex === TAG_END && (nameEnd >= 0 || continues);
    }
    markup += strings[count];

    // ── parse, then one walk ──
    const type = result._$litType$ ?? 1;
    const element = doc.createElement('template');
    /** svg/mathml fragments only parse inside their root: wrap, then unwrap. */
    element.innerHTML = type === 2 ? `<svg>${markup}</svg>` : type === 3 ? `<math>${markup}</math>` : markup;
    const content = element.content;
    /**
     * Unwrapped by removing the wrapper and keeping EVERYTHING the parser made: an HTML element in foreign content
     * (`<div>` inside `<svg>`) breaks out, and the parser places it AFTER the wrapper — keeping only the wrapper's
     * children dropped it, and everything it held, silently.
     */
    if (type !== 1) (content.firstChild as Element).replaceWith(...content.firstChild!.childNodes);
    const walker = doc.createTreeWalker(content, 129 /* ELEMENT | COMMENT */);
    let node: Node | null;
    while ((node = walker.nextNode()) !== null) {
      if (node.nodeType === 8) {
        const data = (node as Comment).data;
        if (!data.startsWith('?' + MARKER)) continue;
        const anchor = doc.createTextNode('');
        (node as Comment).replaceWith(anchor);
        walker.currentNode = anchor;
        nodes[+data.slice(MARKER.length + 1)] = anchor;
        continue;
      }
      const el = node as Element;
      /** Read once per element: `localName` is a DOM accessor, and the walk below asks it of every element and every URL binding. */
      const local = el.localName;
      /**
       * A nested `<template>`'s content is inert markup the walk never enters, so its bindings can never be
       * reached — they are ignored, as the server ignores them. Their markers are scrubbed from its markup,
       * every depth at once, or they would sit in the live page.
       */
      if (local === 'template') {
        const held = (el as HTMLTemplateElement).innerHTML;
        if (__DEV__) for (const m of held.matchAll(/(\d+)\uFFFF|\uFFFF(\d+)/g)) inert!.add(+(m[1] ?? m[2]));
        (el as HTMLTemplateElement).innerHTML = held.replace(INERT_MARKERS, '');
      }
      if (local.includes('-') || el.hasAttribute('is')) this._plain = false;
      /**
       * **The first attribute of a name wins over a static** (Brian, 2026-12-10), as the HTML parser keeps the template
       * as written: the scan renamed each binding to its address, so the parser saw no repeat. Two statics the parser
       * settled itself, so a static costs the walk nothing: only a plain binding looks for its name among the statics
       * (the DOM's own lookup; `listed`, in source order, says which came first: one before refuses the binding, one
       * after is removed). Two bindings of one name both write, in order, so the last wins; development names it from
       * the plain bindings before it (`seen`). The walk runs cold, once per template, so its cost is per attribute it
       * touches: keeping `seen` in production cost a template of 40 bindings +0.47 ms on Chromium and +0.82 ms on WebKit
       * over the base, without it +0.23 and +0.08 (the renderer-prepare race cell).
       */
      const seen: string[] = [];
      const listed = el.getAttributeNames();
      /**
       * A foreign element's statics as HTML folds them (`viewBox`), folded once, when a plain binding first asks; `false`
       * on an HTML element (`tagName` is the local name only off HTML), whose `hasAttribute` folds the name itself.
       */
      let folded: string[] | false | undefined;
      /**
       * The statics a binding before them drops, removed once the walk ends: removed at once, a later binding of the name
       * found no static and wrote (`title=${a} title="s" title=${b}` rendered `b`), where the server serves `a` — each
       * pair is decided by its own order, and that static stands before the second binding.
       */
      let gone: string[] | undefined;
      for (let at = 0; at < listed.length; at++) {
        const attribute = listed[at]!;
        if (!attribute.endsWith(MARKER)) continue;
        const i = parseInt(attribute, 10);
        const value = el.getAttribute(attribute)!.split(MARKER);
        el.removeAttribute(attribute);
        nodes[i] = el;
        const written = names[i];
        const first = written[0];
        /**
         * A name no engine's `setAttribute` takes: every name the tokenizer can open with `=`. Refused in both builds, as
         * lite (`tier-hole-position`), static (`static-hole`) and the server refuse it, rather than dropped.
         */
        if (first === '=') throw new Error(misuse('renderer', 'attribute-name-refused', __DEV__ && SHARED.attributeNameRefused(written)));
        /** An element position (`<p ${ref}>`) arrives with no value; `&=${ref}` is its explicit spelling. */
        if (value.length === 1 || first === '&') {
          /** Decided here, once: `localName` is a DOM accessor, too dear to read on every commit. */
          kinds[i] = local === 'select' ? SELECT_REF : REF;
          continue;
        }
        let kind =
          first === '.' ? PROPERTY : first === '?' ? BOOLEAN : first === '@' ? EVENT : first === '!' ? LIVE : ATTR;
        /**
         * The name as the template is written (`onClick` and `onclick` are one). Only a PLAIN binding is ever a repeat: a
         * sigil's name keeps its sigil (`.value`, `@click`), which no plain name holds, so two `@click`s stay two listeners
         * and `.value` is not `value`.
         */
        let repeated = false;
        if (kind === ATTR) {
          /**
           * A static of the name, asked of the DOM: the bindings are renamed, so only a static answers. Where it stands
           * decides, read only then: written before, the binding is refused; after, the static goes.
           */
          folded ??= el.tagName === local && listed.map(asciiLower);
          if (folded ? folded.includes(asciiLower(written)) : el.hasAttribute(written)) {
            const twin = (folded || listed).indexOf(asciiLower(written));
            if (twin < at) repeated = true;
            else if (!(gone ??= []).includes(listed[twin]!)) {
              if (__DEV__) console.warn(diagnostic('renderer', `<${local}>`, 'duplicate-attribute', __DEV__ && SHARED.duplicateAttribute(listed[twin]!)));
              gone.push(listed[twin]!);
            }
          }
          /**
           * Two bindings of one name both write, in order: the last wins, as the server serves it (Brian, 2026-12-10).
           * Development names it among the bindings that write; production keeps no list, so a template with many
           * attributes prepares at no cost for a case it does not change.
           */
          if (__DEV__ && !repeated) {
            const lower = asciiLower(written);
            if (seen.includes(lower)) console.warn(diagnostic('renderer', `<${local}>`, 'duplicate-binding', __DEV__ && SHARED.duplicateBinding(written)));
            seen.push(lower);
          }
        }
        /** The parser lowercases attribute names; the scan kept the author's case (`.someProp`). */
        let real = kind === ATTR ? written : written.slice(1);
        /** React muscle memory, buildless: `onClick=${fn}` is `@click`. Strictly `on` + a capital — `onclick` stays an attribute. */
        if (kind === ATTR && /^on[A-Z]/.test(written)) {
          kind = EVENT;
          real = written.slice(2).toLowerCase();
        }
        /**
         * A `<select>`'s selection is re-asserted every render and compared against the LIVE value (as `!value` is):
         * its options can be replaced under an unchanged value, which drops the selection. It is written when the
         * pass ends, once its options exist — see `flush`.
         */
        if ((kind === PROPERTY || kind === LIVE) && isSelection(el, real)) {
          if (__DEV__) saySelectMultiple(el, real, 'renderer');
          kind = real === 'value' ? SELECT : SELECT_INDEX;
        }
        /** Whether the name is a URL a browser loads or navigates (captured) or an animation value (not) — asked once. */
        const sink = URL_SINK.exec(real);
        /**
         * The refusals. A plain binding after a static of its name is dropped: the first one wins (above). And
         * `el.__proto__ = v` is not a property write: it replaces the element's prototype and destroys it.
         * No use is legitimate, so the binding is refused — the deliberate twin of spread's `refusedSink`
         * (`tests/dangerous-binding-matrix.test.mjs` holds the two together).
         */
        if (repeated) {
          kind = REFUSED;
          if (__DEV__) console.warn(diagnostic('renderer', `<${local}>`, 'duplicate-attribute', __DEV__ && SHARED.duplicateAttribute(written)));
        } else if ((kind === PROPERTY || kind === LIVE) && real === '__proto__') {
          kind = REFUSED;
          if (__DEV__)
            console.warn(diagnostic('renderer', `<${local}>`, 'proto-binding', __DEV__ && SHARED.protoBinding(written)));
        } else if (kind === ATTR && real.toLowerCase() === 'srcdoc') {
          /** A bound `srcdoc` ATTRIBUTE renders its value as an HTML document: markup injection by construction. */
          kind = REFUSED;
          if (__DEV__)
            console.warn(diagnostic('renderer', `<${local}>`, 'srcdoc-attribute', __DEV__ && SHARED.srcdocAttribute("`.srcdoc=${…}` (in JSX, `.srcdoc={…}`; in TSX, which cannot parse the dot, spread it: `{...{ '.srcdoc': … }}`)")));
        } else if (kind !== EVENT && local === 'meta' && /*@__NOINLINE__*/ refusedMeta(real, el.hasAttribute('http-equiv'))) {
          /** A `<meta>`'s instruction (`refusedMeta`): a refresh's `content` navigates with no click. */
          kind = kind === ATTR && real.toLowerCase() === 'content' && (registry as Registry | null)?.$A ? REFRESH : REFUSED;
          if (__DEV__ && kind === REFUSED) console.warn(diagnostic('renderer', '<meta>', 'meta-instruction', __DEV__ && SHARED.metaInstruction(written)));
        } else if (kind === ATTR && INLINE_HANDLER.test(real)) {
          /** A bound inline handler runs its value as code: refused, as spread and the server refuse it. */
          kind = REFUSED;
          if (__DEV__)
            console.warn(
              diagnostic('renderer', `<${local}>`, 'handler-attribute',
                __DEV__ && SHARED.handlerAttribute(real, `\`@${real.slice(2).toLowerCase()}=\${…}\` (or \`on${real[2].toUpperCase()}${real.slice(3)}=\${…}\`)`))
            );
        } else if (sink !== null && sink[1] !== undefined && kind !== EVENT && kind !== BOOLEAN && (local === 'script' || local === 'base')) {
          /**
           * A `<script>`'s URL (`src`; SVG's `href`, `xlink:href`) chooses the code it runs, so a bound one is code arriving
           * as data — refused, as spread and the server refuse it: the server serves the tag and it runs on load, and an
           * SVG script from a template runs in WebKit. A `<base>`'s `href` chooses it for every script after it: their
           * relative and path-absolute URLs resolve against it (measured in Chromium, Firefox and WebKit). A URL written in
           * the template is the author's own.
           */
          kind = REFUSED;
          if (__DEV__ && local === 'script') console.warn(diagnostic('renderer', '<script>', 'script-source', __DEV__ && SHARED.scriptSource(written)));
          else if (__DEV__) console.warn(diagnostic('renderer', '<base>', 'base-href', __DEV__ && SHARED.baseHref(written)));
        } else if ((kind === PROPERTY || kind === LIVE) && local === 'script') {
          /**
           * A `<script>` takes no property binding, a JSON data block's included (Brian, 2026-11-22): its properties
           * include its code (`.textContent`, `.innerHTML`, `.text`…), and every one has an attribute form. One test, not
           * a list (a list grows blind spots; this one costs 18 B gzip against the list's 50). The server serves no
           * property on a script either. A URL's reason (above) is the more specific one, and wins.
           */
          kind = REFUSED;
          if (__DEV__) console.warn(diagnostic('renderer', '<script>', 'script-property', __DEV__ && SHARED.scriptProperty(written)));
        } else if (kind === PROPERTY && local.includes('-')) kind = ADOPT;
        else if (kind === LIVE && local.includes('-')) kind = LIVE_CUSTOM;
        /**
         * A property that REPLACES an element's content (`.textContent`, `.innerHTML`…) on an element that also has
         * content of its own — markup, or a child binding whose anchor is in it: the write strands the binding, and a
         * later commit into it throws on a missing parent. Cannot work as written, so development throws.
         */
        if (__DEV__ && kind !== ATTR && kind !== EVENT && kind !== BOOLEAN && CONTENT_PROPERTY.test(real) && ownsContent(el))
          contentClash('renderer', local, real);
        kinds[i] = kind;
        names[i] = real;
        statics[i] = value.length === 2 && value[0] === '' && value[1] === '' ? null : value;
        present[i] = (kind === ATTR || kind === REFRESH) && el.hasAttribute(real);
        /**
         * A custom element's `src` or `data` PROPERTY is its own business — often an object (`.data=${rows}`) —
         * so only a string is checked there (1), and nothing else is converted; everywhere else the value is converted
         * once (2) — and an animation's value (`to`, `values`…) is checked item by item (3).
         */
        urls[i] =
          kind === REFUSED || kind === BOOLEAN || kind === EVENT || sink === null
            ? 0
            : kind !== ATTR && local.includes('-')
              ? 1
              : sink[1]
                ? 2
                : 3;
      }
      if (gone !== undefined) for (const name of gone) el.removeAttribute(name);
      /**
       * A raw-text element's markers arrived as characters: rebuild its content with anchors in their place. A
       * never-shown element is read as its MARKUP when the parser built elements in it (Chromium and WebKit parse a
       * template's `<noscript>` as markup, so a value written in an attribute there sits in a real attribute) and as
       * its text otherwise — the same source either way, written back as text.
       */
      const source = RAW_TEXT_TAGS.test(local) ? (NEVER_SHOWN.test(el.tagName) && el.firstElementChild !== null ? el.innerHTML : el.textContent!) : '';
      if (source.includes(MARKER)) {
        /**
         * **A script hole is refused in EVERY build unless the script is an HTML JSON data block** (Brian, 2026-11-18).
         * A template's HTML script never runs on the live page, but a page saved from the DOM and served again (an
         * editor's publish) runs it; an SVG `<script>` from a template runs in Chromium and WebKit (BROWSER-LEDGER), so
         * it is refused even with a JSON type. `tagName` is upper case exactly for an HTML element (in an HTML document).
         * The type is read as the parser decoded it, so `application&#47;json` passes here where the server (and the
         * development scan, above) refuses it: a genuine JSON block, which never runs — the one recorded difference. A
         * script carrying any binding of its own (`nodes` holds it: `?type`, `.type`, a spread) is refused too: it could
         * change the type after this judged it, and a saved page would carry the value as code.
         */
        if (el.tagName === 'script' || (el.tagName === 'SCRIPT' && (!JSON_BLOCK.test(el.getAttribute('type') ?? '') || nodes.includes(el))))
          throw new Error(misuse('renderer', 'script-hole', __DEV__ && PROSE['script-hole']()));
        const pieces = source.split(MARKER);
        el.textContent = '';
        /**
         * An HTML style, JSON block (the script check above let only that script through) or never-shown element: its first
         * value owns the element's whole text (`RAW_*`), its statics the even pieces; the values after it are consumed.
         */
        const raw = el.tagName === 'STYLE' ? RAW_STYLE : el.tagName === 'SCRIPT' ? RAW_JSON : NEVER_SHOWN.test(el.tagName) ? RAW_ENCODED : 0;
        if (raw !== 0) {
          const first = +pieces[1]!;
          nodes[first] = el;
          kinds[first] = raw;
          /** One value and no static text (`<style>${css}</style>`): no statics, so an unchanged value returns at once. */
          statics[first] = pieces.length === 3 && pieces[0] === '' && pieces[2] === '' ? null : pieces.filter((_, p) => p % 2 === 0);
          for (let p = 3; p < pieces.length; p += 2) kinds[+pieces[p]!] = IGNORED;
          continue;
        }
        for (let p = 0; p < pieces.length; p++) {
          if (p % 2 === 0) {
            if (pieces[p]) el.append(pieces[p]);
          } else el.append((nodes[+pieces[p]] = doc.createTextNode('')));
        }
      }
    }

    /**
     * A child binding that is its element's only content needs no anchor in the template — except inside
     * a raw-text element, whose content is never markup. Then each binding's path from the root.
     */
    const first = content.firstChild;
    const root = (this.$R = first !== null && first.nodeType === 1 && first.nextSibling === null ? first : content);
    for (let i = 0; i < count; i++) {
      let at = nodes[i];
      if (at === null) {
        if (__DEV__ && (kinds[i] === CHILD || names[i] !== '' || refs![i])) {
          if (inert!.has(i))
            console.warn(diagnostic('renderer', 'a nested <template>', 'inert-binding', __DEV__ && PROSE['inert-binding'](String(i))));
          /** A run of consecutive casualties is one dropped element: said once, naming the first. */
          else if (i === 0 || nodes[i - 1] !== null || inert!.has(i - 1) || !(kinds[i - 1] === CHILD || names[i - 1] !== '' || refs![i - 1])) {
            let lost = 1;
            while (i + lost < count && nodes[i + lost] === null && !inert!.has(i + lost)) lost++;
            const where = tags![i] ? `\`${names[i] !== '' ? `${names[i]}=` : refs![i] ? '&=' : ''}\` on <${tags![i]}>` : 'a binding';
            console.warn(diagnostic('renderer', 'a dropped element', 'dropped-binding', __DEV__ && PROSE['dropped-binding'](where, String(lost))));
          }
        }
        kinds[i] = IGNORED;
      } else if (kinds[i] === CHILD) {
        const parent = at!.parentNode!;
        if (__DEV__ && (parent as Element).localName === 'table')
          console.warn(diagnostic('renderer', '<table>', 'table-binding', __DEV__ && PROSE['table-binding']()));
        /**
         * Only on a PLAIN element (no dash, no `is`): a light-DOM component renders into its own children, and the part
         * this position may become owns its element's whole content — so there it keeps its anchor, bounded by markers.
         */
        const host = parent as Element;
        if (
          parent.nodeType === 1 &&
          parent.childNodes.length === 1 &&
          !RAW_TEXT_TAGS.test(host.localName) &&
          !host.localName.includes('-') &&
          !host.hasAttribute('is')
        ) {
          parent.removeChild(at!);
          nodes[i] = at = parent;
          kinds[i] = SOLE;
        }
      }
      const path: number[] = [];
      for (; at != null && at !== root; at = at.parentNode) {
        let index = 0;
        for (let sibling = at.previousSibling; sibling !== null; sibling = sibling.previousSibling) index++;
        path.unshift(index);
      }
      this.$P.push(path);
    }
    /**
     * Development: an element position (a spread) on an element whose whole content is a SOLE binding — the content is
     * invisible until that binding commits, so the spread's content-property check is told by a mark per instance.
     */
    if (__DEV__) {
      for (let i = 0; i < count; i++)
        if ((kinds[i] === REF || kinds[i] === SELECT_REF) && nodes.some((n, j) => kinds[j] === SOLE && n === nodes[i]))
          (this._owned ??= []).push(i);
    }
    /**
     * **The `'template'` insert** — asked once, as each template is built (cold): a hook may set `_$at$`/`_$inst$`.
     * A module wired AFTER a template was built never hears about it; development says so at `wire` (core reads the
     * mark below).
     */
    if (__DEV__ && registry !== null) (registry as unknown as { $b?: boolean }).$b = true;
    const hooks = registry?.get('template') as TemplateHook[] | undefined;
    /**
     * **Marked by what the hooks LEFT, never by their existing**: a resolver (`_$at$`), an instance hook (`_$inst$`), or a
     * variant's namespace (`_$ns$` — its instances must set the create scope, or a position at their top level cannot
     * be resolved). The fields are the truth, so the mark cannot disagree with them, and the public `'template'` insert
     * keeps its contract (a hook returns nothing). Marking whenever a hook merely existed put every template of an app
     * wiring `elements` — every slots app — on the marked instance path, claimed or not.
     */
    if (hooks !== undefined) for (let i = 0; i < hooks.length; i++) hooks[i](this, result, readScope, root);
    this.$X = !!(this._$at$ || this._$inst$ || this._$ns$);
    /** Light-DOM slots claims a `<slot>` as the template is built — so a template built before it is wired never will. */
    if (__DEV__ && (root as ParentNode).querySelector?.('slot') && (registry as { _$capture$?: unknown } | null)?._$capture$ === undefined)
      this._slotless = true;
  }
}

/** A `'template'` insert: called once as each template is built. */
type TemplateHook = (template: Template, result: TemplateResult, readScope: () => unknown, root: Node) => void;

/**
 * **The create scope**: the template whose instance is being built, while its first update runs — how a resolver
 * answers for a position whose parent is still the instance's detached FRAGMENT (a fragment-rooted template's top
 * level). Set only by a marked template's instantiation.
 */
let scope: unknown = null;
const readScope = () => scope;

/** The template to build at a position — the same one, unless an extension resolves it by `parent` (namespaces). */
const resolved = (template: Template, parent: Node) => (template._$at$ !== undefined ? template._$at$(parent) : template);

const templateCache = new WeakMap<TemplateStringsArray, Template>();
/**
 * **Only a tagged template literal is a template.** Detection is by shape (`strings`), so a value from `JSON.parse` —
 * a request body, an API field an attacker can turn into an object — that looked like a template was rendered as
 * MARKUP. A literal's strings array owns `raw`, which JSON cannot give an array (and an object owning one is not an
 * array): the check Lit makes. It runs here, on the cache's miss, which a forged array always is, so a cached
 * template pays nothing. A forgery is the text any object renders as, `[object Object]` — one shared template, never
 * cached under the forger's own `strings` (a WeakMap throws on a primitive key) — and never a throw: the value is
 * attacker-controlled, and a throw would hand over the subtree.
 */
let forged: Template | undefined;
const getTemplate = (result: TemplateResult) => {
  let template = templateCache.get(result.strings);
  if (template === undefined) {
    const strings = result.strings;
    if (!(Array.isArray(strings) && Object.hasOwn(strings, 'raw'))) {
      if (__DEV__) console.warn(diagnostic('renderer', 'a child value', 'forged-template', __DEV__ && SHARED.forgedTemplate()));
      return (forged ??= new Template({ strings: [`${{}}`] } as unknown as TemplateResult));
    }
    templateCache.set(strings, (template = new Template(result)));
  }
  return template;
};

/** `${value}` rather than `String(value)`: a symbol throws here as it does at every other sink. */
const toText = (value: unknown) => (value == null ? '' : `${value}`);

/**
 * **A value in a `<style>`, JSON block or never-shown element, as text** — the server's rule: nothing for `null`/`undefined`, a list its items'
 * text (nested lists flattened by the same rule), a template refused, anything else `String`. Cold: reached only when
 * such a text changes. One function, nothing single-use beside it (the minifier would paste it in as an IIFE).
 */
const textOf = (value: unknown): string => {
  if (Array.isArray(value)) {
    let text = '';
    for (let i = 0; i < value.length; i++) text += textOf(value[i]);
    return text;
  }
  /** A tagged literal's template (strings owning `raw`; a JSON-shaped forgery is not one) is refused, as the server refuses it. */
  const strings = typeof value === 'object' && value !== null ? (value as TemplateResult).strings : undefined;
  if (Array.isArray(strings) && Object.hasOwn(strings, 'raw'))
    throw new Error(misuse('renderer', 'template-in-text', __DEV__ && SHARED.templateInText()));
  return toText(value);
};

/**
 * **A template placed in an HTML `<title>` or `<textarea>` is said, in development only** (Brian, 2026-11-18). Its elements
 * are never shown there (the element shows its text), and a page saved from the DOM reads them back as text. Nothing
 * unsafe happens, so production carries nothing: the renderer places it, as it always has. (The server refuses it —
 * `ssr-template-in-text` — because there a template's markup could END the element; an SVG `title` is markup.)
 */
const TEXT_ONLY = /^(?:TITLE|TEXTAREA)$/;
/** Said once per element name — a list of templates in one `<textarea>` speaks once, not per item. */
const sayTemplateInText = (host: Node) =>
  warnOnce('renderer', `<${(host as Element).localName}>`, 'template-in-text', __DEV__ && (() => SHARED.templateInText()), (host as Element).localName);

/**
 * The record an `@event`, element-position or custom-element `.prop` binding holds in its node slot.
 * For an event it is the LISTENER — a stable object, so swapping handlers never touches the DOM and a
 * re-add through `null` is deduped by the platform; for a ref it is the key an `_$apply$` value keeps
 * its ownership by; for `.prop` on a custom element, `_state` is where adoption stands (`adoptProperty`:
 * 0 still adopting, 1 received, 2 refused).
 */
class Slot {
  _element: Element;
  _handler: unknown = null;
  _state = 0;
  constructor(element: Element) {
    this._element = element;
  }
  /** Runs the handler UNTRACKED — see shared-utils' `dispatch`. */
  handleEvent(event: Event) {
    untracked(dispatch, this, event);
  }
}

/**
 * Calls an element ref, and survives one that throws — it runs mid-commit, and an unguarded throw left
 * the render half applied. Reported where a hook's error is: the app's `'error'` chain, handed the
 * component being rendered, else `reportError`.
 */
const applyRef = (callback: (element: Element | null) => void, element: Element | null) => {
  try {
    callback(element);
  } catch (error) {
    reportTo(registry?.get('error'), error, hostOf(renderRoot), __DEV__ ? diagnostic('renderer', 'an element ref', 'ref-threw', __DEV__ && PROSE['ref-threw']()) : '[vera] ref-threw');
  }
};

/**
 * A rendered template. Its bindings live in ONE array of `[node, committed value]` pairs rather than a
 * part object each — a row allocates the instance and that array, nothing else. The instance is also
 * its own list item: `$k` is the key a keyed list reads.
 */
class Instance {
  $k: unknown = undefined;
  /**
   * The result last committed into this instance as a list item, recorded ONLY for a result marked `_$same$` (what
   * `each` stamps). Always-on, the skip changed two contracts (a live `!value` binding re-syncing after typing; a result
   * mutated in place re-rendering), so it is opt-in: an unmarked result never takes it (2026-10-18).
   */
  $j: unknown = undefined;
  _template: Template;
  /** The strings this instance was built from — the same-shape identity. */
  _strings: TemplateStringsArray;
  /** The cloned root: the element for a single-root template, else the (soon emptied) fragment. */
  $R: Node;
  _bindings: unknown[];
  constructor(template: Template, strings: TemplateStringsArray, root: Node, bindings: unknown[]) {
    this._template = template;
    this._strings = strings;
    this.$R = root;
    this._bindings = bindings;
  }
}

/**
 * Builds an instance and commits its first values.
 *
 * **The clone.** Creating an element in a document WITH a custom-element registry costs a definition
 * lookup per element; the template's inert document has none. So a template that cannot contain a
 * custom element is cloned with `cloneNode` — its nodes adopt into the page on insertion — and one that
 * can is imported into `owner`, which upgrades defined elements at clone time in the owner's own
 * registry, so a `.prop` commit reaches the class's setter rather than shadowing it. A container in another
 * window is never the `owner`: its registry does not define this realm's components (Firefox and WebKit leave them
 * un-upgraded there), so `commitAs` hands this renderer's own document instead.
 *
 * **Every node is located before anything commits.** The paths index the pristine clone; an upgrading
 * child position inserts markers and content, which would shift the siblings a later path counts.
 */
const instantiate = (template: Template, result: TemplateResult, owner: Document): Instance => {
  if (__DEV__) sayShape(template);
  if (__DEV__ && template._slotless) saySlotless();
  const source = template.$R;
  const root = template._plain && owner === doc ? source.cloneNode(true) : owner.importNode(source, true);
  const kinds = template.$K;
  const paths = template.$P;
  const marked = template.$X;
  /** A marked template's instance keeps its hook's state in ONE slot after its bindings — the hook's own object. */
  const bindings = new Array(kinds.length * 2 + (marked ? 1 : 0));
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    if (kind === IGNORED) continue;
    let node = root;
    const path = paths[i];
    for (let step = 0; step < path.length; step++) {
      node = node.firstChild!;
      for (let hops = path[step]; hops > 0; hops--) node = node.nextSibling!;
    }
    bindings[i * 2] = kind >= EVENT && kind <= ADOPT ? new Slot(node as Element) : node;
    bindings[i * 2 + 1] = kind === CHILD ? '' : UNSET;
  }
  if (__DEV__ && template._owned !== undefined)
    for (const i of template._owned) ((bindings[i * 2] as Slot)._element as Element & { $content?: boolean }).$content = true;
  const instance = new Instance(template, result.strings, root, bindings);
  if (marked) {
    hookUp(instance, root, false);
    const outer = scope;
    scope = template;
    update(instance, result.values);
    scope = outer;
  } else update(instance, result.values);
  return instance;
};

/**
 * **An instance of a marked template meets its instance hook** — before its first update (claims see the inert
 * clone), with its mount queued for when the render that created it finishes. Arms removal work, so an instance
 * discarded before then is walked at teardown and never mounts. Also how hydration hooks an adopted instance.
 */
export const hookUp = (instance: Instance, root: Node | readonly Element[], adopted: boolean) => {
  const hook = instance._template._$inst$;
  if (hook === undefined) return;
  /** The hook's own state — what to mount, and later what to unmount — or nothing to take part. */
  const state = hook.$c(root, renderRoot, adopted);
  if (state === undefined) return;
  instance._bindings[instance._template.$K.length * 2] = state;
  /** Mounted by the ref flush: a record whose second half is not a slot number is a mount. */
  (pendingRefs ??= []).push(hook, state);
  notifyOnRemoval = true;
};

/**
 * Commits new values into an instance of the same shape. An unchanged single-value binding — nearly
 * every binding of nearly every row on a list update — is skipped here, before any call.
 */
const update = (instance: Instance, values: unknown[]) => {
  const template = instance._template;
  const kinds = template.$K;
  const statics = template.$J;
  const bindings = instance._bindings;
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    if (kind !== IGNORED && (kind >= LIVE || statics[i] !== null || values[i] !== bindings[i * 2 + 1]))
      commit(template, bindings, i, kind, values);
  }
};

/** Commits the binding at value position `i`. */
/**
 * **A boolean at a child position renders as the WORD** — `${cond && …}` with a false `cond` shows "false". Said in
 * development on each CHANGE to a boolean (the dirty check already skips a repeat), so a binding that keeps
 * producing `false` speaks once, and one that flips to `true` speaks again.
 */
const warnBooleanChild = (value: boolean) =>
  console.warn(diagnostic('renderer', 'a child position', 'boolean-child', __DEV__ && SHARED.booleanChild(String(value))));

/**
 * **Content in the wrong namespace does not render**: development names it at each insert (shared-utils'
 * `checkForeign`, which `@verajs/lite` says too); this renderer's other way to the right namespace is the namespaces
 * module, so it is the renderer's `retag` sentence.
 */
const RETAG =
  ` — or wire @verajs/renderer/namespaces, which parses a template where it lands (compiled JSX ` +
  `wires it itself). A template built before it was wired keeps the namespace it was first built in`;

/**
 * **The profiler's hook** (`@verajs/renderer/profiler`, a development-only entry): told of each same-shape update, each
 * first template, each REBUILD (the template identity changed, so the subtree is torn down) and each `renderInto`
 * frame. Every call site is `if (__DEV__ && profileHook !== null)`, so production carries neither the hook nor a call.
 */
type ProfileHook = (kind: number, subject: unknown, shape: TemplateStringsArray | null) => void;
const PROFILE_UPDATE = 0;
const PROFILE_CREATE = 1;
const PROFILE_REBUILD = 2;
const PROFILE_FRAME_START = 3;
const PROFILE_FRAME_END = 4;
let profileHook: ProfileHook | null = null;
const setProfileHook = (hook: ProfileHook | null) => {
  profileHook = hook;
};

/** How many times a part's child applier changed identity — development only; `@__PURE__` keeps it out of production. */
const applierSwaps = /* @__PURE__ */ new WeakMap<object, number>();

/** `commit`'s scratch for a component's `_$raw$` — module-level, so the read stays one expression. */
let raw: Record<string, unknown> | undefined;
const commit = (template: Template, bindings: unknown[], i: number, kind: number, values: unknown[]) => {
  const slot = i * 2;
  const committed = bindings[slot + 1];
  const node = bindings[slot];
  if (kind <= SOLE) {
    const value = values[i];
    if (committed === UPGRADED) (node as ChildPart).$p(value);
    else if (value == null || typeof value === 'object') {
      /** A template, list, node or nothing: the position becomes a full part, anchored where its text was. */
      let part: ChildPart;
      if (kind === SOLE) {
        /** Its plain element's whole content is this binding's: the element is the range, and no comment is added. */
        part = new ChildPart(null, null);
        if (committed === UNSET) part.$w = node as Element;
        else {
          part.$w = (node as Text).parentNode;
          part.$o = TEXT;
          part.$l = node as Text;
          part.$v = committed;
        }
      } else {
        part = markered((node as Text).parentNode!, node as Text);
        (node as Text).parentNode!.insertBefore(node as Text, part.$e);
        part.$o = TEXT;
        part.$l = node as Text;
        part.$v = committed;
      }
      bindings[slot] = part;
      bindings[slot + 1] = UPGRADED;
      part.$p(value);
    } else if (value !== committed) {
      if (__DEV__ && typeof value === 'boolean') warnBooleanChild(value);
      if (committed === UNSET) {
        /** SOLE's first text: created holding its value. `''` creates no node, so that one is appended. */
        if (value === '') (node as Element).append('');
        else (node as Element).textContent = value as string;
        bindings[slot] = (node as Element).firstChild;
      } else (node as Text).data = value as string;
      bindings[slot + 1] = value;
    }
    return;
  }
  /**
   * One test for the kinds decided before anything is computed — the same one comparison `REFUSED` alone cost. A
   * `selectedIndex` has no statics and no URL: queued, as a select's value is. (Hydration never commits a selection:
   * the server marked the option, and whatever the user chose before the script arrived stands.)
   *
   * A style's or JSON block's text (`RAW_STYLE`/`RAW_JSON`): composed, compared with the text last composed, and only
   * when it changed escaped and written whole — the server's bytes (`@verajs/ssr`'s `styleHole` and JSON rule).
   */
  if (kind >= REFUSED) {
    if (kind === SELECT_INDEX) {
      bindings[slot + 1] = values[i];
      (pendingSelects ??= []).push(LATER, [node, values[i]]);
    } else if (kind === REFRESH) {
      const parts = template.$J[i];
      let value = values[i];
      if (parts !== null) {
        value = parts[0];
        for (let p = 1; p < parts.length; p++) value += toText(values[i + p - 1]) + parts[p];
      } else if (value != null) value = `${value}`;
      /** Asked again only for another text: the page's function runs once for each. */
      if (value === committed) return;
      bindings[slot + 1] = value;
      if (value == null) (node as Element).removeAttribute('content');
      else if ((registry as Registry).$A!(value as string, node as Element, renderRoot?.ownerDocument)) (node as Element).setAttribute('content', value as string);
    } else if (kind !== REFUSED) {
      const parts = template.$J[i];
      let text: string;
      /**
       * Every render reaches here (these kinds sit past `LIVE`), so an unchanged text returns before any write: a lone
       * value by identity, as a plain text hole is skipped; statics and values by the composed text.
       */
      if (parts === null) {
        if (values[i] === committed) return;
        text = textOf((bindings[slot + 1] = values[i]));
        if (kind === RAW_ENCODED) text = encodeText(text);
      } else {
        text = parts[0]!;
        for (let p = 1; p < parts.length; p++) text += (kind === RAW_ENCODED ? encodeText(textOf(values[i + p - 1])) : textOf(values[i + p - 1])) + parts[p];
        if (text === committed) return;
        bindings[slot + 1] = text;
      }
      (node as Element).textContent = kind === RAW_ENCODED ? text : /*@__NOINLINE__*/ closedRawText(text, kind === RAW_JSON);
    }
    return;
  }
  const parts = template.$J[i];
  let value = values[i];
  if (parts !== null && kind !== EVENT && kind !== REF) {
    value = parts[0];
    for (let p = 1; p < parts.length; p++) value += toText(values[i + p - 1]) + parts[p];
  }
  const name = template.$N[i];
  const element = (kind >= EVENT && kind <= ADOPT ? (node as Slot)._element : node) as PropertyHost;
  /**
   * A `javascript:` URL bound where a browser navigates is code arriving as data: refused, and the
   * attribute removed, on the JOINED value (so `href="java${x}"` is caught too). Statics are the author's
   * and never checked alone; only bindings the template marked as URL-bearing pay for the test.
   *
   * **Converted ONCE, and the string checked is the string written.** Testing the value and then handing it
   * to `setAttribute` converted it twice, so an object whose `toString` answered differently each time
   * passed the check as `https:` and was written as `javascript:`.
   */
  const url = template.$L[i];
  if (url > 1 && value != null && typeof value !== 'string') value = `${value}`;
  if (url !== 0 && typeof value === 'string' && (url === 3 ? SCRIPT_URL_ITEM : SCRIPT_URL).test(value)) {
    if (__DEV__ && value !== committed)
      console.warn(diagnostic('renderer', `<${element.localName}>`, 'script-url', __DEV__ && SHARED.scriptUrl(name)));
    bindings[slot + 1] = value;
    element.removeAttribute(name);
    return;
  }
  /** The kinds that re-assert every render sit from `LIVE` up (`REFUSED` returned above): ONE test routes them all. */
  if (kind >= LIVE) {
    if (kind === SELECT) (pendingSelects ??= []).push(element, value);
    /**
     * A COMPONENT is compared against its CURRENT value and RECEIVES a difference — through `adoptProperty`, as `.name`
     * does — or a running one never hears it: a plain write landed beside its render, which went on showing the old
     * value (released through 0.2.x). The current value of a name it received is the RAW one its store holds (core's
     * `_$raw$`): through the accessor it cost a store read every render and handed an object back as its proxy, never
     * `===` the object bound, so it was delivered again every render; any other name is read through `untracked`.
     * **Inline, not a shared helper — and spread's `!name` key has the same lines (keep them equal):** a call here cost
     * WebKit +3–4% on an unchanged `!name` (5 sessions, 0 faster), inlined −1.1% (5/5 faster than before the fix).
     */
    else if (
      (kind === LIVE
        ? element[name]
        : (raw = element._$raw$ as Record<string, unknown> | undefined) !== undefined && name in raw
          ? raw[name]
          : untracked(read, element, name)) !== value
    ) {
      if (kind === LIVE) element[name] = value;
      else adoptProperty(element, name, value);
    }
  } else if (value === committed) return;
  bindings[slot + 1] = value;
  if (kind === ATTR) {
    /**
     * A value that is not text becomes something nobody meant — a function's source, an array joined by commas, a
     * Date in the machine's timezone. Asked of the RAW value: a URL-bearing name was converted above. Said once per
     * element, name and kind of value (`dev-values`), so fixing one mistake never hides the next.
     */
    if (__DEV__ && value != null) {
      const kind = attributeValueKind(element.localName, name, parts === null ? values[i] : value);
      if (kind !== null) console.warn(diagnostic('renderer', `<${element.localName}>`, 'attribute-value', __DEV__ && SHARED.attributeValue(name, kind, `.${name}=\${value}`)));
    }
    if (value != null) element.setAttribute(name, value as string);
    /** A fresh clone carries no attribute to remove unless the template itself wrote one. */
    else if (committed !== UNSET || template._present[i]) element.removeAttribute(name);
  } else if (kind === PROPERTY) element[name] = value;
  else if (kind === BOOLEAN) element.toggleAttribute(name, !!value);
  else if (kind === EVENT) {
    const listener = node as Slot;
    if (__DEV__ && value != null && value !== false) {
      /** Something that cannot listen does nothing, silently — `false`/`undefined` are the deliberate "no handler". */
      if (typeof value !== 'function' && typeof (value as EventListenerObject).handleEvent !== 'function')
        console.warn(diagnostic('renderer', `<${element.localName}>`, 'not-a-listener', __DEV__ && SHARED.notAListener(name, typeof value)));
      /** A misspelled event name (`@clik`), asked at the first attachment, once per tag and name. */
      if (listener._handler === null) {
        const best = eventNameGuess(element, name);
        if (best !== null)
          warnOnce('renderer', `<${element.localName}>`, 'event-name-typo', __DEV__ && (() => SHARED.eventNameTypo(name, element.localName, best)), eventKey(element, name));
      }
    }
    /** Registered once, as the listener OBJECT: the platform dedupes it, so toggling through null never stacks. */
    if (listener._handler === null && value != null) element.addEventListener(name, listener);
    listener._handler = value ?? null;
  } else if (kind === ADOPT) {
    const adopting = node as Slot;
    if (adopting._state === 1) element[name] = value;
    else if (adopting._state === 0) adopting._state = adoptProperty(element, name, value);
  } else if (kind === REF || kind === SELECT_REF) {
    /**
     * The ref this binding held was handed its element (it is not still queued), and it is being replaced or
     * removed: it is told now, before its successor is handed the element after the pass.
     */
    if (committed !== UNSET && (node as Slot)._state === 0) release(committed);
    if (value == null) return;
    notifyOnRemoval = true;
    /**
     * A value with `_$apply$` applies itself NOW, mid-commit, keyed by this binding — spread delivers
     * properties through it, and they must arrive before the element is inserted and upgraded.
     */
    /** A FUNCTION, not merely present: parsed JSON can carry the key, never a function — data stays data. */
    if (typeof (value as { _$apply$?: unknown })._$apply$ === 'function') {
      /** On a `<select>` it may set the selection (a spread's `.value`), so it waits for the options too — see `flush`. */
      if (kind === SELECT_REF) (pendingSelects ??= []).push(LATER, [value, element, node]);
      else (value as Applies)._$apply$(element, node as Slot, untracked);
    }
    /**
     * A ref — a function, or an object taking `.value` (core's `ref()`) — is handed its element once the pass's
     * DOM exists: inserted, upgraded, in its own document. Queued at most once per pass (`_state`), and the
     * flush reads whatever the binding holds THEN, so a ref replaced, removed or torn down in the meantime is
     * never handed a stale element.
     */
    else if ((typeof value === 'function' || typeof value === 'object') && (node as Slot)._state === 0) {
      (node as Slot)._state = 1;
      (pendingRefs ??= []).push(bindings, slot);
    }
  }
};

/**
 * Tells what an instance holds that it is going away: a ref is released (`null`, so a component reading
 * it after a subtree was replaced does not get a detached element back), and a child position that
 * became a part passes the news down. Reached only when `notifyOnRemoval` is set.
 */
const teardown = (instance: Instance) => {
  const kinds = instance._template.$K;
  const bindings = instance._bindings;
  /** An instance hook is told, with its state: it unmounts what it mounted, and one not yet mounted never mounts. */
  if (instance._template.$X) {
    const at = kinds.length * 2;
    const state = bindings[at];
    if (state !== undefined) {
      bindings[at] = undefined;
      instance._template._$inst$!.$q(state);
    }
  }
  for (let i = 0; i < kinds.length; i++) {
    const value = bindings[i * 2 + 1];
    if (kinds[i] === REF || kinds[i] === SELECT_REF) {
      /** A ref still queued was never handed its element, so it is not told it is gone. */
      if ((bindings[i * 2] as Slot)._state !== 1) release(value);
      bindings[i * 2 + 1] = UNSET;
    } else if (value === UPGRADED) (bindings[i * 2] as ChildPart)._destroy();
  }
};
/** A list item is going away for good. */
const detachItem = (item: Item) => (item instanceof ChildPart ? item._destroy() : teardown(item));

/**
 * Tells a ref its element is no longer its: a function is called with `null`, an object's `.value` becomes
 * `null` (core's `ref()` — "deliberately nothing"). A value with `_$apply$` owns its own lifecycle.
 */
const release = (value: unknown) => {
  if (typeof value === 'function') applyRef(value as (element: Element | null) => void, null);
  else if (value !== null && typeof value === 'object' && value !== UNSET && (value as { _$apply$?: unknown })._$apply$ === undefined)
    (value as { value: unknown }).value = null;
};

/** A single property read — it runs once per list item per render. */
const isTemplateResult = (value: object): value is TemplateResult =>
  (value as TemplateResult).strings !== undefined;

/** What a ChildPart holds. */


/** Removal is a move into this fragment, then one clear. */
const SCRATCH = doc.createDocumentFragment();

/**
 * Internals the hydrate entry adopts through. The base entry (`index.ts`) re-exports none of them, so its bundle
 * tree-shakes them away; the hydrate bundle inlines this module and reaches them.
 */
export {
  setProfileHook,
  PROFILE_UPDATE,
  PROFILE_CREATE,
  PROFILE_REBUILD,
  PROFILE_FRAME_START,
  PROFILE_FRAME_END,
  getTemplate,
  resolved,
  Instance,
  ChildPart,
  Slot,
  comment,
  toText,
  isTemplateResult,
  rootParts,
  registry,
  renderRoot,
  UNSET,
  UPGRADED,
  IGNORED,
  CHILD,
  SOLE,
  EVENT,
  ADOPT,
  TEXT,
  TEMPLATE,
  LIST,
  NODE,
  PROPERTY,
  LIVE,
};
export type { Template };

/** A list item: an instance of a single-root template (its element is its whole range), or a markered part. */
export type Item = Instance | ChildPart;

/**
 * A value that names the strategy able to reconcile a list of its kind — `keyed()` is the producer.
 * It lives here rather than in `types.ts` because it names `ChildPart`, a runtime class of this file.
 */
export type ListStrategy = (part: ChildPart, values: unknown[], items: Item[], parent: Node, end: Node | null) => Item[];

/** A `TemplateResult` that `keyed()` marked with its strategy. */
export interface KeyedResult extends TemplateResult {
  $r?: ListStrategy;
}

/**
 * A child position that holds anything but plain text: a template, a list, a node, or nothing — or
 * text it took over from an upgraded binding. It owns the range between two comment markers
 * — the root part's too, so content before and after a render stays — or, for a SOLE position, its element's whole
 * content (`$w`, no markers at all).
 *
 * **The ownership invariant — whoever writes an element's content owns it, and owns its verification.** Two cases:
 * a PLAIN element whose whole content is one binding belongs to that binding (the part is its range, and hydration
 * adopts it with no markers); a CUSTOM element's children belong to the component (a binding inside it keeps its
 * markers, and hydration compares them only when the template itself writes content inside the tag). Slots
 * inherit both.
 */
class ChildPart {
  $s: Comment | null;
  $e: Node | null;
  /** The element this part owns entirely (a SOLE position), or `null` for a part between markers. */
  $w: Node | null = null;
  $o = EMPTY;
  $v: unknown = undefined;
  $l: Text | null = null;
  $n: Instance | null = null;
  $i: Item[] | null = null;
  /** The key a keyed list reads when this part is one of its items. */
  $k: unknown = undefined;
  /** Instances `hold()` parked here, by template identity — they outlive interim content. */
  _held: Map<TemplateStringsArray, Instance> | null = null;
  /** Whatever the last `_$child$` applier returned here (its continuity), and which applier that was. */
  $z: unknown = undefined;
  $a: unknown = undefined;
  /** Released: its component was removed, and every user value it held dropped (see `releaseRoot`). */
  $x = false;
  /** The container whose render attached the applier — a later `_$commit$` runs as a render of it. */
  declare $R?: Node | null;

  constructor(start: Comment | null, end: Node | null) {
    this.$s = start;
    this.$e = end;
  }

  _insert(node: Node) {
    const placed = __DEV__ ? landing(node) : undefined;
    (this.$w ?? this.$s!.parentNode!).insertBefore(node, this.$e);
    if (__DEV__) checkForeign('renderer', this.$w ?? this.$s!.parentNode!, placed!, RETAG);
  }

  /**
   * Tells the CURRENT content that it is going away — the part itself stays, so what `hold()` parked here stays
   * parked and can still come back. Reached only when `notifyOnRemoval` is set.
   */
  _detach() {
    if (this.$a !== undefined) (this.$a as Applier)._$detach$?.(this.$z);
    if (this.$n !== null) teardown(this.$n);
    const items = this.$i;
    if (items !== null) for (let i = 0; i < items.length; i++) detachItem(items[i]);
  }

  /** The part itself is going away: its current content, and everything `hold()` parked here (then collectable). */
  _destroy() {
    this._detach();
    const held = this._held;
    if (held !== null) {
      for (const instance of held.values()) teardown(instance);
      this._held = null;
    }
  }

  _clear() {
    if (notifyOnRemoval) this._detach();
    const owner = this.$w;
    const start = this.$s;
    const end = this.$e;
    /** Owning the parent's whole content, one `textContent = ''` replaces a removal per node. */
    if (owner !== null) {
      if (__DEV__ && ownedRoots!.has(owner)) checkDropped(owner);
      owner.textContent = '';
    }
    else if (start!.previousSibling === null && end!.nextSibling === null) {
      const parent = start!.parentNode!;
      parent.textContent = '';
      parent.appendChild(start!);
      parent.appendChild(end!);
    } else {
      const parent = start!.parentNode!;
      let node = start!.nextSibling;
      /** `node !== null` is a backstop: a detached boundary leaves nodes behind rather than throwing mid-render. */
      while (node !== null && node !== end) {
        const next = node.nextSibling;
        parent.removeChild(node);
        node = next;
      }
    }
    this.$o = EMPTY;
    this.$l = null;
    this.$n = null;
    this.$i = null;
    this.$z = undefined;
    this.$a = undefined;
  }

  /**
   * How a `_$child$` applier renders — `_$`-named so it survives mangling, because third parties call
   * it. Its own state survives its own commit. A commit that arrives outside its container's render (an
   * applier resolving later) runs as a render of that container, while it still contains the part.
   */
  _$commit$(value: unknown) {
    const applierState = this.$z;
    const applier = this.$a;
    if (renderRoot !== this.$R || renderRoot === null)
      commitAs(this.$R != null && this.$R.contains(this.$w ?? this.$s) ? this.$R : null, this, value, this.$R ?? null);
    else this.$p(value);
    this.$z = applierState;
    this.$a = applier;
  }

  $p(value: unknown) {
    if (value == null) {
      if (this.$o !== EMPTY) this._clear();
      return;
    }
    if (typeof value !== 'object') {
      if (__DEV__ && typeof value === 'boolean' && (this.$o !== TEXT || this.$v !== value)) warnBooleanChild(value);
      if (this.$o === TEXT) {
        if (this.$v !== value) this.$l!.data = value as string;
      } else {
        if (this.$o !== EMPTY) this._clear();
        this._insert((this.$l = doc.createTextNode(value as string)));
        this.$o = TEXT;
      }
      this.$v = value;
      return;
    }
    /** `hold()` wraps a template as `{ $h }`: the one it replaces is parked by template identity, not destroyed. */
    const held = (value as { $h?: TemplateResult }).$h;
    if (held !== undefined || isTemplateResult(value)) {
      const result = held ?? (value as TemplateResult);
      /** The hottest line of a list update: same strings, commit the values and nothing else. */
      if (this.$o === TEMPLATE && this.$n!._strings === result.strings) {
        if (__DEV__ && profileHook !== null) profileHook(PROFILE_UPDATE, this, result.strings);
        update(this.$n!, result.values);
        return;
      }
      if (__DEV__ && profileHook !== null) profileHook(this.$o === TEMPLATE ? PROFILE_REBUILD : PROFILE_CREATE, this, result.strings);
      let instance: Instance | undefined;
      if (held !== undefined) {
        const parked = (this._held ??= new Map());
        if (this.$o === TEMPLATE) {
          const current = this.$n!;
          const root = current.$R;
          /** A fragment root takes its nodes back; an element root IS the range. */
          if (root.nodeType === 11) {
            let node = this.$w !== null ? this.$w.firstChild : this.$s!.nextSibling;
            while (node !== this.$e) {
              const next = node!.nextSibling;
              root.appendChild(node!);
              node = next;
            }
          } else root.parentNode?.removeChild(root);
          /**
           * Off the page now: slots watches what a parked branch's slots hold (`_$parked$`, off-chain like `_$done$`), told
           * WHOSE render parked it — the branch has left that host's subtree, where its one registration cannot see it.
           */
          (registry as { _$parked$?: (root: Node, owner: Node | null) => void } | null)?._$parked$?.(root, renderRoot);
          parked.set(current._strings, current);
          this.$o = EMPTY;
        }
        /** The map holds exactly what is PARKED: an instance coming back leaves it, so a later clear cannot strand it there. */
        instance = parked.get(result.strings);
        if (instance !== undefined) parked.delete(result.strings);
      }
      if (this.$o !== EMPTY) this._clear();
      if (instance === undefined) {
        if (__DEV__ && TEXT_ONLY.test(((this.$w ?? this.$s!.parentNode!) as Element).tagName)) sayTemplateInText(this.$w ?? this.$s!.parentNode!);
        let template = getTemplate(result);
        if (template.$X) template = resolved(template, this.$w ?? this.$s!.parentNode!);
        instance = instantiate(template, result, passDoc);
        this._insert(instance.$R);
      } else {
        /** Inserted first, then updated, as every update is: its nodes are live when its values commit. */
        this._insert(instance.$R);
        update(instance, result.values);
      }
      this.$n = instance;
      this.$o = TEMPLATE;
      return;
    }
    /** A value kind a module handles (`'value'` insert) — how a kind becomes a package, not a branch here. */
    const handlers = registry?.get('value') as ValueHandler[] | undefined;
    if (handlers !== undefined) for (let i = 0; i < handlers.length; i++) if (handlers[i](this, value)) return;
    if (Array.isArray(value)) return this._commitList(value);
    /**
     * Any other iterable is a list — but a node is placed, not iterated (a `<select>`, a `<form>`). Hydration's
     * `adoptObject` decides the same with its own lines: `tests/renderer-list-twins.test.mjs` keeps the two equal.
     */
    if (typeof (value as Iterable<unknown>)[Symbol.iterator] === 'function' && (value as Node).nodeType === undefined)
      return this._commitList([...(value as Iterable<unknown>)]);
    /**
     * A value that applies itself at a child position: `_$child$(part, previous)` renders through
     * `part._$commit$` and returns its continuity, handed back next time — to THIS applier only.
     */
    const applyChild = (value as { _$child$?: Applier })._$child$;
    if (applyChild !== undefined) {
      const previous = this.$a === applyChild ? this.$z : undefined;
      /**
       * An applier written as an object-literal method is a new function every call, so `previous` is always
       * undefined and it restarts every render. Said on the third swap at one part — once or twice is a real change.
       */
      if (__DEV__ && this.$a !== undefined && this.$a !== applyChild) {
        const swaps = (applierSwaps.get(this) ?? 0) + 1;
        applierSwaps.set(this, swaps);
        if (swaps === 3)
          console.warn(diagnostic('renderer', 'a child applier', 'applier-identity', __DEV__ && PROSE['applier-identity'](String(swaps))));
      }
      this.$a = applyChild;
      this.$R = renderRoot;
      if (applyChild._$detach$ !== undefined) notifyOnRemoval = true;
      this.$z = applyChild.call(value, this, previous);
      return;
    }
    if ((value as Node).nodeType !== undefined) {
      if (this.$o !== NODE || this.$v !== value) {
        if (this.$o !== EMPTY) this._clear();
        this._insert(value as Node);
        this.$v = value;
        this.$o = NODE;
      }
      return;
    }
    this.$p(String(value));
  }

  /** Creates one list item before `ref`. */
  $c(value: unknown, parent: Node, ref: Node | null): Item {
    if (value !== null && typeof value === 'object' && isTemplateResult(value)) {
      if (__DEV__ && TEXT_ONLY.test((parent as Element).tagName)) sayTemplateInText(parent);
      let template = getTemplate(value);
      if (template.$X) template = resolved(template, parent);
      if (template.$R.nodeType === 1) {
        const instance = instantiate(template, value, passDoc);
        into(parent, ref).insertBefore(instance.$R, ref);
        if (__DEV__) checkForeign('renderer', parent, [instance.$R], RETAG);
        instance.$k = value.key;
        /** Only a result marked `_$same$` (the keyed module marks its rows') records its identity. */
        if ((value as { _$same$?: unknown })._$same$ === 1) instance.$j = value;
        return instance;
      }
    }
    const part = markered(parent, ref);
    part.$p(value);
    part.$k = (value as TemplateResult | null)?.key;
    return part;
  }

  /** Commits `value` into an item; returns the item now standing there (an instance whose shape changed becomes a part). */
  $u(item: Item, value: unknown): Item {
    /**
     * The very result committed last time, and marked `_$same$`: nothing to do. Asked FIRST: it is the
     * common case of a keyed list's unchanged rows, and a part never records one (`$j` stays undefined).
     */
    if (value === (item as { $j?: unknown }).$j && value !== undefined) return item;
    if (item instanceof ChildPart) {
      item.$p(value);
      return item;
    }
    if (value !== null && typeof value === 'object' && (value as TemplateResult).strings === item._strings) {
      update(item, (value as TemplateResult).values);
      if ((value as { _$same$?: unknown })._$same$ === 1) item.$j = value;
      else if (item.$j !== undefined) item.$j = undefined;
      return item;
    }
    const element = item.$R as Element;
    const part = markered(element.parentNode!, element);
    /** The row's shape changed: the instance is gone for good, so what it holds is told. */
    if (notifyOnRemoval) teardown(item);
    /** `removeChild`, never `remove()`: the element may be a light slot, whose own `remove()` is the user's (slots). */
    element.parentNode?.removeChild(element);
    part.$k = item.$k;
    part.$p(value);
    return part;
  }

  /** The item's first node — its move handle and the insertion reference before it. */
  $f(item: Item): Node {
    return item instanceof ChildPart ? item.$s! : item.$R;
  }

  /** Moves an item before `ref`. */
  $m(item: Item, ref: Node | null, parent: Node = this.$w ?? this.$s!.parentNode!) {
    const at = into(parent, ref);
    if (!(item instanceof ChildPart)) {
      at.insertBefore(item.$R, ref);
      return;
    }
    let node: Node | null = item.$s!;
    const stop = item.$e!.nextSibling;
    while (node !== stop) {
      const next: Node | null = node!.nextSibling;
      at.insertBefore(node!, ref);
      node = next;
    }
  }

  /** Removes an item. */
  $d(item: Item) {
    if (notifyOnRemoval) detachItem(item);
    this.$m(item, null, SCRATCH);
    SCRATCH.textContent = '';
  }

  _commitList(values: unknown[]) {
    const count = values.length;
    /**
     * A keyed list names its own strategy (`keyed()` stamps `$r`). Keyed and index items are the same
     * kind of item — an unkeyed one carries `$k === undefined`, which a keyed pass treats as not found —
     * so a list can change between the two without being rebuilt.
     */
    const strategy = count ? (values[0] as KeyedResult | null)?.$r : undefined;
    if (this.$o !== LIST) {
      if (this.$o !== EMPTY) this._clear();
      this.$i = [];
      this.$o = LIST;
    }
    const items = this.$i!;
    if (count === 0) {
      if (items.length) {
        this._clear();
        this.$i = [];
        this.$o = LIST;
      }
      return;
    }
    const parent = this.$w ?? this.$s!.parentNode!;
    const end = this.$e;
    if (strategy !== undefined) {
      this.$i = strategy(this, values, items, parent, end);
      return;
    }
    /** Index mode: update in place, grow at the end, shrink from the end. Rows go straight into the parent. */
    const shared = items.length < count ? items.length : count;
    for (let i = 0; i < shared; i++) items[i] = this.$u(items[i], values[i]);
    for (let i = items.length; i < count; i++) items.push(this.$c(values[i], parent, end));
    if (count < items.length) {
      if (notifyOnRemoval) for (let i = count; i < items.length; i++) detachItem(items[i]);
      for (let i = count; i < items.length; i++) this.$m(items[i], null, SCRATCH);
      SCRATCH.textContent = '';
      items.length = count;
    }
  }
}

/** A value at a child position a module claims — the `'value'` insert. Return `true` to take it. */
type ValueHandler = (part: object, value: unknown) => boolean | void;
/** An element-position value that applies itself — a spread. */
type Applies = { _$apply$: (element: Element, key: object, run: Untracked, adopting?: boolean) => void };

/** A child-position applier: renders through `part._$commit$`, keeps continuity in its return value. */
type Applier = ((part: { _$commit$(value: unknown): void }, previous: unknown) => unknown) & {
  /** Told, with its last state, when its position goes away. */
  _$detach$?: (previous: unknown) => void;
};

/**
 * The registry `renderer.connect` was handed — the app's own, so a CDN page with separate bundles still
 * meets one `'value'`/`'error'` chain. Never imported: a production bundle inlines `@verajs/inserts`.
 */
let registry: { get(name: string): unknown[] | undefined } | null = null;

/**
 * Core's `untracked`, taken off that registry at `connect` (`call` without core): what the renderer runs someone
 * else's code through during a render — a ref, and a component's getter it reads on the parent's behalf — so that
 * code's reads subscribe nothing. What the renderer reads ITSELF stays tracked: a store array handed to a template
 * is walked here, and that walk is what subscribes the parent to its length and items.
 */
let untracked: Untracked = call;

/** The container of the `renderInto` in progress — a ref's error names its component through it. */
let renderRoot: Node | null = null;

/**
 * Whether anything asked to be told when a subtree goes away: a ref to release, an applier with
 * `_$detach$`. Process-wide — an app with neither walks nothing, and a clear stays one `textContent = ''`.
 */
let notifyOnRemoval = false;

/** Something adopted must be told when it goes away — an applier with `_$detach$` that hydration adopts. */
export const needRemovalWork = () => {
  notifyOnRemoval = true;
};


/**
 * Refs held until the pass's DOM exists, as flat `(bindings, slot)` pairs: each is handed its element once that
 * element is inserted, upgraded and in its own document. A render flushes only what it queued, so a nested render
 * cannot apply its caller's early. Refs run in commit order, which is document PRE-order — `<div ${a}>${child}</div><p
 * ${b}>` runs a, then the child's refs, then b — not all parents first.
 */
let pendingRefs: unknown[] | null = null;
/**
 * **A `<select>`'s selection is written when the pass ends**, once its options exist. In document order a binding ON
 * the select comes before the options inside it, so a selection written in place — `.value`, `!value`,
 * `.selectedIndex`, or a spread's key — found no options and fell back to the first. Every source of options is
 * content inside the select (a list, a nested template, a keyed list: the content model allows only `<option>`,
 * `<optgroup>` and `<hr>`), so all of it exists when the pass ends. Options a user's code appends later are out of
 * scope.
 *
 * Flat PAIRS, one queue, in commit order. The common record is `(select, value)` for a `value` binding — compared
 * against the live value and written only on a difference (the write resets every option). The rare ones are
 * `(LATER, [select, index])` for `selectedIndex` and `(LATER, [applier, element, slot])` for a value applying itself
 * on a select, a spread. Flushed first, so a ref on the select sees its selection. A render flushes only what it
 * queued, however it ends, so nothing it held can land on a later, unrelated render.
 *
 * The shape is measured, on a table with a bound select per row: committing
 * each instance's selects after its own bindings, 2–4% slower; deferring the whole binding to a second commit,
 * 8–13%; records of three with the name in them, 3–6%. Pairs whose common case is exactly `(select, value)` tie.
 */
const LATER = {};
let pendingSelects: unknown[] | null = null;
const flush = (selectsFrom: number, refsFrom: number) => {
  const selects = pendingSelects;
  if (selects !== null && selects.length > selectsFrom) {
    const mine = selects.splice(selectsFrom);
    if (selects.length === 0) pendingSelects = null;
    for (let i = 0; i < mine.length; i += 2) {
      const a = mine[i];
      const b = mine[i + 1];
      if (a === LATER) {
        const r = b as unknown[];
        /** Read and written BY NAME: a computed `select[name]` on a DOM accessor measured 5% slower. */
        if (r.length === 2) {
          if ((r[0] as HTMLSelectElement).selectedIndex !== r[1]) (r[0] as HTMLSelectElement).selectedIndex = r[1] as number;
        } else (r[0] as Applies)._$apply$(r[1] as Element, r[2] as Slot, untracked);
      } else if ((a as HTMLSelectElement).value !== b) (a as HTMLSelectElement).value = b as string;
    }
  }
  /** Taken off first: a ref can render again. */
  const refs = pendingRefs;
  if (refs === null || refs.length <= refsFrom) return;
  const mine = refs.splice(refsFrom);
  if (refs.length === 0) pendingRefs = null;
  /** A ref is someone else's code: what it reads must not subscribe the render that handed it the element. */
  untracked(applyRefs, mine);
};

/**
 * Refs, and instance mounts, in commit order — once the pass's DOM exists, so a claim sees the finished tree. (A
 * claim that RELOCATES a node — elements', slots' — may run after refs inside it, so such a ref saw its element before
 * the move: the same element, but pre-claim geometry. Measure in a mount, or after the render, not in a ref.)
 */
const applyRefs = (mine: unknown[]) => {
  for (let i = 0; i < mine.length; i += 2) {
    const bindings = mine[i] as unknown[];
    const at = mine[i + 1] as number;
    if (typeof at !== 'number') {
      (mine[i] as InstanceHook).$m(at);
      continue;
    }
    const record = bindings[at] as Slot;
    const value = bindings[at + 1];
    record._state = 0;
    if (typeof value === 'function') applyRef(value as (element: Element | null) => void, record._element);
    else if (value !== null && typeof value === 'object' && value !== UNSET) (value as { value: unknown }).value = record._element;
  }
};

/**
 * The document the pass renders into — the container's own (a popped-out window's, an iframe's), so every
 * instance is built in its realm. Read off the container once per pass, never off a node that may still sit
 * in the inert template document.
 */
let passDoc: Document = doc;

/**
 * Preserves the DOM of a template a position toggles away from, instead of destroying it — form values
 * and media state survive the round trip. Anything that is not a template passes straight through, so
 * `hold(editing && editor())` is fine.
 *
 * ```js
 * html`<div>${hold(editing ? editor() : viewer())}</div>`
 * ```
 */
export const hold = <T>(result: T): T | { $h: TemplateResult } =>
  result != null && typeof result === 'object' && isTemplateResult(result) ? { $h: result as TemplateResult } : result;

/**
 * **Where an insert before `ref` goes** — the parent given, unless light-DOM slots moved `ref` (it marks what it moves,
 * `_$slotted$`, sigiled so both bundles read it): then `ref`'s own, which is where the light child now lives. A node
 * anything ELSE moved is not followed — the insert throws as it always has, rather than land in a stranger's container.
 */
const into = (parent: Node, ref: Node | null): Node =>
  ref !== null && (ref as { _$slotted$?: boolean })._$slotted$ ? ref.parentNode! : parent;

/** A fresh part whose two markers sit before `ref` in `parent`. */
const markered = (parent: Node, ref: Node | null) => {
  const end = comment();
  const part = new ChildPart(comment(), end);
  const at = into(parent, ref);
  at.insertBefore(part.$s!, ref);
  at.insertBefore(end, ref);
  return part;
};

/**
 * Commits `value` into `part` as a render of `root`: the root and its document are set and restored (a render
 * can run inside another's commit), and the work this pass queued is flushed however it ends — before the
 * restore, so a ref's error still names its own component and a ref that renders renders into this document.
 * `home` is where the document comes from when `root` is not the render being attributed: the container an
 * applier was attached under, even after the part has moved out of it (a parked `hold` fragment belongs to the
 * inert template document, and must never become the document a render builds in).
 */
const commitAs = (root: Node | null, part: ChildPart, value: unknown, home: Node | null = root) => {
  const outer = renderRoot;
  const outerDoc = passDoc;
  const selectsMark = pendingSelects?.length ?? 0;
  const refsMark = pendingRefs?.length ?? 0;
  const outerScope = scope;
  scope = null;
  renderRoot = root;
  /** A document's own `ownerDocument` is null — so a document container is its own. */
  if (home !== null) {
    const owner = home.ownerDocument ?? (home as Document);
    /**
     * **Content builds in the realm of the element it renders into** (2026-10-22). A component of THIS realm moved
     * into a pop-out or an iframe keeps building here: made through that window's document, its children would be looked
     * up in THAT window's registry — Chromium upgrades them anyway, Firefox and WebKit leave them inert; cloned through
     * this renderer's own document they upgrade at the clone on all three and keep their class once inserted there
     * (adoption; BROWSER-LEDGER 2026-10-22). An element of the OTHER realm — a plain container that window made, or a
     * component its own registry defined — builds in its own document, with that window's classes
     * (`tests/browser/realm.test.js`). Checked only for a container in another window ("not ours, and has a window" — a
     * document with a window is that window's only one); a windowless document (a server's, a template's) is used as is.
     */
    passDoc =
      owner !== doc && owner.defaultView !== null && ((root as ShadowRoot | null)?.host ?? root) instanceof (doc.defaultView as typeof globalThis).HTMLElement
        ? doc
        : owner;
  }
  /** Development: a commit into an owned root is that root's own work (see `strays`). */
  const marking = __DEV__ && root !== null && ownedRoots!.has(root) && !rendering!.has(root);
  if (marking) {
    sweepStrays();
    rendering!.add(root!);
  }
  try {
    part.$p(value);
  } finally {
    flush(selectsMark, refsMark);
    if (marking) {
      sweepStrays();
      rendering!.delete(root!);
    }
    renderRoot = outer;
    passDoc = outerDoc;
    scope = outerScope;
  }
};


/**
 * **Each root's part, kept ON the root** — under this renderer copy's own `Symbol` (2026-10-17). It was a WeakMap keyed
 * by DOM nodes, and that cost every component's creation and removal in both engines' collectors: fresh-browser races
 * of shadow components put it at ~11% in Firefox and ~9% in Chrome (Firefox's sweep and mark phases, per entry). A field
 * is an ordinary property, freed with its root. **A Symbol, never a string:** a page can hold two renderer copies (a CDN
 * bundle beside an app's, two versions), and a string-named field — lit's `_$litPart$` — would hand one copy the
 * other's part; per-copy, each sees only its own, as with the WeakMap. Root → part → root is a DOM↔JS cycle only
 * Firefox's cycle collector frees, so a released root's part lets go of its root (`releaseRoot`).
 */
const PART = Symbol();
interface Rooted extends Node { [PART]?: ChildPart }
const rootParts = {
  get: (node: Node) => (node as Rooted)[PART],
  set: (node: Node, part: ChildPart) => {
    (node as Rooted)[PART] = part;
  },
};

/**
 * **A root the template OWNS** (`foreignNodes: 'drop'`, 2026-10-16: shadow component roots). Core's render hook
 * says so with its third argument — a container handed to `renderInto` directly never does — and it is taken only for a
 * SHADOW root EMPTY at its first render: a declarative (server) root and one holding styles' text fallback are not empty,
 * and keep their markers. No marker comments: the part owns the root's whole content (`$w`, as a sole binding owns its
 * element), so a template change clears it with one `textContent = ''` — foreign nodes included — and an ordinary
 * re-render touches nothing it did not render. Where new content lands relative to a foreign node is not promised.
 */
const owned = (container: Node) => {
  const part = new ChildPart(null, null);
  part.$w = container;
  if (__DEV__) watchOwned(container);
  return part;
};

/**
 * **Development: what an owned root's clear drops.** Nodes the RENDER placed are its own; anything placed while no render
 * of that root was running is foreign. One observer (built from the first owned root's own window) watches every owned
 * root's direct children; its records are sorted at each commit's start and end — so whatever arrives between renders is
 * foreign, and whatever a render inserts is not — and once more at a clear, which then names a foreign node it is about to
 * remove. Production keeps none of it: the clear is the same in both builds, only the line is development's.
 * **Best-effort across windows:** ONE observer serves every window, so a root that moves to another window stays on the
 * observer that sweeps it (one per window would sweep the new window's while the records sat in the old one's, and call
 * the root's own renders foreign). Should the window it was built from go away and take the observer with it, the
 * warning goes quiet; what a clear removes never depends on it.
 */
const strays = __DEV__ ? new WeakSet<Node>() : null;
const ownedRoots = __DEV__ ? new WeakSet<Node>() : null;
const rendering = __DEV__ ? new Set<Node>() : null;
let strayWatch: MutationObserver | null | undefined;
const sortStrays = (records: MutationRecord[]) => {
  for (const record of records) {
    const own = rendering!.has(record.target);
    for (const node of record.addedNodes)
      if (own) strays!.delete(node);
      else strays!.add(node);
  }
};
const sweepStrays = () => {
  if (strayWatch) sortStrays(strayWatch.takeRecords());
};
const watchOwned = (container: Node) => {
  ownedRoots!.add(container);
  if (strayWatch === undefined) {
    const View = (container.ownerDocument?.defaultView as (typeof globalThis) | null | undefined)?.MutationObserver;
    strayWatch = View ? new View(sortStrays) : null;
  }
  strayWatch?.observe(container, { childList: true });
};
/** Development: whether a clear is dropping a node the template did not make, said once per page. */
const checkDropped = (owner: Node) => {
  sweepStrays();
  if (hasWarned('foreign-dropped')) return;
  for (let node = owner.firstChild; node !== null; node = node.nextSibling)
    if (strays!.has(node)) {
      const host = (owner as ShadowRoot).host;
      warnOnce('renderer', host ? `<${host.localName}>` : 'renderInto', 'foreign-dropped', __DEV__ && (() => PROSE['foreign-dropped'](describe(node))));
      return;
    }
};
/** Development: a node named in the drop warning — its tag, or its kind. */
const describe = (node: Node) => (node.nodeType === 1 ? `<${(node as Element).localName}>` : node.nodeType === 3 ? 'a text node' : 'a comment');

/** `hydration`'s adoption, installed through the hand-off (`$Y`): true when it adopted the container. */
let adopt: ((result: unknown, container: Node) => boolean) | undefined;

/**
 * The container is the argument people forget, and forgetting it failed with `Cannot read properties of undefined`
 * — a message about the internals of a function the caller never named. Development only; the hydrate entry calls
 * it too, since it reads the container before it reaches the base render.
 */
export const expectContainer = (container: unknown) => {
  if (!container || typeof (container as Node).appendChild !== 'function')
    throw new TypeError(misuse('renderInto', 'no-container', __DEV__ && PROSE['no-container'](String(container))));
};

/**
 * Writes a template result into a container — the renderer's imperative draw: no reactivity, no
 * lifecycle. The first call appends two markers and anchors a root part between them; later calls reuse it
 * and commit only the values. Content already in the container stays, and so does content other code adds
 * after it — the render owns its range, never the container. lit-html's argument order. The third argument, `owns`, is
 * core's: its render hook passes a component's `foreignNodes: 'drop'` with every render, and a shadow root that is empty
 * at its first render is then the template's whole (`owned`). A direct call is a container's, and keeps its markers.
 */
/**
 * **A removed component's root part, RELEASED** (2026-10-11). Core's teardown calls `$x(container)` (the
 * registry sigil this renderer publishes at connect): every user value the part's tree holds is dropped — each event
 * `Slot`'s handler, each binding's committed value, nested parts, keyed items, `hold()`-parked instances — so the
 * removed DOM keeps no path back into the component's JS (its handlers close over the whole setup scope, and the DOM's
 * own listener lists hold the Slots). That cycle was Firefox's CYCLE collector's to free: with host-capturing handlers,
 * 20 s of CC on a churn page against vanilla `addEventListener`'s 1 s. The DOM itself is LEFT as it is (code holding a
 * removed element still sees its content); the stripped part stays in `rootParts`, flagged, so a RE-ADD finds it,
 * clears its range and renders fresh — never a second copy, and never taken for a server page by hydration.
 */
const releaseItem = (item: Item): void => {
  if (item instanceof ChildPart) {
    if (item.$n !== null) releaseItem(item.$n);
    const items = item.$i;
    if (items !== null) for (let i = 0; i < items.length; i++) releaseItem(items[i]!);
    item._held?.forEach(releaseItem);
    item.$v = item.$z = item.$a = undefined;
    item.$n = null;
    item.$i = null;
    item._held = null;
    return;
  }
  const bindings = item._bindings;
  for (let i = 0; i < bindings.length; i += 2) {
    const target = bindings[i];
    if (target instanceof Slot) target._handler = null;
    else if (target instanceof ChildPart) releaseItem(target);
    bindings[i + 1] = undefined;
  }
};
/**
 * Called with the removed ELEMENT: a light component's part is keyed by the element itself (a hit); a shadow one's by its
 * root. The part STAYS in `rootParts`, stripped and flagged (`$x`) — no map work per removal; a re-add finds the flag.
 */
const releaseRoot = (element: Node) => {
  const part = rootParts.get(element) ?? rootParts.get((element as Element).shadowRoot ?? element);
  if (part === undefined || part.$x) return;
  releaseItem(part);
  part.$x = true;
  /**
   * An OWNED root's part lets go of its root, so the removed root and its part are no cycle for Firefox's cycle collector
   * (−113 ms of incremental CC on a churn page, 2026-10-17); `reviveRoot` gives it back. A markered part keeps its two
   * markers: a re-add clears between them.
   */
  if (part.$s === null) part.$w = part.$l = part.$R = null;
};
/**
 * **A released component is coming back** — core calls `$y(element)` as a re-init starts, BEFORE its `'init'` inserts:
 * an OWNED released root is cleared now, so what those inserts put in the root (styles' `<style>` fallback in a window that
 * cannot adopt the sheet) is never in the way of the clear. An owned root has no markers to bound it, so this is the
 * only moment its own content and theirs are told apart without holding a node (a part holding the removed root's
 * nodes cost Firefox's churn 2.3%, 2026-10-16). The first render then draws into an empty part.
 */
const reviveRoot = (element: Node) => {
  const container = rootParts.get(element) !== undefined ? element : (element as Element).shadowRoot ?? element;
  const part = rootParts.get(container);
  /**
   * OWNED roots only (no markers): a markered root's own clear stops at its marker, so it waits for the next render as it
   * always did — and a re-init that renders nothing (`init(this)` with no setup, its content drawn by someone else) keeps it.
   */
  if (part === undefined || !part.$x || part.$s !== null) return;
  part.$w = container;
  part.$x = false;
  part._clear();
};

export const renderInto = (result: unknown, container: Node, owns?: boolean) => {
  if (__DEV__) expectContainer(container);
  if (__DEV__ && profileHook !== null) profileHook(PROFILE_FRAME_START, container, null);
  let part = rootParts.get(container);
  /** A RE-ADDED component: its released part's old range is cleared, and it renders fresh into it. */
  if (part?.$x) {
    /** An owned part let go of its root at the release; it is this container. */
    if (part.$s === null) part.$w = container;
    part.$x = false;
    part._clear();
  }
  /**
   * A container's FIRST render, with something already in it: `hydration` (when wired) may adopt that as server output
   * of this template — then it is committed, and the render is done. Asked only on a first render, never on the hot
   * path; without hydration it is one undefined read.
   */
  if (part === undefined && adopt !== undefined && container.firstChild !== null && adopt(result, container))
    part = rootParts.get(container)!;
  else {
    if (part === undefined) {
      /**
       * Nothing adopts: whatever recognizes server markup is told before this render would append beside it (light slots)
       * — only a container that HAS something in it; an empty one (every plain component's first render) holds no
       * server markup, and asking it cost Firefox a call per component (2026-10-17 profile).
       */
      if (adopt === undefined && container.firstChild !== null) (registry as { _$unadopted$?: (container: Node) => void } | null)?._$unadopted$?.(container);
      rootParts.set(container, (part = owns === true && container.nodeType === 11 && container.firstChild === null ? owned(container) : markered(container, null)));
    }
    commitAs(container, part, result);
  }
  /**
   * **A render has finished** — said to whatever asked (light-DOM slots, which re-distributes what this render did to
   * a host's light children before anything reads them, and at a container's first render takes what was there before
   * the render's own range — `start` — as its light children). Off-chain and sigiled, like `$t`: not an extension point.
   */
  (registry as { _$done$?: (container: Node, start: Node) => void } | null)?._$done$?.(container, part.$s!);
  if (__DEV__ && profileHook !== null) profileHook(PROFILE_FRAME_END, container, null);
};

/**
 * Marks the raw function so `wire(renderInto)` — wiring the draw instead of the module — is caught by name in
 * development: the inserts registry reads `$module` and says `did you mean \`renderer\``. Production carries neither.
 */
if (__DEV__) (renderInto as unknown as { $module?: string }).$module = 'renderer';

/** Everything this renderer needs, in one entry: `wire([renderer])`. */
/** The renderer's connect: core's registry, its untracked primitive, and the hydration hand-off. */
const connectTo = (given: { get(name: never): unknown }) => {
    /**
     * **One renderer serves one core** (2026-10-21). Two apps sharing one renderer bundle (two cores, the
     * micro-frontend shape) leave it following the LAST core's seams — `untracked` among them — so the first app's
     * tracking silently breaks. It stays last-wins, and says so once in EVERY build — production as a short line with
     * the code's docs link (the hazard exists ONLY in production: development's core copies share one registry). The same registry wired again
     * (`wire([renderer({ shadow })])` after `wire([renderer])`) is not a second core.
     */
    if (registry !== null && registry !== given) {
      console.warn(__DEV__ ? diagnostic('renderer', 'renderer', 'renderer-two-cores', __DEV__ && PROSE['renderer-two-cores']()) : '[vera] renderer-two-cores');
    }
    registry = given as { get(name: string): unknown[] | undefined };
    untracked = (given as { $t?: Untracked }).$t ?? call;
    /**
     * Development: "the full renderer is connected" (Brian's ruling, 2026-11-12). Automatic lists (`lists`) commit their rows through
     * this renderer's 'value' insert; wired beside only a bare render descriptor (`{ on: 'render', fn: renderInto }`),
     * which never connects, each row's change re-renders its parent instead, and core's `mapped` says so once.
     */
    if (__DEV__) (given as { $rn?: true }).$rn = true;
    /** Defined up front, so every render's `_$done$` read is a HIT on a page without slots — not a miss down the Map's chain. */
    (given as { _$done$?: unknown })._$done$ ??= undefined;
    /** The release core's teardown calls with a removed component (see `releaseRoot`). */
    (given as { $x?: (container: Node) => void }).$x = releaseRoot;
    /** …and the revival core's re-init calls before its `'init'` inserts (see `reviveRoot`). */
    (given as { $y?: (container: Node) => void }).$y = reviveRoot;
    /**
     * **The hydration hand-off** — the one door `hydration` reaches this renderer's internals through (a separately
     * bundled module cannot import them, and production mangles their names): only values the renderer already holds,
     * so it pulls no code in. An ARRAY, read by the `HANDOFF_*` positions in `kinds.ts` (names would cost every app
     * bytes). Position 0 is its protocol number; on a mismatch hydration declines and the page renders fresh, with a
     * warning. Positions 0 and 1 are FROZEN — the same in every protocol — so a mismatched hydration can still clear
     * server markup.
     */
    (given as { $H?: unknown }).$H = [
      PROTOCOL, // HANDOFF_PROTOCOL
      (fn: typeof adopt) => (adopt = fn), // HANDOFF_ADOPTER
      getTemplate, // HANDOFF_GET_TEMPLATE
      ChildPart, // HANDOFF_CHILD_PART
      Instance, // HANDOFF_INSTANCE
      Slot, // HANDOFF_SLOT
      UNSET, // HANDOFF_UNSET
      UPGRADED, // HANDOFF_UPGRADED
      commit, // HANDOFF_COMMIT
      commitAs, // HANDOFF_COMMIT_AS
      hookUp, // HANDOFF_HOOK_UP
      resolved, // HANDOFF_RESOLVE
      rootParts, // HANDOFF_ROOTS
      toText, // HANDOFF_TO_TEXT
      needRemovalWork, // HANDOFF_REMOVAL_WORK
    ];
};

/**
 * Whether this process is a SERVER: `@verajs/ssr` sets this public flag at import. Read ONCE, as this module loads — a
 * server always imports ssr first, because this module reads `document` as it loads and only ssr's DOM provides one.
 */
const onServer = (globalThis as { _$ssr$?: boolean })._$ssr$ === true;

type Registry = { get(name: never): unknown; $S?: unknown; $F?: unknown; $A?: RefreshGate };
/**
 * What a consumer's TypeScript sees — the shape `wire` accepts (`Wireable`, structurally: this package imports no
 * types from `@verajs/inserts`): a DESCRIPTOR, `on: 'render'`, callable with options to give `[renderer, a connector]`.
 * On a server `on` is in fact `undefined` (decided at load, below) — a runtime decision the type does not carry, as
 * the previous `on: 'render' | undefined` did: that matched neither a descriptor nor a connector, so `wire([renderer])`
 * stopped compiling in a consumer's project (tests/consumer, 2026-10-10).
 */
type RendererModule = ((options?: RendererOptions) => readonly [RendererModule, (registry: Registry) => void]) & {
  readonly on: 'render';
  fn: never;
  priority: number;
  connect: (given: Registry) => void;
};

/**
 * **`renderer` is a DUAL** — `wire([renderer])` as it always was, or `wire([renderer({ shadow: 'open' })])` to set the
 * app's default root: every component whose own `shadow` option says nothing gets it (core's `init` reads it after the
 * component's own and before light DOM). `renderer({ foreignNodes: 'preserve' })` is the same for `foreignNodes`, and sets
 * COMPONENT roots only — a container handed to `renderInto` (`document.body`, `#app`) always keeps foreign nodes. Called, it returns `[renderer, a connector setting the default]` — `wire`
 * takes nested arrays — so the module is one function with its descriptor fields on it, and nothing is made per call
 * but that connector.
 *
 * **On a server it declines its render insert** (Brian's (b′), 2026-10-10): `@verajs/ssr` renders with its own renderer,
 * and a client one wired in shared app code used to DISPLACE it, breaking every server render. There `on` is undefined,
 * which makes `wire` hand this function the registry as a CONNECTOR: it still CONNECTS — the registry, `untracked`, the
 * hydration hand-off: a process that loaded ssr may install a client DOM and call renderInto directly (tests/spread-ssr
 * does) — and only the render INSERT is declined, so one shared `wire([renderer({ shadow })])` carries the same default
 * to both sides. Development says so once per process.
 */
export const renderer = Object.assign(
  (given?: { shadow?: unknown; allowRefresh?: RefreshGate } | Registry) => {
    if ((given as Registry | undefined)?.get) {
      connectTo(given as Registry);
      /** Development: the decline is said once per process. */
      if (__DEV__) warnOnce('renderer', 'wire([renderer])', 'renderer-on-server', __DEV__ && (() => PROSE['renderer-on-server']()));
      return;
    }
    if (__DEV__ && given != null && typeof given !== 'object') {
      console.warn(diagnostic('renderer', 'renderer()', 'renderer-options', __DEV__ && PROSE['renderer-options'](typeof given === 'string' ? `'${given}'` : String(given))));
      return [renderer];
    }
    if (__DEV__) warnUnknownOptions('renderer', 'renderer()', given, RENDERER);
    const shadow = (given as { shadow?: unknown } | undefined)?.shadow;
    const foreignNodes = (given as { foreignNodes?: unknown } | undefined)?.foreignNodes;
    const refresh = (given as { allowRefresh?: unknown } | undefined)?.allowRefresh;
    const gate = isRefreshGate(refresh) ? refresh : undefined;
    if (refresh && !gate) console.warn(diagnostic('renderer', 'renderer()', 'refresh-gate', __DEV__ && SHARED.refreshGate('@verajs/renderer/allow-refresh')));
    return [
      renderer,
      (registry: Registry) => {
        if (gate) registry.$A = gate;
        if (shadow !== undefined) registry.$S = shadow;
        if (foreignNodes !== undefined) registry.$F = foreignNodes;
      },
    ];
  },
  { on: onServer ? undefined : ('render' as const), fn: renderInto as never, priority: 50, connect: connectTo }
) as unknown as RendererModule;
/** Development: the name the collision warning reports (`wire`'s name bookkeeping is development-only). */
if (__DEV__) Object.defineProperty(renderer, 'name', { value: '@verajs/renderer' });

/**
 * Development: `renderInto` is the draw, not the module — `wire([renderInto])` would be taken as a connector and
 * register nothing, silently. `wire` reads this mark and names `renderer` instead. Production carries
 * neither.
 */
if (__DEV__) (renderInto as unknown as { $module?: string }).$module = 'renderer';
