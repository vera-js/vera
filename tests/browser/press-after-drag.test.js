/**
 * **The first press after a native drag is a press, on each thing that listens for one.** WebKit says it as a `pointermove` with `button: 0` and
 * `buttons: 1`, and ends the drag with neither `pointerup` nor `pointercancel` (`docs/BROWSER-LEDGER.md`). A link of the page starts the drag, none
 * of our code. Each row does its gesture once before any drag, the CONTROL, and once right after one.
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/color-picker';
import '@vera-components/scheduler';
import '@vera-components/signature-pad';
import '@vera-components/sortable-list';
import '@vera-components/split-view';
import { wireDirectives, expressions, interactions, sensors, settled } from '../../packages/directives/dist/development/vera-directives.js';
import { lightDismiss } from '../../packages/hooks/dist/development/vera-hooks-light-dismiss.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer]);
wireDirectives([expressions, interactions, sensors]);

let holder;
const mount = (markup) => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.cssText = 'position:fixed;inset:0;background:white;color:black';
  holder.innerHTML = `<div style="position:absolute;inset:10px auto auto 10px;inline-size:600px">${markup}</div><a id="away" href="#away" style="position:absolute;inset:auto auto 40px 20px">A link of the page</a>`;
};
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder.remove();
});
const $ = (selector) => holder.querySelector(selector);
/** A point of a node, as parts of its box. */
const at = (node, x = 0.5, y = 0.5) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width * x), Math.round(box.top + box.height * y)];
};
/** Down at one point, over to another, and up. */
const pull = async ([x, y], [toX, toY]) => {
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'down' });
  for (const part of [0.1, 0.4, 0.7, 1]) {
    await sendMouse({ type: 'move', position: [Math.round(x + (toX - x) * part), Math.round(y + (toY - y) * part)] });
    await frames();
  }
  await sendMouse({ type: 'up' });
  await frames(2);
};
/** The engine's own drag of a link, let go over empty page. */
const dragLink = async (link = $('#away'), to = null) => {
  let began = 0;
  const onStart = (event) => {
    if (!event.defaultPrevented) began++;
  };
  window.addEventListener('dragstart', onStart);
  const from = at(link);
  await pull(from, to ?? [from[0] + 200, from[1] - 20]);
  window.removeEventListener('dragstart', onStart);
  expect(began, `${ON}: CONTROL, the link was dragged`).to.equal(1);
};

describe('the press right after a drag', () => {
  it('chooses a color in the area', async () => {
    mount('<vera-color-picker><input name="color" value="#3366ff"></vera-color-picker>');
    const area = await until(() => $('[data-vera-part="area"]'), `${ON}: the panel`, 4000);
    const press = async (x, y) => {
      await sendMouse({ type: 'click', position: at(area, x, y) });
      return Math.round(Number($('[data-vera-part="saturation"]').value) / 10);
    };
    expect(await press(0.8, 0.2), `${ON}: CONTROL`).to.equal(8);
    await dragLink();
    expect(await press(0.3, 0.2), ON).to.equal(3);
  });

  it('pulls a bar of a split view', async () => {
    mount('<vera-split-view sizes="200px 1fr" style="inline-size:600px;block-size:120px"><nav aria-label="N">a</nav><main>b</main></vera-split-view>');
    const bar = await until(() => $('[data-vera-part="divider"][role]'), `${ON}: served`, 4000);
    const width = () => $('nav').getBoundingClientRect().width;
    const more = async () => {
      const [was, [x, y]] = [width(), at(bar)];
      await pull([x, y], [x + 60, y]);
      return Math.abs(width() - was - 60) <= 2;
    };
    expect(await more(), `${ON}: CONTROL, ${width()}`).to.equal(true);
    await dragLink();
    expect(await more(), `${ON}: ${width()}`).to.equal(true);
  });

  it('draws the first stroke of a signature', async () => {
    mount('<vera-signature-pad name="signature" style="display:block;inline-size:250px"><label>Name <input name="signed-by"></label></vera-signature-pad>');
    const pad = await until(() => $('[data-vera-part="pad"]'), `${ON}: the pad`, 4000);
    const strokes = () => pad.querySelectorAll('path').length;
    await pull(at(pad, 0.2), at(pad, 0.7));
    expect(strokes(), `${ON}: CONTROL`).to.equal(1);
    await dragLink();
    await pull(at(pad, 0.2, 0.7), at(pad, 0.7, 0.7));
    expect(strokes(), ON).to.equal(2);
  });

  it('outside a region closes it; a move over the page with no button does not', async () => {
    mount('<div id="region" style="inline-size:100px;block-size:60px;background:#def"></div><div id="page" style="block-size:60px"></div>');
    let closed = 0;
    const dismiss = lightDismiss($('#region'), () => {
      closed++;
      dismiss.deactivate();
    });
    dismiss.activate();
    await sendMouse({ type: 'click', position: at($('#page')) });
    expect(closed, `${ON}: CONTROL`).to.equal(1);
    await dragLink();
    dismiss.activate();
    await sendMouse({ type: 'move', position: at($('#page'), 0.2) });
    await sendMouse({ type: 'move', position: at($('#page'), 0.8) });
    expect(closed, `${ON}: no button`).to.equal(1);
    await sendMouse({ type: 'click', position: at($('#region')) });
    expect(closed, `${ON}: a press inside`).to.equal(1);
    dismiss.deactivate();
    await dragLink();
    dismiss.activate();
    await sendMouse({ type: 'click', position: at($('#page')) });
    expect(closed, ON).to.equal(2);
    dismiss.deactivate();
  });

  it('lifts a row of a sortable list', async () => {
    const row = (name) => `<li id="${name}" style="block-size:40px"><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`;
    mount(`<vera-sortable-list><ul>${row('a')}${row('b')}${row('c')}</ul></vera-sortable-list>`);
    await frames(2);
    const order = () => [...holder.querySelectorAll('li')].map(({ id }) => id).join('');
    const handle = (name) => $(`#${name} [data-vera-part="handle"]`);
    const below = (name) => [at(handle('a'))[0], at($(`#${name}`), 0, 0.7)[1]];
    await pull(at(handle('a')), below('c'));
    expect(order(), `${ON}: CONTROL`).to.equal('bca');
    await dragLink();
    await pull(at(handle('b')), below('a'));
    expect(order(), ON).to.equal('cab');
  });

  it('pulls the end edge of an event, and does not move the event', async () => {
    mount('<vera-scheduler date="2026-12-03" today="2026-12-03" first-day="sun" lang="en" movable resizable><ol><li data-day="2026-12-03"><h3>3</h3><ul><li><b id="plain">Plain</b></li></ul></li></ol></vera-scheduler>');
    await frames(2);
    const host = $('vera-scheduler');
    const heard = [];
    for (const type of ['schedulermove', 'schedulerresize']) host.addEventListener(type, ({ detail }) => heard.push(`${type} ${(detail.end ?? detail.to).day}`));
    const edge = async (date) => {
      heard.length = 0;
      const { right, top, height } = $('#plain').closest('li').getBoundingClientRect();
      await pull([Math.round(right - 3), Math.round(top + height / 2)], at(host.querySelector(`li[data-day="${date}"]`), 0.5, 0.8));
      return [...heard];
    };
    expect(await edge('2026-12-05'), `${ON}: CONTROL`).to.deep.equal(['schedulerresize 2026-12-05']);
    await dragLink();
    expect(await edge('2026-12-05'), ON).to.deep.equal(['schedulerresize 2026-12-05']);
  });
});

it('a link dragged out of an element with data-vd-swipe leaves no swipe for the next press (CONTROL: a swipe is one)', async () => {
  const count = "{ n: n + 1 }";
  mount(`<div data-vd-state="{ n: 0 }"><div id="area" data-vd-swipe="{ left: ${count}, right: ${count}, up: ${count}, down: ${count} }" style="block-size:120px;background:#eee"><a id="in" href="#in" style="display:inline-block;margin:20px">A link</a></div><b id="n" data-vd-text="n"></b></div>`);
  await settled();
  const swipes = async () => {
    await settled();
    return Number($('#n').textContent);
  };
  const [x, y] = at($('#in'));
  await dragLink($('#in'), [x, y + 200]);
  expect(await swipes(), `${ON}: the drag is none`).to.equal(0);
  await sendMouse({ type: 'click', position: [x + 200, y] });
  expect(await swipes(), `${ON}: nor is a press`).to.equal(0);
  await pull([x + 200, y], [x + 300, y]);
  expect(await swipes(), `${ON}: CONTROL`).to.equal(1);
});
