/**
 * **What is a selector and what is none**, one table for the engines and for the server's DOM. `tests/browser/selector-grammar.test.js`
 * asks each engine; `tests/ssr-selector-grammar.test.mjs` holds the server to the same rows. jsdom is not the oracle: its
 * selector engine is its own, and it takes `.-` and a quoted value broken over two lines.
 */

/** Every engine takes these, and the server answers them. */
export const TAKEN = [
  '*', 'p', 'P', '.a', '#a', '.a.b', 'p.a#b[c]', '.-a', '.--a', '.--', '._a', '.\u00e9', '.a\u00b7b', '#\u65e5', 'x-\u00e9', '.a\\:b', '.\\31 a', '.\\31', '#\\31 23', '.\\-', '.a\\.b',
  '[x]', '[ x ]', '[x="a"]', "[x='a']", '[x=a]', '[x = a ]', '[x=-a]', '[x=--]', '[x=\\31]', '[x="1"]', '[x=""]', '[x="a" i]', '[x="a"i]', '[x=a i]',
  '[x="a,b"]', '[x="a)b"]', '[x="a]b"]', '[x="{}"]', '[x="/*"]', '[x="a\\\nb"]', '[x="a\\\r\nb"]', '[x="\\a\nb"]', '[x="\\a\r\nb"]', "[x='\\00000a\fb']", ':not([x="\\a\n)"])', '[x~=a]', '[x|=a]', '[x^=a]', '[x$=a]', '[x*=a]', '[data-x\\:y]', '[\u00e9]',
  'a b', 'a > b', 'a>b', 'a + b', 'a~b', 'a\tb', 'a\nb', ' a ', 'a, b', 'a,b', 'a\n,\nb', ':not(.a)', ':not( .a )', ':NOT(.a)', ':not([x="a)"])', ':not(:not(.a))', ':scope', ':scope > b', ':disabled', ':ENABLED', '*.a', '*[x]',
];

/** Every engine throws a `SyntaxError` for these, and so does the server. */
export const REFUSED = [
  '', ' ', ',', 'a,', ',a', 'a,,b', '.', '#', '.1a', '#1a', '.-', '#-', '.-1', '. a', '# a', '1', '-1', '-', '[', ']', '[]', '[1]', '[x=1]', '[x=]', '[x=-]', '[x=a b]', '[x="a" ii]', '[x"a"]', '[x==a]',
  '[x="a\nb"]', '[x="a\rb"]', '[x="\\a \nb"]', '[x="\\a\n\nb"]', "[x='a\fb']", '[x=/*]', '[x=url(]', '[x=a}b]', '[x=a)b]', '[x="a"b]', 'a)', '(a)', 'a > ', '> a', 'a/**/b', 'a >> b', 'a > > b', 'a + , b', '[x]b', '.a*', ':not(.a)b', '**',
  ':not()', ':not(', ':not', ':not(.a,)', ':', '::', ':1', ':hoverr', ':hoverr()', ':hover()', ':is', ':nth-child', ':nth-child()', ':nth-child(a)', ':nth-child(2n + -1)', ':nth-child(+ 2)', ':nth-child(+ n)', ':foo(.a)', ':nth-child(2 n)', ':lang()', ':lang(1)', ':dir()', ':dir(a b)', ':not(:hoverr)', ':hover:hoverr', ':is(.a))', '.a:hover, .1a', '.a\u000bb', 'a > \u000bb', '.a{', '.a}', '.a;', '.a!', '.a@b', '.a$', '.a"', '.a<b', 'a & ) b', '.a:hover){}body{', '.a:hover) {} (',
];

/** Every engine takes these. The server knows them for selectors and cannot answer them: it refuses where there is an element to ask. */
export const UNANSWERED = [
  ':active', ':any-link', ':autofill', ':checked', ':default', ':defined', ':empty', ':first-child', ':first-of-type', ':focus', ':focus-visible', ':focus-within', ':fullscreen', ':hover', ':in-range', ':indeterminate', ':invalid',
  ':last-child', ':last-of-type', ':link', ':modal', ':only-child', ':only-of-type', ':open', ':host', ':optional', ':out-of-range', ':placeholder-shown', ':popover-open', ':read-only', ':read-write', ':required', ':root', ':target', ':user-invalid', ':user-valid', ':valid', ':visited',
  ':HOVER', '.a:hover', '.a:hover > b', '.a, b:hover', ':not(:hover)', ':not(.a, .b)', ':not(.a .b)', ':is(.a, .b)', ':is(.a > b, c)', ':is()', ':is( )', ':where()', ':where(.a)', ':is(:hover, :not(.a))',
  ':nth-child(2)', ':nth-child(2n + 1)', ':nth-child(2n+1)', ':nth-child( ODD )', ':nth-child(-n+3)', ':nth-child(+n)', ':nth-child(n - 2)', ':nth-last-child(even)', ':nth-of-type(1)', ':nth-last-of-type(-2)', ':lang(en)', ':lang( en )', ':dir(rtl)', ':state(a)',
];

/**
 * The engines differ on these. Chromium's `:lang()` takes one bare name, and no list or string, which the specification has and
 * the others take (Chromium 159, Firefox 159, WebKit 27.2). The server follows the specification, and cannot answer them.
 */
export const CHROMIUM_REFUSES = [':lang(en, fr)', ':lang("fr")', ':lang( en , "fr")'];

/** Every engine takes these, and the server refuses them wherever they are asked: its matcher does not read them. */
export const ENGINES_ALONE = [
  /** `:is()` and `:where()` forgive what they cannot read; a mistake in one is a mistake here. */
  ':is(:hoverr)', ':where(.a, :hoverr)',
  ':nth-child(even of .a)', ':has(> b)', ':host(.a)', 'a::before', '::after', '*|*', '*|a', '|a', '[|x]', '[*|x]', 'a/**/.b', '/* a */ b',
  /** Closed by the end of the text, as CSS closes them. The server asks for the closed form. */
  '[x', '[x=a', '[x="a"', '[x="a', ':not(.a', ':not([x="a', ':is(.a', ':is(.a:hover', '.a /*', '[x/*]',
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
