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

/** A selector's functions, outermost, as `[name, what is in the brackets]`, and the rest of it without them. */
export const functions = (selector) => {
  const found = [];
  let rest = selector;
  for (let at; (at = /::?([a-z-]+)\(/.exec(rest)) !== null; ) {
    const open = at.index + at[0].length - 1;
    const close = closeOf(rest, open);
    found.push([at[1], rest.slice(open + 1, close)]);
    rest = rest.slice(0, at.index) + rest.slice(close + 1);
  }
  return { found, rest };
};
/** One simple selector, in what `functions` leaves. */
export const SIMPLE = /\[[^\]]+\]|::?[a-z-]+|[.#][\w-]+|(?<![\w-])[a-z][\w-]*/g;

/** A selector's specificity, read before `:where()` and `:is()` are distributed: the first adds nothing, the second its strongest. */
export const strength = (selector) => {
  const { found, rest } = functions(selector);
  const sum = [0, 0, 0];
  for (const one of rest.match(SIMPLE) ?? []) sum[one[0] === '#' ? 0 : one.startsWith('::') || /^[a-z]/.test(one) ? 2 : 1]++;
  for (const [name, inside] of found) {
    if (name === 'where') continue;
    if (!['is', 'not', 'has'].includes(name)) sum[name === 'slotted' || name === 'part' ? 2 : 1]++;
    if (!['is', 'not', 'has', 'host', 'slotted'].includes(name)) continue;
    const strongest = split(inside, (c) => c === ',').map(strength).sort(weigh).at(-1);
    strongest?.forEach((n, i) => (sum[i] += n));
  }
  return sum;
};
/** Which of two specificities is the stronger: below, at or above zero, as `sort` asks. */
export const weigh = (a, b) => a.reduce((order, n, i) => order || n - b[i], 0);

/** Every plain selector one stands for: each `:where()` and `:is()` list distributed, but for one inside `:not()` or `:has()`. */
export const expand = (selector) => {
  const found = /:(?:where|is)\(/.exec(selector);
  if (found === null) return [selector];
  const open = found.index + found[0].length - 1;
  const close = closeOf(selector, open);
  return split(selector.slice(open + 1, close), (c) => c === ',').flatMap((one) => expand(selector.slice(0, found.index) + one + selector.slice(close + 1)));
};
/** A selector's compounds, in order, without what joins them. */
export const compounds = (selector) => split(selector, (c) => /[\s>+~]/.test(c));
