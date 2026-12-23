/**
 * **An answer that is not sent as HTML is not put in the page**, in a real engine: one body, an image with a handler that
 * counts, asked for as `application/pdf` and as `text/html`. Node's rows hold the rule for every type; this one holds that
 * nothing in a refused answer runs, which only an engine that loads images can say.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, interactions, expressions, remote, settled, rejections } from '../../packages/directives/dist/development/vera-directives.js';
import { until } from './until.js';
import { ON } from './engine.js';

wireDirectives([expressions, interactions, remote]);

const box = async (type, place) => {
  const host = document.createElement('div');
  host.setAttribute('data-vd-state', '{ total: 1 }');
  host.innerHTML = `<div data-vd-fetch="{ url: '/wtr-typed?type=${encodeURIComponent(type)}', on: 'load', into: 'self', place: '${place}' }"><u>before</u></div>`;
  document.body.append(host);
  await settled();
  return host.firstElementChild;
};

for (const place of ['replace', 'append']) it(`${place}: a file sent as application/pdf runs nothing and leaves the region as it was; the same body sent as text/html is swapped in`, async () => {
  window.typedRan = 0;
  const file = await box('application/pdf', place);
  await until(() => rejections(file).length > 0 || file.querySelector('#typed'), `${ON}: refused, or swapped`, 4000);
  expect(file.innerHTML, ON).to.equal('<u>before</u>');
  expect(rejections(file).map((r) => r.code).join(), ON).to.equal('fetch-not-html');
  const page = await box('text/html', place);
  await until(() => window.typedRan > 0, `${ON}: CONTROL: the handler of swapped markup runs`, 4000);
  expect(page.querySelector('#typed') !== null, `${ON}: CONTROL: swapped in`).to.equal(true);
  expect(window.typedRan, `${ON}: once, from the HTML alone`).to.equal(1);
  file.parentElement.remove();
  page.parentElement.remove();
});
