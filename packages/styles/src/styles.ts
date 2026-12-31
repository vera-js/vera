import type { CSSResultGroup, StyledElement } from './types.js';
import { afterMove, diagnostic, misuse, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';

/**
 * The `css` tagged template: a constructed stylesheet and its source text, for `static styles`.
 *
 * `?? ''` rather than `|| ''`: `0` is a legal CSS value and a falsy one, and `margin: ${0}px` must not
 * become `margin: px`. `replaceSync?.` because an environment with constructed-sheet objects but no
 * `replaceSync` (jsdom, `@verajs/ssr`'s DOM) still needs the text, which is what those paths use.
 *
 * @param strings - The template literal strings array.
 * @param values - The values to interpolate into the CSS.
 * @returns The constructed stylesheet and its CSS text.
 */
export const css = (strings: TemplateStringsArray, ...values: (string | number)[]): CSSResultGroup => {
  /** Development: called, not tagged — a string where the strings array goes fails at `reduce` naming nothing. */
  if (__DEV__ && !Array.isArray(strings))
    throw new TypeError(misuse('css', 'css-called', __DEV__ && PROSE['css-called'](typeof strings === 'string' ? JSON.stringify(strings) : String(strings))));
  const cssText = strings.reduce((text, part, i) => text + part + (values[i] ?? ''), '');
  const styleSheet = new CSSStyleSheet();
  styleSheet.replaceSync?.(cssText);
  return { styleSheet, cssText };
};

/**
 * Neutralizes a `</style>` sequence in CSS text before it reaches a `<style>` element. No engine
 * executes it from here (`<style>` is raw text), but the DOM's SERIALIZATION is poisoned, so anything
 * that re-parses the markup — a server round trip, a copied `innerHTML` — gets a live element.
 * `<\/style` is valid CSS and renders identically. **A deliberate twin of `escapeStyleText` in
 * `@verajs/ssr`** — the packages may not import each other at runtime (CODE-PRINCIPLES #6); a
 * hardening of one needs the other.
 */
/**
 * The CSS with its comments and quoted strings removed — they are text, not selectors, so a sheet that merely MENTIONS
 * `::slotted()` (a documented one does) is not warned about. Both in ONE left-to-right pass, so whichever starts first
 * wins: removed one after the other, a `/*` inside a string (`content: "/*"`) was read as a comment and took the rules up
 * to the next comment's close with it, a real `::slotted()` among them, and the warning never came.
 */
const withoutText = (css: string): string => css.replace(/\/\*[\s\S]*?\*\/|(['"])(?:\\[\s\S]|(?!\1)[^\\])*\1/g, '');


/** Development: `element` is a component element (realm-safe — a popped-out window's fails `instanceof`). */
const notAnElement = (element: unknown) => (element as Partial<Node> | null)?.nodeType !== 1;

const escapeStyleText = (value: string) => value.replace(/<\/(style)/gi, '<\\/$1');

/**
 * **`:host` translated for a light host.** Inside `@scope (tag-name)` the scoping root IS the element,
 * so `:host` becomes `:scope` and `:host(.a)` becomes `:scope.a`. `:host` is in nearly every component
 * stylesheet, including every one installed from npm, and does nothing in light DOM untranslated.
 *
 * The lookahead is the whole trick: a `:host` that is a SELECTOR sits in a prelude, whose next
 * structural character is `{`; one inside a VALUE sees `;` or `}` first — so `content: ":host"` and
 * `url(/x/:host.png)` are left alone with no tokenizer. `(^|[^\\])` skips an escaped identifier
 * (Tailwind's `.md\:host`), as a captured group because Safari only shipped lookbehind in 16.4.
 * `:host-context()` is not translated: Firefox and WebKit never shipped it. TEXT rather than the
 * CSSOM, so `@verajs/ssr`'s DOM — which has no stylesheet parser — produces the same output.
 *
 * `:host(…)`'s argument runs to its own closing parenthesis, not the first one, through two levels of nesting
 * (`:host(:not(:is(.a, .b)):hover)`): stopping at the first `)` turned `:host(:not(.a):hover)` into
 * `:scope:not(.a:hover)`, a different selector. `:host()` takes one compound selector, so a third level is not written.
 * An attribute selector is skipped whole at every level, so a `)` inside its value (`:host([data-x=")"])`) does not end
 * the argument; in a compound selector a quote appears only there. Skipping `[…]` rather than each quoted string costs
 * 18 B gzip where strings with escapes cost 37; it misses only a value holding `]` and then `)` (`[x="])"]`). The
 * argument is matched as an UNROLLED loop (runs of plain characters, each `[…]` or nested call between them), not one
 * character per alternation: the per-character form cost WebKit ~17% per rewrite of a sheet with no nested argument.
 * Skipping `[…]` costs a sheet with `:host(` 4–5% per rewrite on Chromium and WebKit (Firefox unchanged), measured per
 * call, headed, against the loop without it: about 0.2 µs, paid once per component class per page. The pattern is the
 * same up to `:host(`, so a sheet without one pays nothing. Cheaper routes measured worse: a hand-written scanner was
 * 9% slower on Firefox and 201 B larger, and any check that sends only an affected sheet down this path cost more in
 * JavaScript (25–46% on Chromium) than the few percent it saved.
 *
 * `host` is what it becomes: `:scope`, or the tag where the engine has no `@scope`. There `:scope` is the page's own root, so a
 * component's `:host { color: transparent }` made the whole page unseen. The tag is written to weigh what `:scope` weighs, a class
 * (`:nth-child(n)` is every element), or a sheet's own rules would change places there.
 */
const forLightDom = (css: string, host: string): string =>
  css
    .replace(/(^|[^\\]):host\(([^()[]*(?:(?:\[[^\]]*\]|\([^()[]*(?:(?:\[[^\]]*\]|\([^()[]*(?:\[[^\]]*\][^()[]*)*\))[^()[]*)*\))[^()[]*)*)\)(?=[^{};]*\{)/g, (_, before, inner) => `${before}${host}${inner.trim()}`)
    .replace(/(^|[^\\]):host\b(?!-)(?=[^{};]*\{)/g, (_, before) => `${before}${host}`);

/** Where a class keeps its light-DOM block once built: `[scope support, tag, scoped text, its escaped copy]` (see below). */
const SCOPED = '_$veraScoped$';

/**
 * The roots (documents and shadow roots) a component class has hoisted its light-DOM styles into, kept **on the class**
 * and read as an OWN property:
 *
 * - on the class, not in a module-scope set, because a production bundle inlines its dependencies and
 *   two copies of this package on one page would each hoist the same rules — the class is the one
 *   object both copies see (`_$…$` is exempt from property mangling, so both spell it alike);
 * - OWN, because `class Child extends Base` inherits `Base`'s statics, and a subclass reading its
 *   base's marker never hoisted its own `@scope (child-tag)` block — unstyled, depending on which
 *   instance mounted first;
 * - per DOCUMENT, because a component moved into a popped-out window or an iframe lives in a document
 *   whose sheets are its own; hoisting into the opener styled nothing where it was;
 * - per SHADOW ROOT too (2026-11-21): a light component rendered inside someone's shadow root is styled only by sheets
 *   that root adopts, and the document's sheet stops at its boundary (measured on all three engines: 0 sheets adopted
 *   into the roots, every instance there unstyled). Keyed by the root, valued by the document it was hoisted under: a
 *   move into another document keeps the root object but empties its adopted sheets, so a changed document means hoist
 *   again (one read and one compare at setup, no scan of the root's sheets).
 */
const HOISTED = '_$veraStyles$';
/**
 * **A light component's sheet in a shadow root is marked**, on the sheet itself (a string key, so two copies of this
 * module agree), so the root's own component, writing ITS list again (a theme switch, a re-init), keeps the sheets its
 * light children adopted there instead of replacing them; and the root is marked with it, so only such a root's list is
 * read.
 */
const LIGHT = '_$veraLight$';
/** Each light class's constructed sheet per document, for its shadow roots (see the light hoist). */
const LIGHT_SHEETS = '_$veraLightSheets$';
/** Each light class's constructed sheet per document, for the document itself: the block inside `@layer vera`. */
const LAYERED_SHEETS = '_$veraLayeredSheets$';

/**
 * **The layer order that places a light component's defaults among a layered framework's CSS** (2026-11-26). In the
 * document every light block is `@layer vera { … }`, so any unlayered author rule beats a component's default. A page
 * whose CSS is layered (Tailwind v4: `theme, base, components, utilities`) places `vera` by stating this order FIRST,
 * before the framework's own statement: our defaults then beat its preflight (`base`) and its utilities beat them.
 * Unstated, `vera` is declared by our adopted sheets, which come after every document sheet, so it would come last and
 * outrank `utilities`. **Nothing is inserted for it**: `@verajs/ssr` serves it first in a render's `styles` (a deliberate
 * twin there, held equal by a test; the packages may not import each other at runtime, CODE-PRINCIPLES #6), and a page
 * rendered only on the client states it in its own CSS. Inserting it here, and reading the cascade to avoid a second
 * copy, cost a cold page of 400 light elements 5.8% on Chromium (the read and the insert about half each; the wrap alone
 * nothing measurable), measured headed against the same build without them. Development reads the cascade to say so
 * when a page holds layers and does not place `vera`.
 */
const LAYER_ORDER = '@layer theme, base, vera, components, utilities;';

/**
 * Development: **whether the document's CSS holds cascade layers and states no place for `vera`**: a layer statement or
 * block of another name, or an `@import` into a layer, and no layer statement naming `vera` (anywhere: this names the
 * omission, it does not check the order). Our own `@layer vera` blocks are not the page's layers. Each sheet's top-level
 * rules only; a cross-origin sheet's rules cannot be read and are skipped, and a `<link>` still loading has none yet.
 */
const layersUnplaced = (doc: Document, view: Window): boolean => {
  const kinds = view as unknown as { CSSLayerBlockRule: typeof CSSLayerBlockRule; CSSImportRule: typeof CSSImportRule };
  let layered = false;
  for (const list of [doc.styleSheets, doc.adoptedStyleSheets ?? []])
    for (let i = 0; i < list.length; i++) {
      let rules: CSSRuleList;
      try {
        rules = list[i].cssRules;
      } catch {
        continue;
      }
      for (let r = 0; r < rules.length; r++) {
        const rule = rules[r];
        const names = (rule as CSSLayerStatementRule).nameList;
        if (names !== undefined) {
          if (Array.prototype.includes.call(names, 'vera')) return false;
          layered = true;
        } else if ((rule instanceof kinds.CSSLayerBlockRule && rule.name !== 'vera') || (rule instanceof kinds.CSSImportRule && rule.layerName != null)) layered = true;
      }
    }
  return layered;
};

/**
 * Adopts a component's styles — the `'init'` insert `styles` registers, so a component never calls it and core never
 * knows about styling. **Both ways (Brian 2026-10-21):** the `styles` OPTION — `define({ tag, styles })`, or
 * `init({ host, styles })` — and a class's `static styles`; the option wins when both are given. An element styled by
 * the option keeps it (`_$y$`, only on such elements) for its `'adopted'` insert, which re-applies after a move into another document
 * and is handed no options.
 */
type Styles = CSSResultGroup | CSSResultGroup[] | string | null;
type StyledClass = { styles?: Styles; [GIVEN]?: Styles };
/** A tag's `styles` OPTION, remembered once on its class (define's options are per tag); module-local, never mangled. */
const GIVEN = Symbol();
/** OWN property only: a subclass must not read its base's remembered option (`styles-inheritance` is the same trap). */
const given = (owner: StyledClass) => (Object.hasOwn(owner, GIVEN) ? owner[GIVEN] : undefined);
export const adoptStyles = (element: StyledElement, options?: { styles?: Styles }) => {
  if (__DEV__ && notAnElement(element))
    throw new TypeError(misuse('adoptStyles', 'adopt-not-element', __DEV__ && PROSE['adopt-not-element'](String(element))));
  const owner = element.constructor as unknown as StyledClass;
  const option = options?.styles;
  /**
   * Remembered for the `'adopted'` insert, which is handed no options: once on the CLASS (a `define` tag's option is the same for every
   * element — no write on a component's creation path), and on the ELEMENT only where it differs from its class's (an
   * `init({ host, styles })` that varies per element). `null` means none. A class used both with and without the
   * option re-styles, after a move, with its remembered option: documented.
   */
  if (option !== undefined) {
    const mine = given(owner);
    if (mine === undefined) owner[GIVEN] = option;
    else if (mine !== option) (element as StyledElement & { _$y$?: Styles })._$y$ = option;
  }
  return applyStyles((option !== undefined ? option : owner.styles) as CSSResultGroup, element);
};
/** The `'adopted'` insert: after a move into another document, the element's styles as its setup chose them, applied again. */
const restyle = (element: StyledElement) => {
  const owner = element.constructor as unknown as StyledClass;
  const own = (element as StyledElement & { _$y$?: Styles })._$y$;
  const mine = given(owner);
  return applyStyles((own !== undefined ? own : mine !== undefined ? mine : owner.styles) as CSSResultGroup, element);
};

/**
 * After a kept move: the light hoist where the element now is, unless its root has it (a reorder inside one root, the
 * common move). An instance with a shadow root took its styles with it.
 */
const hoistAgain = (element: StyledElement & { _$r$?: ShadowRoot }, _key: string, styles: CSSResultGroup | CSSResultGroup[] | string) => {
  const hoisted = (element.constructor as unknown as Record<string, WeakMap<Node, Document>>)[HOISTED];
  if (hoisted.get(element.getRootNode()) !== element.ownerDocument && !(element._$r$ ?? element.shadowRoot)) applyStyles(styles, element);
};

/**
 * Applies styles to a component, in the component's OWN document and window — never the global
 * `document`, which is the opener's for a component moved into another window (CODE-PRINCIPLES #2).
 *
 * **Shadow DOM:** constructed sheets are adopted by the shadow root; plain strings — and a sheet from
 * ANOTHER window, which a document cannot adopt (the engine throws) — become one
 * `<style data-vm-sheet="styles">` in the root. Idempotent: a re-`init` or the server's copy is reused,
 * and when every style is an adopted sheet the server's `<style>` copy is removed, since it would apply
 * the same rules twice.
 *
 * **Light DOM:** hoisted once per class into the element's ROOT, inside `@scope (tag-name) { … }`, so the rules
 * apply only within that component's subtree and survive renders (which own the element's content). The root is the
 * shadow root the element sits in, or its document. Read at setup, and again
 * after a kept move inside the document (`afterMove`), so a moved component is styled where it is.
 * Unscoped where `@scope` is unsupported (dropping the block would leave the component unstyled); a
 * `<style>` in `<head>` where constructed sheets are unavailable.
 *
 * A falsy member is skipped, so `[base, isDark && darkSheet]` works.
 *
 * @param styles A `css` result, a string of CSS, or an array of those.
 * @param element The element to apply them to.
 */
export const applyStyles = (styles: CSSResultGroup | CSSResultGroup[] | string, element: StyledElement) => {
  if (!styles) return;
  /** Development: styles first, the element second — `applyStyles(this, sheet)` reads naturally and is backwards. */
  if (__DEV__ && notAnElement(element))
    throw new TypeError(misuse('applyStyles', 'apply-not-element', __DEV__ && PROSE['apply-not-element'](String(element))));
  const doc = element.ownerDocument;
  const view = doc.defaultView;
  /** `_$r$` first: a closed shadow root is not reachable through `element.shadowRoot`. */
  const shadowRoot = (element as StyledElement & { _$r$?: ShadowRoot })._$r$ ?? element.shadowRoot;
  const list = (Array.isArray(styles) ? styles : [styles]).filter(Boolean);
  /** Development: an entry that is neither CSS text nor a sheet is named, not met as `value.replace is not a function`. */
  if (__DEV__)
    for (const style of list)
      if (typeof style !== 'string' && !(style as CSSResultGroup).cssText && !(style as CSSResultGroup).styleSheet)
        throw new TypeError(
          misuse('applyStyles', 'apply-not-css', __DEV__ && PROSE['apply-not-css'](typeof style === 'object' ? 'an object with neither cssText nor styleSheet' : `a ${typeof style}`))
        );

  if (shadowRoot) {
    const sheets: CSSStyleSheet[] = [];
    const texts: string[] = [];
    for (const style of list) {
      const sheet = typeof style === 'string' ? undefined : style.styleSheet;
      if (sheet && doc.adoptedStyleSheets && view && sheet instanceof view.CSSStyleSheet) sheets.push(sheet);
      else texts.push(escapeStyleText(typeof style === 'string' ? style : style.cssText));
    }
    if (sheets.length) {
      /**
       * Its own sheets first, then the light children's, the order the document has (adopted sheets follow the page's).
       * At equal specificity a child's `@scope` default beats an unscoped rule by proximity in either order
       * (tests/browser/scope-proximity.test.js). Read only from a root a light child adopted into (the root carries the
       * mark too): reading `adoptedStyleSheets` at every shadow component's setup cost Chrome +21.5% on creating styled
       * shadow components (its getter builds a new array per read), and a fresh root has no light child yet. A root
       * keeps its mark after a move into another document empties its list: the shell then reads an empty list (rare,
       * cheap, and still correct), and the children's re-hoist adds theirs.
       */
      if ((shadowRoot as unknown as Record<string, boolean>)[LIGHT]) {
        const current = shadowRoot.adoptedStyleSheets;
        for (let i = 0; i < current.length; i++) if ((current[i] as unknown as Record<string, boolean>)[LIGHT]) sheets.push(current[i]);
      }
      shadowRoot.adoptedStyleSheets = sheets;
    }
    const existing = shadowRoot.querySelector('style[data-vm-sheet="styles"]');
    if (texts.length) {
      /** `textContent`, never `innerHTML`: this is text, and nothing here should be parsed. */
      const styleElement = existing ?? doc.createElement('style');
      const text = texts.join('\n');
      if (styleElement.textContent !== text) styleElement.textContent = text;
      if (!existing) {
        styleElement.setAttribute('data-vm-sheet', 'styles');
        shadowRoot.appendChild(styleElement);
      }
    } else existing?.remove();
    return;
  }

  /**
   * Hoisted once per document per CLASS (the mark is on the class, the one object two copies of this module both see):
   * light-DOM rules are scoped by tag (`@scope (tag)`), so they apply to every instance of it anyway — per-element
   * styles mean nothing here, and the class is the right key, `styles` option or not.
   */
  const owner = element.constructor as unknown as Record<string, WeakMap<Document | ShadowRoot, Document>>;
  /**
   * The element's root: a shadow root by its node type and `host` (structural, never `instanceof`, which another
   * window's root fails), otherwise its document. The document's own tree answers first: `contains` does not cross a
   * shadow boundary, so it is true exactly there, and `getRootNode()` runs only for an element in a shadow root (it
   * cost up to +4.5% on Chrome creating light components in the document, measured headed against the ablation).
   */
  const node: Node = doc.contains(element) ? doc : element.getRootNode();
  const root = node === doc ? doc : node.nodeType === 11 && 'host' in node ? (node as ShadowRoot) : doc;
  if (!Object.prototype.hasOwnProperty.call(owner, HOISTED)) {
    owner[HOISTED] = new WeakMap();
    /*@__NOINLINE__*/ afterMove(element, HOISTED, hoistAgain, styles);
  }
  if (owner[HOISTED].get(root) === doc) return;
  owner[HOISTED].set(root, doc);

  const supported = !!view && typeof view.CSSScopeRule === 'function';
  /** The styles' source, for the development checks below only: production builds it once, in the class's copy. */
  const raw = __DEV__ ? list.map((style) => (typeof style === 'string' ? style : style.cssText)).join('\n') : '';
  /** Development: a light-DOM component's styles went global for want of `@scope`, once per page. */
  if (__DEV__ && !supported) warnOnce('styles', `<${element.localName}>`, 'no-scope', __DEV__ && (() => PROSE['no-scope'](element.localName)));
  /** Development: `::slotted()` only ever matches inside a shadow root — in light DOM an ordinary selector reaches it. */
  if (__DEV__ && /::slotted\s*\(/.test(withoutText(raw)))
    console.warn(diagnostic('styles', `<${element.localName}>`, 'slotted-light', __DEV__ && PROSE['slotted-light']()));
  /**
   * **Built once per class** (2026-11-25), kept on the class as an own property like `HOISTED`: the scoped text and its
   * escaped copy, rebuilt only if scope support or the tag differs (a constructor defined under two names, in two
   * registries, scopes each name). A class keeps the first styles it was given, as its adopted sheet and its hoisted
   * roots already do. Building both for every instance made the light hoist 15-19% slower than a per-class copy
   * (measured, Chromium, client and served, cold and steady, 2026-11-25).
   */
  const memo = owner as unknown as Record<string, [boolean, string, string, string, string, string]>;
  let known = Object.prototype.hasOwnProperty.call(memo, SCOPED) ? memo[SCOPED] : undefined;
  if (known === undefined || known[0] !== supported || known[1] !== element.localName) {
    /**
     * The tag as a selector: a custom element name may hold `.`, which CSS reads as a class: `@scope (x-a.b)` scoped
     * nothing of `<x-a.b>` and styled a stray `<x-a class="b">` (Chromium, Firefox, WebKit, 2026-11-23). Every ASCII
     * character outside an identifier is escaped, by hand (no `CSS.escape` on a server), so a name rule that allows
     * more punctuation needs no second fix; the server serves this same text, so the client still finds its copy. The
     * DOCUMENT's copy is that block inside `@layer vera` (see `LAYER_ORDER`); a shadow root's is the block alone, as
     * before: wrapped there it cost creating a shadow root of 20 light classes 2–5% on WebKit, measured headed, and a
     * root's own CSS still overrides a default by specificity, as it always has.
     */
    const tag = element.localName.replace(/[^\w\-\x80-\uffff]/g, '\\$&');
    const cssText = forLightDom(list.map((style) => (typeof style === 'string' ? style : style.cssText)).join('\n'), supported ? ':scope' : `:where(${tag}):nth-child(n)`);
    const text = supported ? `@scope (${tag}) {\n${cssText}\n}` : cssText;
    const layered = `@layer vera {\n${text}\n}`;
    memo[SCOPED] = known = [supported, element.localName, text, escapeStyleText(text), layered, escapeStyleText(layered)];
  }
  const scoped = known[2];
  /**
   * **The server's copy of this block in this shadow root** (`@verajs/ssr` serves it as `data-vm-sheet="light"`, with
   * this exact text, among the `<style>` elements that open the root), replaced by the adopted sheet in the same task, so
   * the root never has a frame without the block and never keeps two. Found by walking the root's leading `<style>`
   * children, never a selector query (an empty `querySelectorAll` per class per root cost up to 2.2 points of hydration,
   * measured). Read once per class per root: the hoisted mark above returns before this for every later instance.
   */
  let served: Element | null = null;
  if (root !== doc) {
    const text = known[3];
    for (let child = (root as ShadowRoot).firstElementChild; child !== null && child.localName === 'style'; child = child.nextElementSibling)
      if (child.getAttribute('data-vm-sheet') === 'light' && child.textContent === text) {
        served = child;
        break;
      }
  } else if (__DEV__ && view !== null && typeof (view as Window & { CSSLayerStatementRule?: unknown }).CSSLayerStatementRule === 'function' && layersUnplaced(doc, view))
    /**
     * Development: re-checked at each new class, so CSS that arrives later is read too. Only where the engine has the
     * rule's class: an environment without one (the server's DOM, jsdom) parses no layers, so there is nothing to read.
     */
    warnOnce('styles', '<head>', 'layer-order', __DEV__ && (() => PROSE['layer-order'](LAYER_ORDER)));
  /**
   * One constructed sheet per class per DOCUMENT, in that document's own window: a root adopts only a sheet its document
   * constructed (one sheet shared across documents would throw for a root in an iframe or a popped-out window), and every
   * root of one document can adopt the same one. A sheet built and parsed per root cost hydration of 200 served roots of
   * two light classes 400 parses; sharing it read −20.1% (Chrome), −9.3% (Firefox), −25.4% (WebKit) against building one
   * per root, measured headed.
   */
  if (root.adoptedStyleSheets && view) {
    const sheets = owner as unknown as Record<string, WeakMap<Document, CSSStyleSheet>>;
    const key = root === doc ? LAYERED_SHEETS : LIGHT_SHEETS;
    if (!Object.prototype.hasOwnProperty.call(sheets, key)) sheets[key] = new WeakMap();
    let sheet = sheets[key].get(doc);
    if (sheet === undefined) {
      sheet = new view.CSSStyleSheet();
      sheet.replaceSync(root === doc ? known[4] : scoped);
      sheets[key].set(doc, sheet);
    }
    if (root !== doc) (sheet as unknown as Record<string, boolean>)[LIGHT] = (root as unknown as Record<string, boolean>)[LIGHT] = true;
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    served?.remove();
  } else if (served === null) {
    const styleElement = doc.createElement('style');
    styleElement.textContent = root === doc ? known[5] : known[3];
    (root === doc ? doc.head : root).appendChild(styleElement);
  }
};

/**
 * **The module.** `wire([renderer, styles])`. Priority 50 is the default-implementation convention. Two parts: the
 * `'init'` insert adopts the styles at setup, and the `'adopted'` insert re-applies them when a component moves into
 * another document — a move empties a shadow root's `adoptedStyleSheets`, and the way back does not restore them
 * (BROWSER-LEDGER 2026-10-22). (2026-10-26: `'adopted'` replaced styles' one-off `$rs` hook once a second module,
 * `multiWindow`, needed to hear a move.)
 */
export const styles = [
  { name: '@verajs/styles', on: 'init' as const, fn: adoptStyles as never, priority: 50 },
  { name: '@verajs/styles', on: 'adopted' as const, fn: restyle as never, priority: 50 },
];

/** Development: `adoptStyles` is not the module — `wire` names `styles` instead (see the renderer's `renderInto` mark). */
if (__DEV__) {
  (adoptStyles as unknown as { $module?: string }).$module = 'styles';
  /** Claims the `styles` option for core's development unknown-option check. */
  (adoptStyles as unknown as { $keys?: string[] }).$keys = ['styles'];
}
