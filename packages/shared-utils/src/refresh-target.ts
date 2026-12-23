/**
 * **Where a `<meta http-equiv="refresh">`'s `content` navigates**: the URL the browser would go to, or null when the
 * content is not a refresh and it goes nowhere. HTML's "shared declarative refresh steps", in the standard's order: a
 * delay, then a space, `;` or `,`, then an optional `url=` in any case, then the URL, bare or in quotes (what follows the
 * closing quote is dropped, and a quote never closed runs to the end). A content with no URL refreshes the document
 * itself, so it answers the document's own URL, where `url=` with nothing after it resolves to the base URL.
 * **For that one content two engines differ**: Chromium and WebKit reload the page, Firefox goes to the base URL as the standard
 * says. The base is the answer, since it can be another site and a reload cannot.
 *
 * It resolves against the document's base URL as `new URL` does, in UTF-8: in a document of another encoding the browser
 * may spell the query's bytes differently, the rest of the URL alike.
 */
const REFRESH = /^[\t\n\f\r ]*[\d.]+(?:(?=[\t\n\f\r ;,])[\t\n\f\r ]*[;,]?[\t\n\f\r ]*([^]*))?$/;
const REFRESH_URL = /^url[\t\n\f\r ]*=[\t\n\f\r ]*/i;

export const refreshTarget = (content: string, doc: Document): URL | null => {
  const found = REFRESH.exec(content);
  if (found === null) return null;
  const given = found[1];
  try {
    if (!given) return new URL(doc.URL);
    const url = given.replace(REFRESH_URL, '');
    const quote = url[0];
    return new URL(quote === '"' || quote === "'" ? url.slice(1).split(quote)[0]! : url, doc.baseURI);
  } catch {
    return null;
  }
};
