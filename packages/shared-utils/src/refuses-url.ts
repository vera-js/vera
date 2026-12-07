/**
 * **Whether a CSS value can make the browser fetch something**: motion's pass-through keys and `data-vd-style`'s
 * writes ask the same question, so they share one answer (pure code, inlined into each bundle that imports it).
 *
 * An image reference is a REQUEST: an attribute that can fetch is a way to report that a page was viewed, and to
 * whom. The name list is the whole image-sourcing family, not `url(` alone: `image-set("https://…" 1x)` takes a bare
 * string URL and fetches in all three engines with no `url(` anywhere in the value (measured). `image-set` covers its
 * `-webkit-` alias by substring. `paint()` stays allowed: a worklet the page registered is the page's own code.
 * `src()` is listed before any engine ships it: it is css-values-4's other URL function, and Chromium 159, Firefox 159
 * and WebKit 27.2 all refused it as a background (2026-11-28), so an engine that adds it later would otherwise reopen
 * this silently.
 *
 * **No backslash at all**, because CSS decodes an escape inside a function name before it parses: `u\72l(x.png)` and
 * `\75 rl(x.png)` both spell `url(x.png)` and slip past every name above (measured under jsdom on 2026-11-28, where
 * both reached the emitted sheet verbatim). Refusing the escape character closes every spelling at once, and no value
 * this library documents needs one.
 *
 * **A deliberate twin of the paint vocabulary's own check** (`paint.ts`, `parseText`), which keeps its landed form so
 * the full engine's raced bytes stay as they are. `tests/motion-host-twins.test.mjs` holds both to one corpus; paint
 * moves onto this function when it is ported as a lean module.
 *
 * Run it on the AUTHORED value and again on what the stylesheet SERIALIZED, where a stylesheet is there to ask: the
 * serialized value is what the browser will actually load from.
 */
export const refusesUrl = (value: string): boolean =>
  /url\(|src\(|image-set\(|image\(|cross-fade\(|element\(/i.test(value) || value.includes('\\');
