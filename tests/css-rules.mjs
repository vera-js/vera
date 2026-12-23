/**
 * **A component sheet's text, read as rules**, for the tests that hold every sheet to a rule of ours. Read from the text and
 * not through an engine: jsdom drops a rule it cannot parse, and a dropped rule is one nobody checks.
 */

/** The index of the bracket that closes the one at `open`. */
export const closeOf = (text, open) => {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return i;
  }
  throw new Error(`unbalanced: ${text}`);
};

/** `text` cut where `cuts(char)` holds outside quotes and brackets, empty pieces dropped. */
export const split = (text, cuts) => {
  const out = [''];
  let depth = 0;
  let quote = null;
  for (const c of text) {
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && cuts(c)) {
      out.push('');
      continue;
    }
    out[out.length - 1] += c;
  }
  return out.map((piece) => piece.trim()).filter((piece) => piece !== '');
};

/**
 * A sheet's blocks in order, conditional at-rules and layers opened: each its head (a rule's selectors, or an at-rule that holds
 * no rules of elements: `@keyframes`, `@property`, `@position-try`, `@font-face`), its body, and the at-rules it is under.
 */
export const blocksOf = (css, out = [], under = []) => {
  for (let at = 0; ; ) {
    const open = css.indexOf('{', at);
    if (open === -1) return out;
    let depth = 1;
    let end = open + 1;
    for (; depth > 0; end++) {
      if (end >= css.length) throw new Error(`unclosed: ${css.slice(at, open)}`);
      if (css[end] === '{') depth++;
      else if (css[end] === '}') depth--;
    }
    const head = css.slice(css.lastIndexOf(';', open) >= at ? css.lastIndexOf(';', open) + 1 : at, open).trim();
    const body = css.slice(open + 1, end - 1);
    if (!head.startsWith('@') || /^@(?:(?:-webkit-)?keyframes|property|position-try|font-face)\b/.test(head)) out.push({ head, body, under });
    else blocksOf(body, out, [...under, head]);
    at = end;
  }
};
