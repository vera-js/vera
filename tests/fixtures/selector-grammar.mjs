/**
 * **What is a selector and what is none**, one table for the engines and for the server's DOM. `tests/browser/selector-grammar.test.js`
 * asks each engine; `tests/ssr-selector-grammar.test.mjs` holds the server to the same rows. jsdom is not the oracle: its
 * selector engine is its own, and it takes `.-` and a quoted value broken over two lines.
 */

/** Every engine takes these, and the server answers them. */
export const TAKEN = [
  '*', 'p', 'P', '.a', '#a', '.a.b', 'p.a#b[c]', '.-a', '.--a', '.--', '._a', '.\u00e9', '.a\u00b7b', '#\u65e5', 'x-\u00e9', '.a\\:b', '.\\31 a', '.\\31', '#\\31 23', '.\\-', '.a\\.b',
  '[x]', '[ x ]', '[x="a"]', "[x='a']", '[x=a]', '[x = a ]', '[x=-a]', '[x=--]', '[x=\\31]', '[x="1"]', '[x=""]', '[x="a" i]', '[x="a"i]', '[x=a i]',
  '[x="a,b"]', '[x="a)b"]', '[x="a]b"]', '[x="{}"]', '[x="/*"]', '[x="a\\\nb"]', '[x~=a]', '[x|=a]', '[x^=a]', '[x$=a]', '[x*=a]', '[data-x\\:y]', '[\u00e9]',
  'a b', 'a > b', 'a>b', 'a + b', 'a~b', 'a\tb', 'a\nb', ' a ', 'a, b', 'a,b', 'a\n,\nb', ':not(.a)', ':not( .a )', ':NOT(.a)', ':not([x="a)"])', ':not(:not(.a))', ':scope', ':scope > b', ':disabled', ':ENABLED', '*.a', '*[x]',
];

/** Every engine throws a `SyntaxError` for these, and so does the server. */
export const REFUSED = [
  '', ' ', ',', 'a,', ',a', 'a,,b', '.', '#', '.1a', '#1a', '.-', '#-', '.-1', '. a', '# a', '1', '-1', '-', '[', ']', '[]', '[1]', '[x=1]', '[x=]', '[x=-]', '[x=a b]', '[x="a" ii]', '[x"a"]', '[x==a]',
  '[x="a\nb"]', '[x="a\rb"]', "[x='a\fb']", '[x=/*]', '[x/*]', '[x=url(]', '[x=a}b]', '[x=a)b]', '[x="a"b]', 'a)', '(a)', 'a > ', '> a', 'a >> b', 'a > > b', 'a + , b', '[x]b', '.a*', ':not(.a)b', '**',
  ':not()', ':not(', ':not', ':not(.a,)', ':', '::', ':1', ':hoverr', ':hoverr()', '.a\u000bb', 'a > \u000bb', '.a{', '.a}', '.a;', '.a!', '.a@b', '.a$', '.a"', '.a<b', 'a & ) b', '.a:hover){}body{', '.a:hover) {} (',
];

/** Every engine takes these, and the server refuses them: what it cannot answer, and what its matcher does not have. */
export const ENGINES_ALONE = [
  ':hover', ':active', ':focus', ':focus-visible', ':focus-within', ':root', ':checked', ':first-child', ':empty', ':nth-child(2n + 1)', ':nth-child(even of .a)', ':is(.a, .b)', ':is()', ':where(.a)', ':has(> b)', ':not(.a, .b)', ':not(.a .b)',
  ':lang(en)', ':dir(rtl)', ':visited', ':link', 'a::before', '::after', '*|*', '*|a', '|a', '[|x]', '[*|x]', 'a/**/b', '/* a */ b',
  /** Closed by the end of the text, as CSS closes them. The server asks for the closed form. */
  '[x', '[x=a', '[x="a"', '[x="a', ':not(.a', ':not([x="a', ':is(.a', ':is(.a:hover', '.a /*',
];

/** Whether `doc` takes `selector`, asked of a fragment that holds nothing, or of one that holds an element. */
export const takes = (doc, selector, filled = false) => {
  const fragment = doc.createDocumentFragment();
  if (filled) fragment.append(doc.createElement('p'));
  try {
    fragment.querySelector(selector);
    return true;
  } catch (error) {
    return error.name === 'SyntaxError' ? false : `THREW ${error.name}`;
  }
};
