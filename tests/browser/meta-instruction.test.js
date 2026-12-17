/**
 * A bound `content` on a refresh `<meta>` does not navigate, in a real engine: core's renderer and lite, written after the
 * `http-equiv` and before it. The control is the same meta written by hand, which navigates. Each in a frame, since the
 * thing to see is a navigation; the bound frames are ready before the control starts, so when the control has left its
 * page each bound one has had longer to leave its own.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';

const at = (path) => new URL(path, import.meta.url).href;
const CORE = at('../../packages/core/dist/development/vera.js');
const RENDERER = at('../../packages/renderer/dist/development/vera-renderer.js');
const LITE = at('../../packages/lite/dist/development/vera-lite.js');

const frame = (markup) => {
  const el = document.createElement('iframe');
  el.loads = 0;
  el.addEventListener('load', () => el.loads++);
  el.srcdoc = markup;
  document.body.append(el);
  return el;
};

it('a bound content on a refresh meta does not navigate, from core or lite, and a hand-written one does', async () => {
  const away = at('../../package.json');
  const value = `0;url=${away}`;
  const metas = [
    'h`<meta http-equiv="refresh" content=${v}><i title=${v}></i>`',
    'h`<meta content=${v} HTTP-EQUIV="refresh"><i title=${v}></i>`',
  ];
  const core = metas.map((meta) =>
    frame(`<div id="host"></div><script type="module">
      import { html, wire } from '${CORE}'; import { renderer, renderInto } from '${RENDERER}';
      wire([renderer]); const v = ${JSON.stringify(value)}; const h = html;
      renderInto(${meta}, document.getElementById('host')); window.ready = 1;</script>`));
  const lite = metas.map((meta, n) =>
    frame(`<script type="module">
      import { define, html } from '${LITE}'; const v = ${JSON.stringify(value)}; const h = html;
      define('t-meta-${n}', () => () => ${meta}); document.body.append(document.createElement('t-meta-${n}')); window.ready = 1;</script>`));
  const bound = [...core, ...lite];
  for (const el of bound) {
    await until(() => el.contentWindow?.ready === 1, 'the bound frame is ready', 8000);
    expect(el.contentDocument.querySelector('i')?.title, 'CONTROL: the template rendered its values').to.equal(value);
  }
  const control = frame(`<meta http-equiv="refresh" content="${value}">`);
  await until(() => control.loads === 2, 'CONTROL: the hand-written one navigates', 8000);
  for (const el of bound) expect(el.loads, 'the bound frame stayed').to.equal(1);
  for (const el of [...bound, control]) el.remove();
});
