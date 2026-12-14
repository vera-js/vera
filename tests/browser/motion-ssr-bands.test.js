/**
 * **A server-rendered width band is a media query that matches, in every engine** (what jsdom cannot show: it parses media text
 * loosely). A band is the range query `(width < max + 1)`, and the server writes its sheet through `inert`, which
 * escapes the `<` of an end tag so a value cannot close the `<style>`. Outside a string, CSS reads the escape `\3c ` as
 * an identifier, not the `<` delimiter, so escaping a range query's `<` turns it into an unknown condition, which is
 * false at every width, and the band never applies. These rows show both halves on each engine: the escaped spelling
 * never matches (the reason `inert` keeps a band's own `<`), and the band `renderMotion` writes is valid and matches.
 */
import { expect } from '@esm-bundle/chai';
import { renderMotion } from '../../packages/motion/dist/development/vera-motion-ssr.js';

/** The media text of the first @media rule in a style element holding `css`. */
const mediaOf = (css) => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  try {
    const rule = [...style.sheet.cssRules].find((r) => r instanceof CSSMediaRule);
    return rule ? rule.media.mediaText : null;
  } finally {
    style.remove();
  }
};

it('CONTROL: the range spelling with a literal < is a valid query that matches', () => {
  const text = mediaOf('@media (width < 99999px) { #x { color: red } }');
  expect(text).to.not.equal(null);
  expect(text).to.not.equal('not all');
  expect(matchMedia(text).matches, `${text} matches a viewport narrower than 99999px`).to.equal(true);
});

it('the same query with its < escaped never matches (why the server keeps a band\'s own <)', () => {
  /** Engines keep the escaped text as an unknown condition rather than serializing it as `not all`, and an unknown
   *  condition is false: the band never applies, at any width. */
  const text = mediaOf('@media (width \\3c  99999px) { #x { color: red } }');
  expect(text, 'CONTROL: the rule was read').to.not.equal(null);
  expect(matchMedia(text).matches, `${text} would match a viewport narrower than 99999px if it were a range`).to.equal(false);
});

it('the band renderMotion writes is a valid query, and it matches the page\'s width', () => {
  const doc = new DOMParser().parseFromString(
    `<!doctype html><head></head><body><div data-vd-motion="{ keyframes: { opacity: '0% 0.6, 100% 0.6; [0-99998]: 0% 0.1, 100% 0.1' } }">x</div></body>`,
    'text/html');
  const report = renderMotion(doc);
  expect(report.rendered, 'CONTROL: the element rendered').to.equal(1);
  const css = doc.head.querySelector('style[data-vm-sheet="motion"]').textContent;
  expect(css, 'the band is written with a literal <').to.contain('(width < 99999px)');
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  try {
    const bands = [...style.sheet.cssRules].filter((r) => r instanceof CSSMediaRule && /width/.test(r.media.mediaText));
    expect(bands.length, 'CONTROL: the band rule is in the sheet').to.equal(1);
    expect(bands[0].media.mediaText).to.not.equal('not all');
    expect(matchMedia(bands[0].media.mediaText).matches, 'it matches').to.equal(true);
  } finally {
    style.remove();
  }
});
