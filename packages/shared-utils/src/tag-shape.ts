/**
 * **A template's tag shape, read in development only** — shared by `@verajs/renderer` and `@verajs/lite` (2026-12-05),
 * so both tiers refuse one template the same way: lite rendering a template core's renderer refuses broke the tier rule
 * (lite does what core does, or refuses), found by the lite-parity fuzz on a rotated seed. Every caller calls it behind
 * `__DEV__`, so production bundles drop it whole.
 * `area` names the emitter in the error: `renderer` or `html`.
 */
import { misuse } from './diagnostic.js';
import { foreignRawText } from './diagnostics.js';

/**
 * The elements whose content the parser reads as TEXT — the renderer's list (its copy says why each is there). The
 * renderer keeps that copy for its production scan: imported from here, it moved that bundle's bytes.
 * `tests/raw-text-tags-twins.test.mjs` holds the two equal.
 */
const RAW_TEXT_TAGS = /^(?:script|style|textarea|title|iframe|noscript|xmp|noembed|noframes|plaintext)$/i;

/**
 * The 14 void elements — a start tag with no content and no end tag. Read only by the development tag-shape pass
 * (`<div />` is an open tag; `</br>` is another `<br>`), so production drops it.
 */
const VOID_TAGS = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|param)$/i;

/**
 * **Tag-shape mistakes, development only** — a self-closed non-void element (`<div />` is an OPEN tag: what follows
 * becomes its child) and an end tag on a void one (`</br>` is ANOTHER `<br>`), in HTML content only (`<svg>`/`<math>`
 * keep self-closing). A separate pass over ALL the statics, the last one too — the production scan never reads it,
 * and a template with no expressions is never scanned — and it only READS: a development-only counter once changed
 * the SCAN, so development and production parsed one template differently.
 */
const SHAPE = /<!--(?:-?>|[\s\S]*?(?:--!?>|$))|<(\/?)([a-zA-Z][^\t\n\f\r />]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
/**
 * **A slash an unquoted value takes** (2026-11-23): the tokenizer's unquoted-value state keeps a `/`, so
 * `<path d=z/>` is the value `z/` and the element stays OPEN, where `d="z"/>`, `<br/>` and `<a b/>` self-close.
 * Read on the tag's attribute text with its quoted values emptied, as `SHAPE` reads quotes. Reading the slash as a
 * close kept `<svg class=a/>`'s content out of foreign depth, so a binding in its `<title>` went unrefused.
 */
const UNQUOTED_SLASH = /=[\t\n\f\r ]*(?:[^\t\n\f\r "'][^\t\n\f\r ]*)?\/$/;
export const tagShape = (area: string, strings: TemplateStringsArray, type: number): [string, string][] | undefined => {
  const markup = strings.join('');
  /** Where each binding sits in `markup`, so a refusal can ask whether one falls inside an element's content. */
  const holes: number[] = [];
  for (let i = 0, at = 0; i < strings.length - 1; i++) holes.push((at += strings[i].length));
  const bound = (from: number, to: number) => holes.some((at) => at >= from && at <= to);
  let foreign = type === 1 ? 0 : 1;
  /** `[code, tag]` — printed through the table by `sayShape` when the template first renders. */
  let found: [string, string][] | undefined;
  SHAPE.lastIndex = 0;
  for (let m: RegExpExecArray | null; (m = SHAPE.exec(markup)) !== null; ) {
    if (m[2] === undefined) continue;
    const tag = m[2].toLowerCase();
    const closing = m[1] === '/';
    const attributes = m[3].replace(/[\t\n\f\r ]+$/, '');
    /**
     * A hole ending AT the slash is no unquoted value's: the template writes a space between them (`prepare`), so
     * `<div class=${x}/>` self-closes as it renders.
     */
    const selfClosed =
      !closing &&
      attributes.endsWith('/') &&
      (!UNQUOTED_SLASH.test(attributes.replace(/"[^"]*"|'[^']*'/g, '""')) || holes.includes(SHAPE.lastIndex - 2 - (m[3].length - attributes.length)));
    if (tag === 'svg' || tag === 'math') {
      if (closing) foreign--;
      else if (!selfClosed) foreign++;
      continue;
    }
    /**
     * A self-closed tag in SVG or MathML is an EMPTY element (2026-12-05): `<svg><style/><text>${v}</text></svg>` has
     * no raw text, and the scan read the rest of the template as the style's, refusing the binding in `<text>` — the
     * browser places `<text>` after the style. In HTML, `<style/>` OPENS raw text (a `/` self-closes only in foreign
     * content), so there it is skipped as before. Found when lite took this scan: its test renders that template.
     */
    if (!closing && !(foreign > 0 && selfClosed) && RAW_TEXT_TAGS.test(tag)) {
      /**
       * Searched in `markup` itself, case-insensitively, never in a lowered copy (2026-11-22): `toLowerCase` turns `İ`
       * into two code units, so an index found in the copy pointed one past the real end per `İ` before it, and
       * `<svg><title>` + 12 × `İ` + `</title><g>${x}</g>` was refused as a binding inside the title. A regex without
       * `u` folds ASCII letters only, as HTML does (BROWSER-LEDGER, ASCII case folding).
       */
      const closer = new RegExp(`</${tag}`, 'gi');
      closer.lastIndex = SHAPE.lastIndex;
      const end = closer.exec(markup)?.index ?? -1;
      const stop = end === -1 ? markup.length : end;
      /**
       * A shape that silently loses a binding, refused: inside `<svg>`/`<math>` a `<title>` or `<style>` is a foreign
       * element whose content the browser reads as MARKUP, while the renderer reads it as raw text and rebuilds that
       * text around its bindings — destroying any element inside it.
       */
      if (foreign > 0 && RAW_TEXT_TAGS.test(tag) && bound(SHAPE.lastIndex, stop) && /<[a-zA-Z]/.test(markup.slice(SHAPE.lastIndex, stop)))
        throw new Error(misuse(area, 'foreign-raw-text', __DEV__ && foreignRawText(tag)));
      SHAPE.lastIndex = stop;
    }
    if (foreign > 0) continue;
    if (selfClosed && !VOID_TAGS.test(tag))
      (found ??= []).push(['self-closed-tag', tag]);
    else if (closing && VOID_TAGS.test(tag))
      (found ??= []).push(['void-end-tag', tag]);
  }
  return found;
};
