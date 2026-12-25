/**
 * `directiveRefuses` (`@verajs/directives/compile`) and the running directives give one answer in a real engine, on every
 * element: its list of the elements that have a `value` is this engine's own, with none missing and none too many.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, interactions, expressions, settled, rejections } from '../../packages/directives/dist/development/vera-directives.js';
import { each } from '../../packages/directives/dist/development/vera-directives-each.js';
import { directiveRefuses } from '../../packages/directives/dist/development/vera-directives-compile.js';
import { CODES, compare, HTML, KNOWN, LIES } from '../fixtures/directive-refuses.mjs';

wireDirectives([interactions, expressions, each]);
const run = (asked) => compare({ document, settled, rejections, directiveRefuses: asked });

it('on every element the code it says is the code of the refusal, and null where there is none', async () => {
  expect(HTML.length, 'CONTROL: the corpus').to.be.above(140);
  const { differ, count } = await run(directiveRefuses);
  expect(differ).to.deep.equal(KNOWN);
  for (const code of [...CODES, 'null']) expect(count[code], `CONTROL: ${code} was compared`).to.be.above(10);
});

it('CONTROL: a lie about one directive on one element is found, and nothing else is', async () => {
  for (const [name, tag, answer] of LIES) {
    const { differ } = await run((asked, element) => (asked === name && element.localName === tag ? answer : directiveRefuses(asked, element)));
    const found = differ.filter((line) => !KNOWN.includes(line));
    expect(found.length, `${name} on ${tag}`).to.be.above(0);
    for (const line of found) expect(line).to.include(`${name}: says ${answer}`).and.to.include(tag);
  }
});
