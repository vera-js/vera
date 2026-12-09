/**
 * **The server's DOM names elements as each engine does** (2026-11-23). `createElement` refuses a name whose first
 * character is not an ASCII letter unless it is `:`, `_` or a character from U+0080 followed only by ASCII letters and
 * digits, `-`, `.`, `:`, `_` and characters from U+0080, and accepts the rest by the relaxed rule. The server's answers
 * come from `scripts/build-hydration-fixture.mjs` (`--check`ed in the gate); jsdom still applies the older XML rule to
 * `·a`, `a!` and the controls, so only an engine can judge those. Attribute names likewise: an engine keeps VT, the
 * other controls and DEL in a name and refuses the parser's whitespace and NUL (2026-11-23).
 */
import { expect } from '@esm-bundle/chai';
import { ELEMENT_NAMES, STYLE_NAMES, STYLE_PRIORITIES } from './fixtures/hello-ssr.html.js';

it('style.setProperty sets what the server sets for each priority: nothing unless it is empty or important', () => {
  const ours = STYLE_PRIORITIES.priorities.map((priority) => {
    const element = document.createElement('div');
    element.style.setProperty('color', 'blue');
    element.style.setProperty('color', 'red', priority);
    return [element.style.getPropertyValue('color'), element.style.getPropertyPriority('color')];
  });
  expect(ours.filter(([value]) => value === 'blue').length).to.be.above(0, 'CONTROL: some priorities set nothing');
  expect(ours.filter(([value]) => value === 'red').length).to.be.above(0, 'CONTROL: some priorities set the value');
  expect(JSON.stringify(ours)).to.equal(JSON.stringify(STYLE_PRIORITIES.served));
});

/** A style method lower-cases a name in ASCII only (CSSOM): the Kelvin sign stays, so `font-\u212Aerning` names nothing. */
it('a style method reads a name as the server reads it: ASCII lower-cased, the Kelvin sign kept', () => {
  const ours = STYLE_NAMES.names.map((name) => {
    const element = document.createElement('div');
    element.style.setProperty('color', 'blue');
    element.style.setProperty(name, name.toLowerCase().includes('color') ? 'red' : 'none');
    return [element.getAttribute('style'), element.style.getPropertyValue(name)];
  });
  expect(ours.filter(([text]) => text.includes('color: red')).length).to.be.above(0, 'CONTROL: an upper-case name sets its property');
  expect(ours.filter(([text]) => text === 'color: blue;').length).to.be.above(1, 'CONTROL: some names set nothing');
  expect(JSON.stringify(ours)).to.equal(JSON.stringify(STYLE_NAMES.served));
});

it('createElement accepts and refuses the names the server accepts and refuses', () => {
  const ours = ELEMENT_NAMES.names.map((name) => {
    try {
      return document.createElement(name).localName;
    } catch (error) {
      return `THREW ${error.name}`;
    }
  });
  expect(ours.filter((answer) => answer.startsWith('THREW')).length).to.be.above(3, 'CONTROL: some names are refused');
  expect(JSON.stringify(ours)).to.equal(JSON.stringify(ELEMENT_NAMES.served));
});

it('setAttribute accepts and refuses the names the server accepts and refuses: controls and DEL are kept', () => {
  const ours = ELEMENT_NAMES.attributes.map((name) => {
    try {
      document.createElement('div').setAttribute(name, '1');
      return 'ok';
    } catch (error) {
      return `THREW ${error.name}`;
    }
  });
  expect(ours.filter((answer) => answer === 'ok').length).to.be.above(2, 'CONTROL: some names are accepted');
  expect(JSON.stringify(ours)).to.equal(JSON.stringify(ELEMENT_NAMES.servedAttributes));
});
