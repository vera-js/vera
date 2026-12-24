/** Which attributes no `data-vd-bind-*` writes: one answer, for the directive and for a tool that offers them (`./compile.ts`). */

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

/** What is read of an element: any object with these two answers, so a tool needs no browser. */
export type BindTarget = { readonly localName: string; getAttributeNames(): readonly string[] };

/**
 * Whether `data-vd-bind-<name>` is refused. By name alone, but for two that depend on the element:
 *
 * A script's `type` decides whether its text is code, so a bound one is always refused, whatever the script holds. A
 * `<meta http-equiv>`'s `content` is an instruction: a refresh navigates with no click. A `content` written by
 * script onto a meta already in the page navigates in Chromium 159 and WebKit 27.2; a refresh meta in served
 * markup, or one inserted whole by `innerHTML`, navigates in Firefox 159 too (docs/BROWSER-LEDGER.md). A `<meta
 * name="description">`'s `content` binds.
 *
 * @param name The attribute to write, as spelled: `href`, `viewBox`
 * @param element The element it would be written on. Without one, `type` and `content` are answered `false`
 * @return `true` where the bind writes nothing
 */
export const bindRefuses = (name: string, element?: BindTarget): boolean => {
  const lower = name.toLowerCase();
  return (
    REFUSED_BIND.has(lower) ||
    lower.startsWith('on') ||
    (lower.startsWith('data-') && DIRECTIVE_ATTR.test(lower)) ||
    (element !== undefined &&
      ((lower === 'type' && element.localName.toLowerCase() === 'script') ||
        (lower === 'content' && element.getAttributeNames().some((held) => held.toLowerCase() === 'http-equiv'))))
  );
};
