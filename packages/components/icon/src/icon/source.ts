/** **Which sprite reference is shown.** */

/**
 * Whether `src` may be rendered: relative, or `http(s):` on the document's own origin. An ALLOW-list, so every other
 * scheme (`javascript:`, `data:`, `blob:`, and any to come) is refused (probe 2026-11-21: the platform already blocks
 * `data:` and cross-origin in `<use>`, and allows `blob:`; refusing it here is our rule, stricter and safe).
 *
 * `src` resolves against the base URL, but is compared with the DOCUMENT's origin, which a `<base href>` does not
 * change: a relative src under a base on another origin is cross-origin, and the platform would render nothing for it.
 * The window's `location` gives that origin (an `about:blank` frame's inherited one included); a document with no
 * window falls back to its own URL.
 *
 * @param src The attribute's value
 * @param doc The document the icon is in, for its base URL and origin
 * @returns `'ok'`, `'cross-origin'` or `'scheme'`
 */
export const vet = (src: string, doc: Document): 'ok' | 'cross-origin' | 'scheme' => {
  let url: URL;
  try {
    url = new URL(src, doc.baseURI);
  } catch {
    return 'scheme';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'scheme';
  const origin = doc.defaultView?.location?.origin ?? new URL(doc.URL).origin;
  return url.origin === origin ? 'ok' : 'cross-origin';
};
