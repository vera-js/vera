/**
 * The interaction catalog.
 *
 * The cost model holds throughout: plain events are pure delegation (zero per-element work);
 * reflections are one engine-owned hook each; `state`/`every`/`sync`/`persist`/focus are
 * setup-only or setup+apply. Nothing here touches the renderer — adjectives, never nouns.
 */
import { dual } from './dual.js';
import { INTERACTIONS } from './options.js';
import { diagnostic, isRefreshGate, refusesUrl, SHARED, warnUnknownOptions } from '@verajs/shared-utils';
import type { RefreshGate } from '@verajs/shared-utils';
import { isObject, sameValue } from './parse.js';
import type { Ctx, Directive } from './types.js';

/* ── reflections ─────────────────────────────────────────────────────────────────────────── */

/** `show` reflects to `hidden`; the engine's adopted base rule makes `hidden` unbeatable (§20.2). */
const show: Directive = {
  name: 'show',
  value: 'expression',
  docs: { summary: 'Shows the element while the expression is truthy.', example: 'data-vd-show="open"' },
  /** Declarative: the server writes this reflection, so it is right before any JS runs. */
  ssr: true,
  apply(el, value) {
    /**
     * **`hidden` is an HTMLElement IDL property, so on an SVG child it sets an inert expando** —
     * no attribute is written, the base sheet's `[hidden]` rule never matches, and the element
     * stays visible in silence. §16's ledger promised this fallback ("`show` falls back to
     * `display:none` where `hidden` has no effect") and the code did not have it. The namespace
     * is the realm-safe test — `instanceof` asks about THIS realm's HTMLElement, which is wrong
     * for an adopted node.
     */
    if (el.namespaceURI === 'http://www.w3.org/1999/xhtml') {
      (el as HTMLElement).hidden = !value;
      return;
    }
    const style = (el as unknown as { style?: CSSStyleDeclaration }).style;
    if (!style) return;
    if (value) style.removeProperty('display');
    else style.setProperty('display', 'none');
  },
};

const classDirective: Directive = {
  name: 'class',
  value: 'object',
  docs: { summary: 'Toggles classes from an object of name: expression.', example: 'data-vd-class="{ is-open: open }"' },
  /** Declarative: the server writes this reflection, so it is right before any JS runs. */
  ssr: true,
  apply(el, value, ctx) {
    if (!isObject(value as never)) {
      ctx.reject('class-not-object');
      return;
    }
    const entries = value as Record<string, unknown>;
    /** classList, never className — SVG's className is an SVGAnimatedString (design §16). */
    for (const name of Object.keys(entries)) el.classList.toggle(name, !!ctx.eval(entries[name]));
  },
};

/**
 * `style` sets properties from an object of prop: expression — custom properties included.
 *
 * **A value that can make the browser fetch is refused by default** (`refusesUrl`, shared with motion): `url(`, the
 * rest of the image-sourcing family, and any backslash (an escape can spell `url(`). A style attribute that fetches
 * reports that the page was viewed, and to whom, and `data-vd-style` writes from state markup can reach. The property
 * is removed rather than left at its old value, and the refusal names the property. A builder whose own values load
 * images lifts it at wiring, `interactions({ allowUrls: true })`, never in markup.
 *
 * The authored text is the only check, with no read-back of what the engine serialized: every escape spelling holds a
 * backslash, and the browser row in `tests/browser/directives-style-urls.test.js` holds each engine's serialized form
 * to the authored verdict, so a read per write would buy nothing on any engine measured.
 */
const writeStyles = (el: Element, value: unknown, ctx: Ctx, strict: boolean): void => {
  if (!isObject(value as never)) {
    ctx.reject('style-not-object');
    return;
  }
  const entries = value as Record<string, unknown>;
  const styles = (el as HTMLElement).style;
  for (const prop of Object.keys(entries)) {
    /**
     * A key is a CSS name, as `setProperty` takes it, so `backgroundColor` sets nothing in a browser or on the server.
     * Development says so and names the dashed spelling (Brian, 2026-12-09: a warning, not a conversion, which would
     * cost production bytes and a check per write); production is unchanged (`__DEV__` folds the branch away).
     */
    if (__DEV__ && !prop.startsWith('--') && /[A-Z]/.test(prop)) ctx.reject('style-camel-key', [prop, prop.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())]);
    const v = ctx.eval(entries[prop]);
    if (v === null || v === undefined || v === false) styles.removeProperty(prop);
    else {
      const text = String(v);
      if (strict && refusesUrl(text)) {
        styles.removeProperty(prop);
        ctx.reject('style-url-refused', [prop]);
      } else styles.setProperty(prop, text);
    }
  }
};

/** Two descriptors chosen when the pack is wired, so a write never reads an option: the strict one is the default. */
const style: Directive = {
  name: 'style',
  value: 'object',
  docs: { summary: 'Sets style properties from an object of prop: expression.', example: 'data-vd-style="{ opacity: open ? 1 : 0 }"' },
  /** Declarative: the server writes this reflection, so it is right before any JS runs. */
  ssr: true,
  apply(el, value, ctx) {
    writeStyles(el, value, ctx, true);
  },
};
const styleOpen: Directive = {
  ...style,
  apply(el: Element, value: unknown, ctx: Ctx) {
    writeStyles(el, value, ctx, false);
  },
};

/**
 * The elements a bound text may not be written into, by local name: a script's text is code and a style's is the page's
 * CSS, and the never-shown ones the renderer lists as `NEVER_SHOWN` (`packages/renderer/src/renderer.ts`) are read raw by a
 * browser and written raw by a serializer, so a value there can end its element and put markup in the page. Held equal to
 * the renderer's by `tests/directives-sinks.test.mjs`. By `localName`, since a prefixed `svg:script` is a script too;
 * without case, since an element made as `SCRIPT` is one again when its saved markup is parsed.
 */
const RAW_TEXT = /^(?:script|style|iframe|noscript|xmp|noembed|noframes|plaintext)$/i;

/**
 * `text` writes textContent — never markup, and it REPLACES all children (design §20, minor).
 *
 * **Refused on `RAW_TEXT`'s elements, whatever the value**: a component's template writes those, by the renderer's rules.
 * Decided once, at setup: an ordinary element's write pays nothing for it.
 */
const text: Directive = {
  name: 'text',
  value: 'expression',
  docs: { summary: 'Sets the element text from the expression. textContent, never markup.', example: 'data-vd-text="total"' },
  /** Declarative: the server writes this reflection, so it is right before any JS runs. */
  ssr: true,
  setup(el, ctx) {
    /** Every name `RAW_TEXT` holds is 3 to 9 letters long: an ordinary `b` or `span` is answered by its length alone. */
    const name = el.localName;
    if (name.length < 3 || name.length > 9 || !RAW_TEXT.test(name)) return;
    ctx.reject('text-refused-target', [el.localName]);
    return { apply() {} };
  },
  apply(el, value) {
    const next = value === null || value === undefined ? '' : String(value);
    /** Compare before writing (the list/counts rule, applied to the DOM): an identical write
     *  still replaces the text node — killing the reader's selection and paying a paint for
     *  nothing. Found live: selecting the value in a demo was impossible while any state
     *  churned, because every settle rewrote an unchanged string. */
    if (el.textContent !== next) el.textContent = next;
  },
};

/**
 * `bind-*` — LIST-FREE semantics by VALUE TYPE (§20.4): false/null/undefined removes, true is
 * present-empty, anything else writes the string. `aria-*` always stringifies (aria-expanded
 * needs the literal word "false"). The form four (value/checked/selected/open) write the LIVE
 * property, because the attribute form is only the default. The refuse-list guards the sinks:
 * href/src/srcdoc and any on* are navigation and script; style and class each have their one door.
 */
const FORM_PROPS = new Set(['value', 'checked', 'selected', 'open']);
/**
 * Sinks a bound expression may never reach. Navigation and script: `href`, `src`, `srcdoc`, `xlink:href`, every `on*`;
 * **the submit and fetch sinks** — `formaction`/`action` redirect a POST,
 * `srcset`/`imagesrcset`/`poster`/`data`/`background` fetch, `ping` and `attributionsrc` beacons (the latter registers an
 * attribution source with the URL it names) — which an attribute an author or a CMS writes
 * must not be able to aim; an SVG animation's values (`to`, `from`, `by`, `values`), which put a `javascript:` URL on the
 * link they animate (a click runs it in Chromium 159, Firefox 159 and WebKit 27.2); `http-equiv`, which makes a `<meta>` an
 * instruction to the browser; `sandbox`, where a value can only loosen what the author set; and the two that simply have
 * their own door (`style`, `class`). `hidden` joins them for the same one-door reason: it is `show` with inverted polarity. Every name
 * of the renderer's `URL_SINK` is here (`tests/directives-sinks.test.mjs`).
 *
 * Then every directive's own attribute: written by a bind, data would be a directive's configuration (a request, a swap,
 * another key's value), since a directive restarts when its attribute changes. `data-vd-untrusted` is one of them. Any
 * namespace (`data-acme-vd-x`): a page can hold several kernels, and this pack knows no prefix but its own.
 *
 * **By name, whatever the element and the value, and without case.** Parsed HTML is lower case already, but an SVG
 * attribute set by `setAttributeNS` or an XML import keeps its capitals, and the markup it is saved as is lower-cased when
 * it is parsed again. Only the judging ignores case: the attribute is written as the author spelled it (`viewBox`).
 * Judged as a Set on the lower-cased name and two prefix tests, not one case-blind regular expression: 13 to 19 ns a
 * call faster at setup in Chromium 159, Firefox 159 and WebKit 27.2 (in Node the regular expression read faster; the
 * engines decide).
 *
 * An iframe's `allow` is not here: by name it would be refused on a custom element too, it is bound for real uses, and the
 * browser asks the user for what it names. The rules read the element at setup: an `http-equiv` a script adds later is that
 * script's own.
 */
const REFUSED_BIND = new Set([
  'href', 'src', 'xlink:href', 'action', 'formaction', 'data', 'to', 'from', 'by', 'values', 'srcdoc', 'style', 'class',
  'srcset', 'imagesrcset', 'ping', 'attributionsrc', 'poster', 'background', 'hidden', 'http-equiv', 'sandbox',
]);
/** A directive's own attribute in any namespace (`data-vd-x`, `data-acme-vd-x`), tested on the lower-cased name. */
const DIRECTIVE_ATTR = /^data-(?:.+-)?vd-/;
/**
 * **An iframe's `allow` binds, but its DEVICE features stay within what the author wrote** (Brian, 2026-12-12, the same rule
 * as omni's). A permission an embed gets through `allow` is granted in the TOP site's name: the browser's prompt names the
 * page, not the embed, and a grant the visitor already gave the page reaches the embed with no prompt at all. So state, which
 * a link's query or a server's answer can write, must not be able to hand an embed a camera. Everyday features (fullscreen,
 * autoplay, picture-in-picture, …) bind freely; a device feature passes only when the same `<iframe>` carries a static
 * `data-vd-allow-devices` naming it, which no bind can write (a directive's own attribute is refused as a target). A dropped
 * feature is reported, never silent. The list: the Permissions Policy features that reach hardware or a device sensor, and
 * those that reach a credential, a payment or the visitor's private data.
 */
const DEVICE_FEATURES = new Set([
  'camera', 'microphone', 'geolocation', 'display-capture', 'usb', 'serial', 'hid', 'bluetooth', 'midi', 'speaker-selection',
  'xr-spatial-tracking', 'accelerometer', 'gyroscope', 'magnetometer', 'ambient-light-sensor',
  /** Credential and privacy features (Brian, 2026-12-13, omni's list): a payment, a sign-in, the clipboard, storage. */
  'payment', 'publickey-credentials-get', 'publickey-credentials-create', 'identity-credentials-get', 'otp-credentials',
  'clipboard-read', 'storage-access', 'local-fonts', 'idle-detection', 'window-management',
]);
/**
 * The bound `allow` with every device feature the element's cap does not name removed, each one reported. With nothing
 * removed the value is written as the author's expression gave it, byte for byte: the screen only ever takes away.
 */
const screenAllow = (el: Element, value: string, ctx: Ctx): string => {
  const cap = el.localName === 'iframe' ? (el.getAttribute('data-vd-allow-devices') ?? '').toLowerCase().split(/\s+/) : [];
  let kept = '';
  let dropped = false;
  for (const part of value.split(';')) {
    const entry = part.trim();
    if (entry === '') continue;
    const feature = entry.split(/\s+/)[0]!.toLowerCase();
    if (DEVICE_FEATURES.has(feature) && !cap.includes(feature)) {
      ctx.reject('bind-allow-dropped', [feature]);
      dropped = true;
    } else kept += (kept === '' ? '' : '; ') + entry;
  }
  return dropped ? kept : value;
};
/** `data-vd-allow-devices`: the static cap `screenAllow` reads. It does nothing itself; registered so it is a known name. */
const allowDevices: Directive = {
  name: 'allow-devices',
  value: 'literal',
  docs: { summary: "The device features an iframe's bound allow may grant.", example: 'data-vd-allow-devices="camera microphone"' },
};

const bind: Directive = {
  name: {
    match: (suffix: string) => (suffix.startsWith('bind-') ? { target: suffix.slice(5) } : null),
  },
  value: 'expression',
  docs: { summary: 'Binds one attribute (or form property) to an expression.', example: 'data-vd-bind-aria-expanded="open"' },
  /** Declarative: the server writes this reflection, so it is right before any JS runs. */
  ssr: true,
  setup(el, ctx) {
    const target = (ctx.selection as { target: string }).target;
    /** Judged without case (see `REFUSED_BIND`); written as spelled. */
    const name = target.toLowerCase();
    /**
     * A script's `type` decides whether its text is code, so a bound one is always refused, whatever the script holds. A
     * `<meta http-equiv>`'s `content` is an instruction: a refresh navigates with no click. A `content` written by
     * script onto a meta already in the page navigates in Chromium 159 and WebKit 27.2; a refresh meta in served
     * markup, or one inserted whole by `innerHTML`, navigates in Firefox 159 too (docs/BROWSER-LEDGER.md). A `<meta
     * name="description">`'s `content` binds.
     */
    if (
      REFUSED_BIND.has(name) ||
      name.startsWith('on') ||
      (name.startsWith('data-') && DIRECTIVE_ATTR.test(name)) ||
      (name === 'type' && el.localName.toLowerCase() === 'script') ||
      (name === 'content' && el.getAttributeNames().some((n) => n.toLowerCase() === 'http-equiv'))
    ) {
      ctx.reject('bind-refused-target', [target]);
      return;
    }
    const apply = (element: Element, value: unknown) => {
      if (FORM_PROPS.has(target)) {
        (element as unknown as Record<string, unknown>)[target] = target === 'value' ? String(value ?? '') : !!value;
        return;
      }
      if (target.startsWith('aria-')) {
        if (value === null || value === undefined) element.removeAttribute(target);
        else element.setAttribute(target, String(value));
        return;
      }
      if (value === false || value === null || value === undefined) element.removeAttribute(target);
      else if (value === true) element.setAttribute(target, '');
      else element.setAttribute(target, String(value));
    };
    /**
     * Only an `allow` bind screens its value, through its own wrapper: every other bind keeps a write closure over
     * `target` alone. A test on `name` inside the shared write made it close over `name` and `ctx` as well, which read
     * +1.4% act on a page of 300 toggles in Firefox 159 (noise 1.4%).
     */
    if (name !== 'allow') return { apply };
    return {
      apply: (element: Element, value: unknown) =>
        apply(
          element,
          value === false || value === true || value === null || value === undefined
            ? value
            : /*@__NOINLINE__*/ screenAllow(element, String(value), ctx),
        ),
    };
  },
};

/**
 * `bind` where the page allows its bound refreshes (`interactions({ allowRefresh })`): a `<meta>`'s `content` is asked about
 * at each write, so an `http-equiv` the element gains later counts too. Everything else is `bind`'s own, which a page
 * without the option keeps as it is.
 */
const bindRefresh = (gate: RefreshGate): Directive => {
  if (!isRefreshGate(gate)) {
    console.warn(diagnostic('directives', 'interactions()', 'refresh-gate', __DEV__ && SHARED.refreshGate('@verajs/directives/allow-refresh')));
    return bind;
  }
  return {
    ...bind,
    setup(el, ctx) {
      const { target } = ctx.selection as { target: string };
      if (target.toLowerCase() !== 'content' || el.localName !== 'meta') return bind.setup!(el, ctx);
      return {
        apply: (element: Element, value: unknown) => {
          if (value === false || value === null || value === undefined) element.removeAttribute(target);
          else {
            const content = value === true ? '' : String(value);
            if (gate(content, element)) element.setAttribute(target, content);
          }
        },
      };
    },
  };
};

/**
 * `init` — assignments run ONCE when this element activates, deterministic whether the pack
 * arrived with the page or over the network.
 *
 * Its own directive rather than an `on-*` member, because activation is not an event and pretending
 * otherwise is what made `on-load` ambiguous. Alpine (`x-init`) and the WP Interactivity API
 * (`data-wp-init`) both landed here independently, which is the strongest evidence available that
 * it is what an author looks for.
 */
const init: Directive = {
  name: 'init',
  value: 'object',
  priority: 70,
  docs: { summary: 'Runs an assignments object once, when the element activates.', example: 'data-vd-init="{ ready: true }"' },
  setup(_el, ctx) {
    ctx.runAttr('data-vd-init');
  },
};

/* ── reacting to state ───────────────────────────────────────────────────────────────────── */

/**
 * **The cascade whose writes are running now**, or null: set while a watch runs its assignments. A store write runs the
 * apply hooks it wakes inside itself (core's immediate hook, which every directive's apply is), so a watch that fires
 * while this is set was woken by a watch's write, and one that fires while it is null was woken from outside. Shared by
 * every watch, because a cascade crosses elements: one watch writes `b`, another fires on it.
 *
 * One per copy of this pack. A loop that passes through the watches of two copies (two engines on one page) is still
 * counted: it runs nested, so a copy's own cascade is still set when the loop comes back to it.
 */
let running: object | null = null;

/**
 * **React to a state change you did not author.**
 *
 * `data-vd-watch="{ q: { page: 1 } }"` — when `q` changes, run `{ page: 1 }`.
 *
 * The motivating case is a filtered list, and it is worth stating precisely because the obvious
 * version of it is already handled: `region` CLAMPS `page` to the page count, so narrowing a search
 * until the results shrink past your page moves you back on its own. What the clamp cannot catch is
 * a new query whose results are still long — type a fresh search on page 4 of 8 and you land on
 * page 4 of the NEW results rather than at the start of them, which no reader expects.
 *
 * **Why not write it where the change happens**, `{ q: $value, page: 1 }`? For a handler you
 * authored, do exactly that — it is simpler and needs nothing from this directive. `watch` earns
 * its place where the write is NOT yours: a shared link seeding `q` through the query pack, a fetch
 * patching state, another component writing the same key. None of those has a handler to amend.
 *
 * **It does not fire on the first pass**, and that is load-bearing rather than an optimization. The
 * first observation establishes the baseline; firing on it would reset `page` to 1 the instant
 * `?q=ber&page=3` loaded, breaking the query pack's guarantee that a shared link reproduces what
 * the sender saw — the feature sabotaging the feature it exists to serve.
 */
const watch: Directive = {
  name: 'watch',
  value: 'object',
  priority: 45,
  docs: {
    summary: 'Runs assignments when a state key changes: { key: { writes } }.',
    example: 'data-vd-watch="{ q: { page: 1 } }"',
  },
  setup(_el, ctx) {
    const previous = new Map<string, unknown>();
    /**
     * **The cap counts this watch's cascade** (design §16; the rule omni's watch shares). A firing woken by a watch's
     * write (`running`, above) belongs to that write's cascade: the same cascade this watch is counting adds one, another
     * cascade is joined at one, and a firing woken from outside starts a fresh cascade. Ten firings in one cascade run,
     * the eleventh is refused before it runs.
     *
     * The cascade, not "a watch wrote this", is what keeps a second watch counting: one fed by a first watch's write
     * (`{ q: { echo: q } }`, then a watch on `echo`) is woken by a watch on every keystroke, and counted that way it was
     * refused at the eleventh. Each keystroke starts a new cascade, so the second watch starts again at one.
     *
     * Told by what is running rather than by what the store holds: a record of each write, looked up on each firing,
     * cost the watch's action loop 6.3% on WebKit (both halves measured, neither alone enough to cut).
     *
     * It reset on a pass that fired nothing before, and that pass only comes from the re-run the body's own reads
     * cause: a body that reads nothing, `{ q: { page: 1 } }`, never re-ran, so the eleventh keystroke in a search box
     * was refused as a loop (19 of 30 outside changes refused, both builds). A microtask reset before that let a watch
     * writing once per frame loop for ever. The running cascade needs neither a re-run nor a timer.
     */
    let runs = 0;
    /** The cascade this watch is counting, and the one its own writes run under. */
    let chain: object = {};
    return {
      apply: (_element: Element, value: unknown) => {
        if (!isObject(value as never)) {
          ctx.reject('watch-not-object');
          return;
        }
        const entries = value as Record<string, unknown>;
        const keys = Object.keys(entries);
        /**
         * Baselines for keys no longer watched are DROPPED. An edited attribute that removes `q`
         * and later restores it would otherwise compare against a baseline from before the edit and
         * fire on a value that never changed while anything was watching it.
         */
        for (const key of previous.keys()) if (!keys.includes(key)) previous.delete(key);

        const firing: string[] = [];
        for (const key of keys) {
          /** Read through context — that IS the subscription, and why this re-runs at all. */
          const now = ctx.get(key);
          /**
           * A key seen for the first time only establishes a baseline. `previous.has` carries that
           * on its own; a separate `seeded` flag beside it said the same thing in a second way and
           * could only ever drift from it.
           */
          const known = previous.has(key);
          const before = previous.get(key);
          previous.set(key, now);
          if (known && !sameValue(before, now)) firing.push(key);
        }

        if (!firing.length) return;
        const from = running;
        if (from && from === chain) runs++;
        else {
          runs = 1;
          chain = from ?? {};
        }
        if (runs > 10) {
          ctx.reject('watch-loop');
          return;
        }
        for (const key of firing) {
          const body = entries[key];
          if (!isObject(body as never)) {
            ctx.reject('watch-entry-not-object', [key]);
            continue;
          }
          /**
           * The watches this run wakes fire inside it, under `chain`. Put back in `finally`: a run that threw and left
           * its cascade set would count every later change from outside as part of it.
           */
          const outer = running;
          running = chain;
          try {
            ctx.run(body as never);
          } catch (error) {
            /**
             * Reported as the engine reports a throw, and the watch stays: thrown out of here it would end this directive
             * for good (the engine's quarantine), and one bad change would leave it silent for every later one. A body is
             * the author's handler, and an `on-*` handler that threw runs at its next event too.
             */
            const { code, args, message } = Object(error) as { code?: string; args?: string[]; message?: unknown };
            ctx.reject(code ?? 'directive-threw', args ?? [String(message ?? error)]);
          } finally {
            running = outer;
          }
        }
      },
    };
  },
};

/* ── timers ──────────────────────────────────────────────────────────────────────────────── */

/** `every` — an object of interval: assignments (names select, values configure; §20.7's cousin). */
const every: Directive = {
  name: 'every',
  value: 'object',
  docs: { summary: 'Runs assignments on an interval: { ms: { writes } }.', example: 'data-vd-every="{ 3000: { tick: tick + 1 } }"' },
  setup(_el, ctx) {
    const timers: ReturnType<typeof setInterval>[] = [];
    return {
      apply: (_element: Element, value: unknown) => {
        /** Re-parse on value change: clear the old timers, start the new set. */
        for (const t of timers.splice(0)) clearInterval(t);
        if (!isObject(value as never)) {
          ctx.reject('every-not-object');
          return;
        }
        const entries = value as Record<string, unknown>;
        for (const key of Object.keys(entries)) {
          const ms = Number(key);
          if (!Number.isInteger(ms) || ms <= 0) {
            ctx.reject('every-bad-interval', [key]);
            continue;
          }
          const body = entries[key];
          if (!isObject(body as never)) {
            ctx.reject('every-entry-not-object', [ms]);
            continue;
          }
          timers.push(setInterval(() => ctx.run(body as never), ms));
        }
      },
      teardown: () => {
        for (const t of timers.splice(0)) clearInterval(t);
      },
    };
  },
};

/* ── two-way + persistence ───────────────────────────────────────────────────────────────── */

/**
 * `sync` — control-aware two-way binding on ONE key. State wins at activation, events win after
 * (§20.5). Checkbox rides checked/change, select rides value/change, text rides value/input
 * (change on a text field only fires at blur, which makes typing feel dead — the omniwp lesson).
 */
const sync: Directive = {
  name: 'sync',
  value: 'literal',
  docs: { summary: 'Two-way binds a form control to one state key.', example: 'data-vd-sync="draft"' },
  /**
   * The mode is the native form model, verbatim: a RADIO is one choice (its `value`, written when
   * checked), a CHECKBOX carrying an explicit `value` is membership in an array (the multi-facet
   * shape — checked adds, unchecked removes), a bare checkbox stays a boolean, a MULTI select is
   * the whole array, and everything else is a string. `select-multiple` is detected by `type`,
   * which is the native vocabulary — and exactly what `<vera-select multi>` reflects so that
   * feature-detecting code treats it as a real select; its `.value` is already the array.
   */
  setup(el, ctx) {
    const control = el as HTMLInputElement;
    const isRadio = control.type === 'radio';
    const isMembership = control.type === 'checkbox' && el.hasAttribute('value');
    const isCheckbox = control.type === 'checkbox' && !isMembership;
    const isMultiple = control.type === 'select-multiple';
    const isSelect = isMultiple || control.type === 'select-one' || control.localName === 'select';
    if (!isCheckbox && !isMembership && !isRadio && !isSelect && !('value' in control)) {
      ctx.reject('sync-not-a-control');
      return;
    }
    let key = '';
    const event = isCheckbox || isMembership || isRadio || isSelect ? 'change' : 'input';

    /** The control's current selection as an array of value strings, whatever kind it is. */
    const selected = (): string[] =>
      Array.isArray(control.value)
        ? (control.value as string[]).map(String)
        : [...((control as unknown as HTMLSelectElement).selectedOptions ?? [])].map((o) => o.value);

    const write = () => {
      if (isCheckbox) ctx.set(key, control.checked);
      else if (isRadio) {
        if (control.checked) ctx.set(key, control.value);
      } else if (isMembership) {
        const current = ctx.get(key);
        const values = Array.isArray(current) ? current.map(String) : [];
        ctx.set(key, control.checked
          ? (values.includes(control.value) ? values : [...values, control.value])
          : values.filter((v) => v !== control.value));
      } else if (isMultiple) ctx.set(key, selected());
      else ctx.set(key, control.value);
    };
    el.addEventListener(event, write);
    return {
      apply: (_element: Element, value: unknown) => {
        key = String(value ?? '');
        const current = ctx.get(key);
        if (isCheckbox) control.checked = !!current;
        else if (isRadio) control.checked = String(current ?? '') === control.value;
        else if (isMembership) {
          control.checked = Array.isArray(current) && current.map(String).includes(control.value);
        } else if (isMultiple) {
          const values = Array.isArray(current) ? current.map(String) : [];
          if (Array.isArray(control.value)) (control as unknown as { value: string[] }).value = values;
          else for (const option of (control as unknown as HTMLSelectElement).options) {
            option.selected = values.includes(option.value);
          }
        } else control.value = current === null || current === undefined ? '' : String(current);
      },
      teardown: () => el.removeEventListener(event, write),
    };
  },
};

/**
 * `persist` — BOTH halves owned here so forgetting one is impossible (§10): setup restores, the
 * reflection saves. Storage failures (private mode) degrade to live-only with one note; keys are
 * author-global by design, prefixed `vd:`. The rules below are shared with omni's persist.
 *
 * **A comma list, each entry on its own**: `"theme, cart.items"`. A repeated entry counts once; an
 * entry that overlaps another in the same list (`cart` and `cart.items`, either order) is refused
 * as `persist-overlap`, naming the later one, while the rest wire. Siblings (`cart.items,
 * cart.total`) do not overlap. A dotted entry restores by writing its root with that one path
 * replaced, because a path cannot be written (`key-not-writable`).
 *
 * **Nothing is stored until the visitor changes it.** Saving on every apply stored the declared
 * default at the first visit, so a site that later changed its default never reached a visitor
 * who had never chosen. An entry is saved once its value differs from the default it was declared
 * with, or when a stored choice was restored; from then on every change is saved.
 */
const persist: Directive = {
  name: 'persist',
  value: 'literal',
  docs: { summary: 'Persists state keys to localStorage — a comma list; restores on setup, saves once the visitor changes one.', example: 'data-vd-persist="theme, cart.items"' },
  setup(_el, ctx) {
    /** Per entry: the default it was declared with, and whether the visitor has chosen. */
    let entries = new Map<string, { base: unknown; chosen: boolean }>();
    let source: string | null = null;
    let live = false;
    /** Writes a path by replacing its root with a copy holding the new value at that path. */
    const put = (key: string, value: unknown) => {
      const [head, ...rest] = key.split('.');
      const copy = (from: unknown, at: number): unknown => {
        if (at === rest.length) return value;
        const into = (Array.isArray(from) ? [...from] : { ...(from as object) }) as Record<string, unknown>;
        into[rest[at]!] = copy(from !== null && typeof from === 'object' ? (from as Record<string, unknown>)[rest[at]!] : undefined, at + 1);
        return into;
      };
      ctx.set(head!, copy(ctx.get(head!), 0));
    };
    return {
      apply: (_element: Element, value: unknown) => {
        const text = String(value ?? '');
        if (text !== source) {
          source = text;
          const next = new Map<string, { base: unknown; chosen: boolean }>();
          for (const raw of text.split(',')) {
            const key = raw.trim();
            if (!key || next.has(key)) continue;
            if ([...next.keys()].some((other) => key.startsWith(`${other}.`) || other.startsWith(`${key}.`))) {
              ctx.reject('persist-overlap', [key]);
              continue;
            }
            let entry = entries.get(key);
            if (!entry) {
              entry = { base: ctx.get(key), chosen: false };
              if (!live) {
                let stored: string | null = null;
                try {
                  stored = localStorage.getItem(`vd:${key}`);
                } catch {
                  /** One note per element, however long its list: the console then says it once per page. */
                  live = true;
                  ctx.reject('persist-unavailable');
                }
                if (stored !== null) {
                  /**
                   * A value that does not parse is ignored for this entry alone: the default stands, and one damaged key does
                   * not stop the rest of the list from being remembered. The text is left in place, not removed: a format
                   * a newer deploy wrote and an older one cannot read survives a rollback, and the visitor's next change
                   * overwrites it.
                   */
                  let parsed: unknown;
                  try {
                    parsed = JSON.parse(stored);
                    entry.chosen = true;
                  } catch {
                    /* ignored: see above */
                  }
                  if (entry.chosen) put(key, parsed);
                }
              }
            }
            next.set(key, entry);
          }
          entries = next;
        }
        if (live) return;
        for (const [key, entry] of entries) {
          const now = ctx.get(key);
          if (!entry.chosen && sameValue(now, entry.base)) continue;
          entry.chosen = true;
          try {
            localStorage.setItem(`vd:${key}`, JSON.stringify(now));
          } catch {
            /* saving best-effort; the restore note already told the story */
          }
        }
      },
    };
  },
};

/* ── focus ───────────────────────────────────────────────────────────────────────────────── */

const FOCUSABLE = 'a[href],button,input,select,textarea,[tabindex]';
const focusables = (root: Element): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => !n.hasAttribute('disabled') && !(n as HTMLElement).hidden);

/** `focus-on` — focus follows STATE, so click, Escape and outside-click behave identically. */
const focusOn: Directive = {
  name: 'focus-on',
  value: 'expression',
  docs: { summary: 'Focuses the element (or its first focusable) when the expression turns truthy.', example: 'data-vd-focus-on="open"' },
  setup() {
    let was = false;
    return {
      apply: (el: Element, value: unknown) => {
        const now = !!value;
        if (now && !was) {
          const target = (el as HTMLElement).tabIndex >= 0 || focusables(el).length === 0 ? (el as HTMLElement) : focusables(el)[0];
          target.focus?.();
        }
        was = now;
      },
    };
  },
};

const focusTrap: Directive = {
  name: 'focus-trap',
  value: 'none',
  docs: { summary: 'Traps Tab inside the element; teardown restores prior focus. Traps nest.', example: 'data-vd-focus-trap' },
  setup(el, ctx) {
    const items = () => focusables(el);
    if (items().length === 0) ctx.reject('focus-trap-empty');
    /** The focused element as this tree sees it: from inside a shadow root the document names only its host. */
    const focused = () => (el.getRootNode() as Document | ShadowRoot).activeElement ?? el.ownerDocument.activeElement;
    const before = focused() as HTMLElement | null;
    const onKey = (event: Event) => {
      const key = (event as KeyboardEvent).key;
      /**
       * A Tab already taken is left alone: the trap inside this one handles it first, on its way up, and moving again from
       * where it put the focus skipped an item and left the inner trap. It needs no record of the traps, so it holds for
       * the traps of two copies of this pack too.
       */
      if (key !== 'Tab' || event.defaultPrevented) return;
      const list = items();
      if (list.length === 0) return;
      /** -1 where the focus is on the trap itself or on nothing in the list: the next is then the first. */
      const at = list.indexOf(focused() as HTMLElement);
      const next = (event as KeyboardEvent).shiftKey
        ? at <= 0 ? list[list.length - 1] : list[at - 1]
        : list[(at + 1) % list.length];
      event.preventDefault();
      next.focus();
    };
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      /** Prefer a marked return target, else the element focused before the trap. */
      (before?.closest?.<HTMLElement>('[data-vd-focus-return]') ?? before)?.focus?.();
    };
  },
};

/** `focus-return` is a MARKER the trap's teardown prefers — presence is the whole message. */
const focusReturn: Directive = {
  name: 'focus-return',
  value: 'none',
  docs: { summary: 'Marks the element focus should return to when a trap tears down.', example: 'data-vd-focus-return' },
};

/* ── page-level helpers ──────────────────────────────────────────────────────────────────── */

/**
 * **What the directives of this page hold on its document**, kept ON the document under one key (declared for life, like
 * `vera.uid`): a page may load two copies of this pack, and each popped-out window is a document of its own. Counted per
 * copy, the last holder's copy put back the `hidden` another copy had written, and the page never scrolled again.
 *
 * Copies of different versions share it, so it is a contract: a field may be added, never renamed or given another
 * meaning, and a copy leaves alone the fields it does not know.
 */
const PAGE = Symbol.for('vera.page');
type PageRecord = {
  /** How many elements hold the scroll. */
  locks: number;
  /** What the root carried before the first lock, put back after the last: a lock never clobbers the author's own style. */
  saved: { overflow: string; padding: string } | null;
  /** How many elements hold each class of the root. */
  readonly classes: Map<string, number>;
};
const pageOf = (doc: Document): PageRecord =>
  ((doc as Document & { [PAGE]?: PageRecord })[PAGE] ??= { locks: 0, saved: null, classes: new Map() });

const docClass: Directive = {
  name: 'doc-class',
  value: 'object',
  docs: { summary: 'Toggles classes on <html> from an object of name: expression.', example: 'data-vd-doc-class="{ no-scroll: open }"' },
  /**
   * REF-COUNTED and torn down, exactly as `scroll-lock` is — they are siblings that write to the
   * one document, and only one of them used to behave. A bare `apply` meant an element removed
   * while its class was on left `<html>` wearing it for the life of the page, and two elements
   * toggling one name fought with last-writer-wins. The count is per NAME, so the class comes off
   * when the last holder lets go and not before.
   */
  setup() {
    /** Each class with the document it is held on: an element moved to another window lets go of the one it took. */
    const held = new Map<string, Document>();
    const release = (name: string) => {
      const doc = held.get(name);
      if (!doc) return;
      held.delete(name);
      const { classes } = pageOf(doc);
      const left = (classes.get(name) ?? 1) - 1;
      if (left > 0) classes.set(name, left);
      else {
        classes.delete(name);
        doc.documentElement.classList.remove(name);
      }
    };
    return {
      apply: (element: Element, value: unknown, context: Ctx) => {
        if (!isObject(value as never)) {
          context.reject('doc-class-not-object');
          return;
        }
        const entries = value as Record<string, unknown>;
        const doc = element.ownerDocument;
        for (const name of Object.keys(entries)) {
          const wanted = !!context.eval(entries[name]);
          if (wanted && !held.has(name)) {
            const { classes } = pageOf(doc);
            held.set(name, doc);
            classes.set(name, (classes.get(name) ?? 0) + 1);
            doc.documentElement.classList.add(name);
          } else if (!wanted) {
            release(name);
          }
        }
      },
      teardown: () => {
        for (const name of [...held.keys()]) release(name);
      },
    };
  },
};

const scrollLock: Directive = {
  name: 'scroll-lock',
  value: 'expression',
  docs: { summary: 'Locks page scroll while the expression is truthy, compensating the vanished scrollbar. Locks stack.', example: 'data-vd-scroll-lock="open"' },
  setup(el) {
    /** The document whose scroll this element holds, or null. */
    let held: Document | null = null;
    const set = (on: boolean) => {
      if (on === (held !== null)) return;
      const doc = held ?? el.ownerDocument;
      held = on ? doc : null;
      const page = pageOf(doc);
      const root = doc.documentElement;
      /** Counted, so two open drawers do not fight over one style. */
      page.locks += on ? 1 : -1;
      if (on && page.locks === 1) {
        /**
         * SCROLLBAR COMPENSATION — the half everyone forgets, measured by the twin engine
         * shipping it first: hiding overflow removes the scrollbar and the whole page shifts
         * sideways on open. padding-right sized to the vanished bar holds the layout still;
         * zero on overlay-scrollbar platforms, where there is nothing to compensate.
         */
        const bar = (doc.defaultView?.innerWidth ?? root.clientWidth) - root.clientWidth;
        page.saved = { overflow: root.style.overflow, padding: root.style.paddingRight };
        root.style.overflow = 'hidden';
        if (bar > 0) root.style.paddingRight = `${bar}px`;
      } else if (!on && page.locks === 0 && page.saved) {
        /** An overflow the page wrote while it was locked is the page's word, and stays. */
        if (root.style.overflow === 'hidden') root.style.overflow = page.saved.overflow;
        root.style.paddingRight = page.saved.padding;
        page.saved = null;
      }
    };
    return {
      apply: (_element: Element, value: unknown) => {
        set(!!value);
      },
      teardown: () => set(false),
    };
  },
};

const copy: Directive = {
  name: 'copy',
  value: 'literal',
  docs: { summary: 'Copies the value (or the element text) to the clipboard on click.', example: 'data-vd-copy' },
  setup(el, ctx) {
    /**
     * THE SUCCESS FLAG: `data-vd-copy-done="copied"` names a state key written `true` on a
     * successful write and back to `false` two seconds later — the "Copied!" badge is
     * `data-vd-show="copied"` and nothing else. A separate attribute because the VALUE is
     * arbitrary text to copy; tokens cannot ride it.
     */
    const doneKey = el.getAttribute('data-vd-copy-done');
    let revert: ReturnType<typeof setTimeout> | null = null;
    const onClick = () => {
      const textToCopy = el.getAttribute('data-vd-copy') || el.textContent || '';
      const clip = (globalThis as { navigator?: { clipboard?: { writeText?: (t: string) => Promise<void> } } }).navigator?.clipboard;
      if (!clip?.writeText) {
        ctx.reject('copy-unavailable');
        return;
      }
      clip.writeText(textToCopy).then(() => {
        if (!doneKey) return;
        ctx.set(doneKey, true);
        if (revert) clearTimeout(revert);
        revert = setTimeout(() => ctx.set(doneKey, false), 2000);
      }).catch(() => ctx.reject('copy-refused'));
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  },
};

const scrollTo: Directive = {
  name: 'scroll-to',
  value: 'literal',
  docs: { summary: 'Scrolls to the selector target on click.', example: 'data-vd-scroll-to="#top"' },
  setup(el, ctx) {
    const onClick = () => {
      const target = el.ownerDocument.querySelector(String(el.getAttribute('data-vd-scroll-to') ?? ''));
      if (!target) {
        ctx.reject('scroll-to-missing');
        return;
      }
      (target as { scrollIntoView?: (o: object) => void }).scrollIntoView?.({ behavior: 'smooth' });
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  },
};

/* ── the event family, complete ──────────────────────────────────────────────────────────── */

const KEYED = new Set(['keydown', 'keyup']);
const SPECIAL = new Set(['outside-click', 'load', 'escape', 'submit', 'submit-native']);

/**
 * Suffix grammar (§6): `click` · `keydown-enter` · `window-scroll` · `document-keydown-escape` ·
 * the four specials an author cannot spell as listeners. Split by DECLARED bases, longest first —
 * nothing about `window-scroll` vs `keydown-enter`'s shape says which is which (the omniwp
 * subtlety, kept as a constraint).
 */
const onFamilyFull = {
  match: (suffix: string): unknown | null => {
    if (!suffix.startsWith('on-')) return null;
    const rest = suffix.slice(3);
    if (SPECIAL.has(rest)) return { special: true, kind: rest };
    for (const target of ['window', 'document'])
      if (rest.startsWith(target + '-')) {
        const inner = rest.slice(target.length + 1);
        for (const keyed of KEYED)
          if (inner.startsWith(keyed + '-'))
            return { special: true, kind: 'target', target, type: keyed, key: inner.slice(keyed.length + 1) };
        return { special: true, kind: 'target', target, type: inner };
      }
    for (const keyed of KEYED) if (rest.startsWith(keyed + '-')) return { type: keyed, key: rest.slice(keyed.length + 1) };
    return { type: rest };
  },
};

const keyMatches = (event: KeyboardEvent, want: string | undefined): boolean => {
  if (!want) return true;
  const key = event.key === ' ' ? 'space' : event.key.length === 1 ? event.key.toLowerCase() : event.key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  return key === want;
};

const on: Directive = {
  name: onFamilyFull,
  value: 'object',
  priority: 70,
  docs: { summary: 'Runs an assignments object when the event fires.', example: 'data-vd-on-click="{ open: !open }"' },
  setup(el, ctx) {
    const sel = ctx.selection as { special?: boolean; kind?: string; target?: string; type?: string; key?: string };
    if (!sel?.special) return;
    const attr = `data-vd-on-${sel.kind === 'target' ? `${sel.target}-${sel.type}${sel.key ? `-${sel.key}` : ''}` : sel.kind}`;
    const run = () => ctx.runAttr(attr);

    if (sel.kind === 'load') {
      /**
       * The element's OWN `load` event — an `<img>`, an `<iframe>`, a `<link>`. It is a special
       * rather than pure delegation because `load` does not bubble, so a root listener can never
       * see it.
       *
       * This used to mean "at activation", which put two meanings on one word: `on-window-load`
       * was the real event while `on-load` was the lifecycle, and `<img data-vd-on-load="{ ready:
       * true }">` — which every author writes expecting the image — silently fired before the
       * image had done anything. Activation is `data-vd-init` now, out of the event family
       * entirely, because activation is not an event.
       */
      el.addEventListener('load', run);
      return () => el.removeEventListener('load', run);
    }
    if (sel.kind === 'escape') {
      const onKey = (event: Event) => {
        if ((event as KeyboardEvent).key === 'Escape') run();
      };
      el.ownerDocument.addEventListener('keydown', onKey);
      return () => el.ownerDocument.removeEventListener('keydown', onKey);
    }
    if (sel.kind === 'outside-click') {
      /**
       * On the CONTAINER (the constraint set): a click composed-outside the element runs it.
       *
       * **Listened for in the CAPTURE phase, and that one argument is what makes the directive
       * usable at all.** The click that OPENS a panel is by construction a click outside it — the
       * button is not inside the thing it reveals — so in the bubble phase this saw the opening
       * click AFTER the delegated handler had already run and the reflection had already removed
       * `hidden`. It then closed the panel on the very click that opened it, and no amount of
       * "is it visible" testing could tell the two apart, because by then it genuinely was.
       *
       * Capture runs before any of that: the question becomes *was this element open when the click
       * began*, which is the question a reader means. The path test is phase-independent, so a click
       * genuinely outside still closes and a click inside still does not.
       */
      const onClick = (event: Event) => {
        /** A hidden panel has no outside — and in capture, "hidden" still means what it meant when
         *  the click started. `hidden` is the test because `show` sets exactly that, and because a
         *  layout test (`getClientRects`) is empty for everything under jsdom and would disable
         *  this wherever the suites run. */
        const node = el as HTMLElement;
        if (!node.isConnected || node.hidden) return;
        if (!event.composedPath().includes(el)) run();
      };
      el.ownerDocument.addEventListener('click', onClick, true);
      return () => el.ownerDocument.removeEventListener('click', onClick, true);
    }
    if (sel.kind === 'submit' || sel.kind === 'submit-native') {
      const native = sel.kind === 'submit-native';
      const onSubmit = (event: Event) => {
        /** Prevent by default; `-native` is the day-one opt-out, a MEMBER because it selects (§20.7). */
        if (!native) event.preventDefault();
        run();
      };
      el.addEventListener('submit', onSubmit);
      return () => el.removeEventListener('submit', onSubmit);
    }
    if (sel.kind === 'target') {
      const target: EventTarget = sel.target === 'window' ? el.ownerDocument.defaultView! : el.ownerDocument;
      const onEvent = (event: Event) => {
        if (KEYED.has(sel.type!) && !keyMatches(event as KeyboardEvent, sel.key)) return;
        run();
      };
      target.addEventListener(sel.type!, onEvent);
      return () => target.removeEventListener(sel.type!, onEvent);
    }
    return undefined;
  },
};


/**
 * `state` is not in this list — it is ENGINE-OWNED and always registered (the context layer is
 * the engine's, not a pack's). That absence is also what keeps this module importing nothing
 * from the engine, which is what makes the additive single-file build possible at all.
 */
const interactionDirectives = (styleDirective: Directive, bindDirective: Directive): Directive[] => [
  show, classDirective, styleDirective, text, bindDirective, init, every, watch, sync, persist,
  focusOn, focusTrap, focusReturn, docClass, scrollLock, copy, scrollTo, on, allowDevices,
];

/** `interactions({ allowUrls: true })`: `data-vd-style` writes URL-loading values too. Set in author code, never markup. */
export type InteractionsOptions = {
  readonly allowUrls?: boolean;
  /** `allowRefresh(true)` or `allowRefresh((url, element) => …)`, from `@verajs/directives/allow-refresh`: a bound refresh's target. */
  readonly allowRefresh?: RefreshGate;
};

/**
 * The interactions pack, callable by either host (`bridge.ts`), bare or configured (`dual.ts`):
 * `wireDirectives([interactions])` refuses URL-loading style values, `interactions({ allowUrls: true })` writes them.
 */
export const interactions = dual<InteractionsOptions>('interactions', (options) => {
  if (__DEV__) warnUnknownOptions('directives', 'interactions()', options, INTERACTIONS);
  return interactionDirectives(options?.allowUrls ? styleOpen : style, options?.allowRefresh ? /*@__NOINLINE__*/ bindRefresh(options.allowRefresh) : bind);
});
