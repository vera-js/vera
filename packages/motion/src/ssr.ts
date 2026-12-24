/**
 * SSR emission — the write-path's stage 7, closing the first-frame defect.
 *
 * Motion had no server story at all: a `fade-up` element arrived visible, snapped hidden when JS
 * activated, then animated. Under generated CSS the animation IS the initial frame — the seek is
 * `animation-delay: calc(var(--vm-p, 0) * -1s)`, the variable's initial value is 0 by `@property`
 * (and by the calc's own fallback where `@property` is unsupported or stripped), so a
 * server-rendered page paints frame 0 correctly with no JavaScript. No second mechanism to keep
 * in step: this pass runs the SAME parser and the SAME generator the client runs, and the content
 * hash is FNV-1a over the same text, so the client re-derives every name byte for byte and its
 * own delivery simply takes over.
 *
 * **The no-JS guard is a neutralizer, never a gate** (§7, measured reasoning): rules are emitted
 * unguarded and `@media (scripting: none) { [data-vm-motion] { animation: none } }` lands LAST in each
 * emitted sheet, so a no-JS visitor sees the natural state — while an engine predating the
 * `scripting` feature (unknown feature → query false → neutralizer inert) still animates when JS
 * runs. Gating on `(scripting: enabled)` would have killed all motion on every older browser WITH
 * JavaScript: a far larger population than the guard protects.
 *
 * Runs under any DOM — the vera SSR shim, or jsdom — because the parser it shares with the client
 * validates selectors through the document in scope. Node with no DOM installed is not enough.
 */
import { warnUnknownOptions } from '@verajs/shared-utils';
import { RENDER_MOTION } from './options.js';
import { parseMotion, MOTION_ATTR } from './parse.js';

import { generateSimple, inlineCssFor } from './generate.js';

import { STAGGER_PROPERTY } from './registry.js';
import { SEEK_REST } from './rest.js';

import { pageProblem, problemLine, registerVocabulary, setProblemReporter } from './schema.js';
import type { DroppedElement, Generated, MotionServerPage, MotionServerTree, Range, RenderMotionOptions, RenderMotionReport } from './types.js';
import { accept } from './host/register.js';
import type { VocabularyItem } from './host/vocabulary.js';

declare const __DEV__: boolean;



/** The seams a connector needs to register vocabulary, with everything engine-shaped inert. */
const ssrSeams = (problems: { code: string; args: readonly string[] }[]): object => {
  /**
   * What the connectors contributed, as the kernel keeps it: the lean host's modules (`motion`, `intersection`,
   * `scroll`, the packs) contribute and read seams when wired, so a server pass given the page's own wire must answer
   * them.
   */
  const held = new Map<string, unknown>();
  const seams = {
    _$seams$: true,
    /**
     * Answers as the engine layer does: a bridged pack (`presets`, `interactions`) asks `seam('reactivity')` and hands
     * its item to what it gets. A connector runs with these seams; a descriptor is dropped, as `directive` drops it.
     */
    seam: (name: string) =>
      name === 'reactivity' ? { push: (item: unknown): void => void (typeof item === 'function' && item(seams)) } : held.get(name),
    contribute: (name: string, value: unknown): void => {
      if (held.has(name)) problems.push({ code: 'kernel-seam-taken', args: [name] });
      else held.set(name, value);
    },
    setParse: (): void => {},
    setEvalExpr: (): void => {},
    directive: (): void => {},
    action: (): undefined => undefined,
    reject: (_el: unknown, _directive: string, code: string, args?: readonly unknown[]): void => {
      problems.push({ code, args: (args ?? []).map(String) });
    },
  };
  return seams;
};

/** One root's collected sheet: insertion-ordered, deduped by the client's own registry keys. */
type Sheet = Map<string, string>;

/** DOUBLED selectors — a single-attribute tail loses on specificity to every element rule
 *  (0-1-0 vs 0-2-0); doubled it ties and wins on order. Reduced motion first, scripting last —
 *  order between them is indifferent (both neutralize), the pair pins after every rule. */
const NEUTRALIZERS =
  /** The server copy of the reduced tail — THE THIRD ADDRESS of this fix (per-hash in `generate.ts`,
   *  the pinned tails in `runtime.ts`, and here). The selectors are a deliberate duplication: the server emits
   *  without the runtime. If the exclusion changes, it changes in three places or the server and client disagree
   *  about what reduced motion means. The declarations are one constant (`rest.ts`), which needs no runtime. */
  '@media (prefers-reduced-motion: reduce) { :root:not([data-vm-force]) [data-vm-motion][data-vm-motion], ' +
  `:host(:not([data-vm-force])) [data-vm-motion][data-vm-motion] { ${SEEK_REST} } }\n` +
  '@media (scripting: none) { [data-vm-motion][data-vm-motion] { animation: none; } }';

/**
 * Collects one element's rules into its root's sheet, in the client's acquisition order — groups,
 * segment keyframes, the element rule, then the media switches. The switches AFTER the element
 * rule is the cascade invariant from stage 5b: they tie it on specificity, so sheet source order
 * decides, and a switch emitted first loses everywhere, silently.
 */
/**
 * Returns false if any rule was REFUSED, meaning this element must not be marked.
 *
 * **First body wins, and a mismatch is refused rather than overwritten.** These were unconditional
 * `set` calls until 2026-09-13, which is the client registry's defect with the sign flipped: there
 * the second body was dropped, here the second body OVERWROTE the first, and every element already
 * marked with that hash silently rendered with the newcomer's animation. Worse than the client's
 * version in one specific way — the two engines disagreed about which body owns a name, so a page
 * that server-rendered one animation would hydrate into the other.
 *
 * First-wins matches `registry.ts`'s `acquire` exactly, which is the property that matters: the
 * server and the client must resolve a contested name the same way or hydration diverges.
 */
const collect = (sheet: Sheet, generated: Generated): boolean => {
  let refused = false;
  const put = (key: string, text: string): void => {
    if (!text) return;
    const existing = sheet.get(key);
    if (existing === undefined) sheet.set(key, text);
    else if (existing !== text) refused = true;
  };
  if (generated.mode === 'transition') {
    /** Base, active, no-JS — the order IS the mechanism (specificity ties, later wins). A
     *  no-JS visitor gets the ACTIVE values statically: the base state is the hidden one. */
    put(`${generated.hash}#b`, generated.elementRule);
    put(`${generated.hash}#t`, generated.armedRule);
    put(`${generated.hash}#on`, generated.activeRule);
    put(`${generated.hash}#nj`, generated.noJsRule);
    put(`${generated.hash}#rm`, generated.reducedRule);
    return !refused;
  }
  for (const group of generated.groups) put(group.hash, group.rule);
  for (const segment of generated.segments) {
    for (const rule of segment.rules) put(rule.hash, rule.rule);
  }
  put(`${generated.hash}#el`, generated.elementRule);
  for (const [i, segment] of generated.segments.entries()) {
    put(`${generated.hash}#m${i}`, segment.media);
  }
  put(`${generated.hash}#n`, generated.nativeRule);
  return !refused;
};

/**
 * **The one style element this call owns in a root**, marked exactly as the client's fallback path marks its own
 * (`data-vm-sheet`), deliberately the SAME marker: on an engine without constructed sheets the client finds this element
 * and takes it over, and on one with them the adopted sheet simply outranks it on cascade order.
 *
 * Found by its call's tag (`pass`): a standalone `renderMotion` writes an untagged
 * `data-vm-sheet="motion"`, the whole-page `renderHostMotion` (`@verajs/motion/ssr`) one tagged `data-vm-pass="host"`.
 * Each call finds and rewrites only its own, so a re-run converges and never rewrites the other call's rules.
 */
const sheetIn = (root: MotionServerTree, pass: string | null): HTMLStyleElement | undefined => {
  const parent = root.nodeType === 9 ? (root as MotionServerPage).head : (root as ShadowRoot);
  for (const child of parent.children) {
    if ((child as HTMLElement).dataset?.['vmSheet'] === 'motion' && child.getAttribute('data-vm-pass') === pass) return child as HTMLStyleElement;
  }
  return undefined;
};

/** Whether a server call wrote its sheet in this tree (`renderMotion`'s or either of `renderHostMotion`'s): its direct children only. */
export const holdsSheet = (root: MotionServerTree): boolean => {
  for (const child of (root.nodeType === 9 ? (root as MotionServerPage).head : (root as ShadowRoot)).children) {
    if (child.hasAttribute('data-vm-sheet')) return true;
  }
  return false;
};

/** The directives' security marker, never namespaced (`@verajs/directives/core`, which this package does not import). */
const UNTRUSTED = '[data-vd-untrusted]';

/**
 * **What `data-vd-untrusted` covers in one tree**: the test for an element on or under it, or null when the tree holds
 * none, so a tree with no marker costs one query and no element is asked. A server pass serves nothing it covers, as the
 * client starts nothing there, and does not walk a shadow root whose host it covers: everything inside is covered too.
 */
export const untrustedIn = (root: MotionServerTree): ((element: Element) => boolean) | null =>
  root.querySelector(UNTRUSTED) ? (element) => element.closest(UNTRUSTED) !== null : null;

/** A written `<style>` takes the page's nonce, one kept from an earlier run too: a nonce is one response's. */
const withNonce = <E extends Element>(style: E, nonce: string | undefined): E => {
  if (nonce !== undefined) style.setAttribute('nonce', nonce);
  return style;
};

const styleIn = (root: MotionServerTree, doc: MotionServerPage, pass: string | null, nonce: string | undefined): HTMLStyleElement => {
  let style = sheetIn(root, pass);
  if (!style) {
    style = doc.createElement('style');
    style.dataset['vmSheet'] = 'motion';
    if (pass !== null) style.setAttribute('data-vm-pass', pass);
    (root.nodeType === 9 ? (root as MotionServerPage).head : (root as ShadowRoot)).appendChild(style);
  }
  return withNonce(style, nonce);
};

/**
 * **A rule's text as it may stand in a page: every `<` written as the CSS escape for it** — but one. The HTML parser ends
 * a `<style>` at its end tag whether or not CSS is inside a string, so a string's `<` has to be text to HTML too. `\<` is
 * a `<` already and becomes the same escape; any other escape is stepped over, so `\\<` is a backslash and then a `<`.
 * Inside a string the escape is the same character to CSS.
 *
 * **The one `<` kept is a width band's own**, `(width < 561px)`: the half-open range query both engines pin, which this
 * pass writes from numbers (no author text reaches it), and which cannot end an element (no `/` follows). Outside a
 * string `\3c ` is an escaped IDENTIFIER in CSS's tokenizer, not the `<` delimiter, so the escaped query is an unknown
 * condition, false at every width (Chromium, Firefox and WebKit keep its text and never match it), and the band would
 * never apply on a server-rendered page; `tests/browser/motion-ssr-bands.test.js` shows it in each engine. Kept by
 * its exact shape, digits and `px` only; every other `<` is escaped. The `@property` text is this module's own and is
 * not passed through here.
 */
export const inert = (css: string): string =>
  /** Only a `<` is ever changed, so a sheet without one is its own answer: no scan of every escape on every render
   *  (renderHostMotion's 100-element steady render, 2026-12-14: the band-shaped pass cost about 1% of it). */
  css.includes('<') ? css.replace(/\\[^]|\(width < (?=\d+px\))|</g, (m) => (m === '<' || m === '\\<' ? '\\3c ' : m)) : css;

/**
 * Carries this pass's problems to the browser console, for the author who is looking at a page
 * rather than at a server terminal.
 *
 * **The escaping is the load-bearing part, and it is not cosmetic.** A problem's arguments are
 * author content — selectors, property names, attribute values, and on a data-driven page values
 * that came from a database. Interpolating those into a `<script>` is an injection site: `textContent`
 * does NOT escape inside a script element (the HTML parser treats it as raw text), so a value
 * containing `</script>` would close the block and everything after it would parse as markup. Every
 * argument therefore goes through `JSON.stringify` with `<` escaped to `<`, which is inert
 * inside a string literal and cannot end the element. `tests/motion-ssr-diagnostics.test.mjs` feeds
 * it a breakout attempt on purpose.
 *
 * One grouped message, never one call per problem: *"a channel that reports once lies about
 * completion"* — an author who fixes the first of four and re-renders should see the other three,
 * not discover them one render at a time.
 */
const emitDiagnostics = (
  doc: MotionServerPage,
  problems: readonly { code: string; args: readonly string[] }[],
  options: RenderMotionOptions
): void => {
  /** Nothing to say costs nothing: a clean page carries no script at all. */
  if (!problems.length) return;
  /**
   * Read off the REALM rather than a bare `process` global (CODE-PRINCIPLES §2, and this package
   * carries no Node types): server rendering is mostly done in Node, but the module must still
   * compile and run where `process` is simply absent, and there it counts as development.
   */
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env;
  const wanted = options.diagnostics ?? env?.['NODE_ENV'] !== 'production';
  if (!wanted) return;

  /**
   * Each line is `problemLine()`'s — the client reporter's format, so a page reads one shape whichever side found the
   * problem: the sentence in development, the bare code with its arguments in production. The prefix lives in that
   * one formatter, and `tests/diagnostics-convention.test.mjs` asserts every line it builds starts `[vera]` (the
   * literal-first-argument rule this script used to satisfy by prefixing at the log call). No summary header: every
   * line already names its code and `server render`.
   */
  const lines = problems.map(({ code, args }) => problemLine(code, args, 'server render'));
  /** `<` is the only character that can end a raw-text element; escaping it is sufficient and
   *  leaves the text readable in devtools. `U+2028`/`U+2029` are JSON-legal but break older
   *  parsers as literal line terminators, so they go too. */
  const payload = JSON.stringify(lines)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const script = doc.createElement('script');
  if (options.nonce !== undefined) script.setAttribute('nonce', options.nonce);
  script.setAttribute('data-vm-diagnostics', '');
  script.textContent =
    `(function(){var m=${payload};for(var i=0;i<m.length;i++)console.warn(m[i]);})();`;
  (doc.body ?? doc.head ?? doc.documentElement)?.appendChild(script);
};

/**
 * Emits generated motion CSS for a server-rendered document, in place.
 *
 * Marks every in-scope `data-vd-motion` element with its content-hash identity (`data-vm-motion`) and
 * writes one `<style data-vm-sheet>` per tree that needs one — the document's into `<head>`,
 * and one INSIDE each open shadow root holding motion elements, because keyframes resolve per
 * tree scope (measured; the same fact that shapes the client registry). `@property` declarations
 * go in the document sheet only — registration is document-global in every engine — and each
 * sheet ends with the `(scripting: none)` neutralizer, last because its position IS its function.
 *
 * Closed shadow roots are invisible here exactly as the platform hides them; their elements keep
 * the client-only behavior.
 *
 * **It takes a `Document` or a page `parsePage` parsed** (`MotionServerPage`, typed through every helper it reaches).
 */
export const renderMotion = (doc: MotionServerPage, options: RenderMotionOptions = {}): RenderMotionReport => {
  if (__DEV__) warnUnknownOptions('motion', 'renderMotion()', options, RENDER_MOTION);
  return serveMotion(doc, options, null);
};

/**
 * **`renderMotion` with its call's tag** (`pass`, `styleIn` above): `null` for a standalone call, `'host'` for the
 * whole-page `renderHostMotion`. An element another server call marked on this document (a name none of this call's
 * own rules hold) is left as it is and named once (`motion-ssr-served-twice`), so no element is served twice.
 */
export const serveMotion = (doc: MotionServerPage, options: RenderMotionOptions, pass: string | null): RenderMotionReport => {
  const problems: { code: string; args: readonly string[] }[] = [];
  setProblemReporter((code, args) => problems.push({ code, args: (args ?? []).map(String) }));
  /**
   * **A document without a real `<head>` is not a page, and is refused** (2026-11-27): the server DOM's global
   * `document` (a render returns a string, so that document never holds the page; its `head` only hoists styles) and
   * an XML document (`head` is null). The document sheet goes into `head`'s children, so both threw a bare TypeError
   * once a motion element was found, and the server DOM's answered nothing for an empty body. Checked once per call,
   * on the document only: a shadow root is its own sheet's parent.
   */
  if (!doc.head?.children) {
    pageProblem('motion-ssr-not-a-page');
    return { rendered: 0, skipped: 0, rules: 0, problems };
  }

  const seams = ssrSeams(problems) as { contribute(name: string, value: unknown): void; seam(name: string): unknown };
  /**
   * **A scroll pack's rows reach THIS parse** (2026-12-07): each bundle inlines its own vocabulary registry, so a pack
   * (`paint`, `path`, `sequence`) wired on the page registers into the scroll bundle's, which this pass never reads. The
   * registrar is contributed before the wire runs, so the scroll driver finds it and leaves it alone, and every pack,
   * before or after the driver, lands here. Tick functions run only in a browser, so they are not taken.
   */
  seams.contribute('motion-vocabulary', { push: (item: VocabularyItem): number => accept(item) });
  for (const entry of options.wire ?? []) {
    if (typeof entry === 'function') (entry as (s: object) => void)(seams);
    else registerVocabulary(entry as never);
  }

  /** The page's breakpoints, as `scroll({ breakpoints })` resolved them in its own bundle (undefined: the defaults). */
  const breakpoints = (seams.seam('motion-scroll-breakpoints') as (() => ReadonlyMap<string, Range>) | undefined)?.();
  const sheets = new Map<MotionServerTree, Sheet>();
  const varNames = new Set<string>();
  /**
   * **One generation per distinct value, for this call only.** `generateSimple` reads only what the value says (the
   * parsed animations and settings), so equal values generate equal rules; the parse stays per element, because an
   * element's own facts (its namespace, its stagger position) and its own problems are read there. Local to this call,
   * so nothing outlives a render. A page of 100 elements over 10 values: 10 generations, not 100.
   */
  const generatedFor = new Map<string, Generated | null>();
  let rendered = 0;
  let skipped = 0;
  let twice = false;

  const walk = (root: MotionServerTree): void => {
    /**
     * A root a server pass marked carries `data-vm-served` (on `<html>`, or on a shadow root's host), so a root without
     * it holds no served element and skips the per-element mark read. That read was the whole of the check's cost: 100
     * `getAttribute` calls cost a 100-element render 20 to 30 µs on jsdom (+2 to 3.6% per call), and one attribute test
     * per root takes it back. A mark, not the sheet, because a page whose sheets were stripped still holds served
     * elements. The limit: served elements lifted out of their page into a new document carry their marks but not the
     * root's tag, so a pass there that finds the root untagged serves them again and names nothing (main never named
     * them either); catching that would put the per-element read back on every page. A page `parsePage` parsed has no
     * `<html>` element to carry the mark, so there every element's own is read, and a later pass over its string as a full
     * document knows it by the sheet in its head.
     */
    const host = root.nodeType === 9 ? (root as MotionServerPage).documentElement : (root as ShadowRoot).host;
    const served = host ? host.hasAttribute('data-vm-served') || holdsSheet(root) : true;
    let marked = 0;
    const untrusted = /*@__NOINLINE__*/ untrustedIn(root);
    for (const el of root.querySelectorAll(`[${MOTION_ATTR}]`)) {
      if (untrusted?.(el)) continue;
      /** `only`: an element another pass serves (the lean host's play elements) is left to it, unmarked here. */
      if (options.only && !options.only(el)) continue;
      const mark = served ? el.getAttribute('data-vm-motion') : null;
      if (mark !== null && !(sheetIn(root, pass)?.textContent ?? '').includes(`"${mark}"`)
        && ![...el.children].some((child) => child.getAttribute('data-vm-for') === mark)) {
        if (!twice) problems.push({ code: 'motion-ssr-served-twice', args: [pass === null ? 'renderHostMotion' : 'renderMotion'] });
        twice = true;
        continue;
      }
      /**
       * **The parse context is what was missing, and the channel below is downstream of it.**
       * `parseMotion` collects every element-level refusal into `context.dropped` (for an element
       * whose whole value failed) or onto `parsed.rejected` (for one that partly survived). This
       * call passed `{}`, so `context.dropped?.push(…)` was a no-op and **every element-level
       * diagnostic the server produced was discarded** — a bad easing, an out-of-range number, an
       * unknown property, a malformed object: ten hostile values measured, zero problems reported.
       * The element was silently skipped or silently rendered wrong, and `renderMotion`'s `problems`
       * only ever carried page-level codes. The client drains both lists; this now does the same.
       */
      const dropped: DroppedElement[] = [];
      const value = el.getAttribute(MOTION_ATTR) ?? '';
      const parsed = parseMotion(el, value, { dropped, breakpoints });
      for (const entry of dropped) {
        for (const r of entry.rejected) {
          problems.push({ code: r.code, args: [r.where ?? '', ...r.args].map(String) });
        }
      }
      if (parsed) {
        for (const r of parsed.rejected) {
          problems.push({ code: r.code, args: [r.where ?? '', ...r.args].map(String) });
        }
      }
      let generated = parsed ? generatedFor.get(value) : null;
      if (parsed && generated === undefined) generatedFor.set(value, (generated = generateSimple(parsed)));
      if (!generated || (!generated.groups.length && generated.mode !== 'transition')) {
        /**
         * An element with keyframes and no rules is named: it arrives as the page's own CSS draws it, and the client then
         * jumps it to its first frame. A tick function alone draws nothing here and says nothing. The other refusal is the
         * client's own, in its words.
         */
        if (parsed?.animations.length && !generated) {
          const measured = parsed.animations.some((a) => [a, ...a.bands].some((b) => b.keyframes.some((f) => f.positionUnit !== '%')));
          problems.push({ code: measured ? 'motion-ssr-needs-layout' : 'motion-inexpressible', args: [] });
        }
        skipped++;
        continue;
      }
      /** A dropped curve is reported where the client reports it, so a server render and an
       *  activation name the same places. */
      if (generated.misaligned) {
        for (const where of generated.misaligned) problems.push({ code: 'motion-ease-misaligned', args: [where] });
      }
      /**
       * A `%` stagger is knowable server-side (index × step, no geometry), so frame 0 paints
       * STAGGERED — the offset var goes out inline. Geometry staggers (px/vh) need the scroll
       * window; those elements paint unstaggered at frame 0 and the client's first measure
       * corrects, which beats not painting at all.
       */
      /**
       * Tier N is NEVER pre-opted from the server, deliberately: a view timeline on a page
       * without scrollable overflow is INACTIVE and paints NOTHING — not even the base frame —
       * and rendered height is unknowable here. The #n rule still ships in the sheet; the
       * client opts eligible elements in after confirming the scroller scrolls, and the
       * upgrade is seamless because both tiers compute the same number.
       */
      if (parsed!.stagger && parsed!.stagger.positionUnit === '%') {

        (el as HTMLElement).style.setProperty(STAGGER_PROPERTY, String(parsed!.stagger.position / 100));
      }
      /**
       * The reduced-motion rest is in the rules (`generate.ts`): a scrub's static rest in its element rule, a transition
       * held at its start under its own name. Only a progress between 0 and 1 on a transition is said here: it has no
       * keyframes to stop at, and is refused by name.
       */
      const hold = parsed!.settings['hold'];
      if (generated.mode === 'transition' && typeof hold === 'number' && hold > 0 && hold < 1) {
        problems.push({ code: 'motion-hold-transition-number', args: ['hold'] });
      }
      if (options.inline) {
        /** The fragment-cacheable form: rules travel WITH the element (RenderMotionOptions).
         *  A matching child is left alone, so re-rendering already-rendered markup — the
         *  fragment-cache flow this mode exists for — is idempotent. */
        let style: Element | null = null;
        for (const child of el.children) {
          if (child.localName === 'style' && child.getAttribute('data-vm-sheet') === 'inline') {
            style = child;
            break;
          }
        }
        if (!style) {
          style = doc.createElement('style');
          style.setAttribute('data-vm-sheet', 'inline');
          el.prepend(style);
        }
        withNonce(style, options.nonce);
        if (style.getAttribute('data-vm-for') !== generated.hash) {
          style.setAttribute('data-vm-for', generated.hash);
          style.textContent = inert(inlineCssFor(generated));
        }
      } else {
        let sheet = sheets.get(root);
        if (!sheet) sheets.set(root, (sheet = new Map()));
        /**
         * A refusal means this element goes UNMARKED, not merely unstyled: the marker IS the
         * selector, so writing it would hand the element whichever body legitimately owns that
         * name — it would animate, with the wrong animation. Counted as skipped, which is what
         * `renderMotion` already reports for an element it could not serve.
         */
        if (!collect(sheet, generated)) {
          skipped++;
          continue;
        }
        for (const v of generated.vars) varNames.add(v.name);
      }
      el.setAttribute('data-vm-motion', generated.hash);
      /** Pre-ARMED on the server: first paint already has base, so no change ever fires and
       *  the client's arming frame is unnecessary — reversals work from the first script. */
      if (generated.mode === 'transition') el.setAttribute('data-vm-armed', '');
      rendered++;
      marked++;
    }
    if (marked && !served) host!.setAttribute('data-vm-served', '');
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot && !untrusted?.(el)) walk(el.shadowRoot);
    }
  };
  walk(doc);

  let rules = 0;
  for (const [root, sheet] of sheets) {
    const parts = [...sheet.values()];
    /**
     * `@property` in the DOCUMENT sheet only — its registration reaches shadow trees in all
     * three engines (measured, `keyframes-tree-scope.test.js`), so a shadow sheet repeating it
     * would be duplication, and shadow-only pages still get it because the document sheet is
     * created whenever any tree rendered.
     */
    const declarations = root === doc
      ? [...varNames].map((name) =>
        `@property ${name} { syntax: '<number>'; inherits: false; initial-value: 0; }`)
      : [];
    rules += parts.length;
    styleIn(root, doc, pass, options.nonce).textContent =
      [...declarations, ...parts.map(inert), NEUTRALIZERS].join('\n');
  }
  /** Shadow trees rendered but the document tree did not: the `@property` block still needs a
   *  home in `<head>`, or timed modes degrade to midpoint-flips everywhere. */
  if (varNames.size && !sheets.has(doc)) {
    styleIn(doc, doc, pass, options.nonce).textContent =
      [...[...varNames].map((name) =>
        `@property ${name} { syntax: '<number>'; inherits: false; initial-value: 0; }`),
      NEUTRALIZERS].join('\n');
  }

  emitDiagnostics(doc, problems, options);

  return { rendered, skipped, rules, problems };
};
