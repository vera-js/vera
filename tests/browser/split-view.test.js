/**
 * **`<vera-split-view>` in the engines**: real tracks and drags, in both directions and stacked, the panes' own CSS bounds, collapsing by a drag and
 * by Enter, snap points, what a narrower window does, a nested view, and a page's media rule over a dragged layout.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/split-view';
/** On the same page: its collapsed rules key on the attribute a collapsed pane has too. */
import '@vera-components/resizer';
import { frames, until } from './until.js';
import { ON } from './engine.js';

wire([renderer]);

let holder;
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder?.remove();
});
const mount = async (panes, attributes = '', style = 'inline-size:814px;block-size:300px') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<vera-split-view ${attributes} style="${style}">${panes}</vera-split-view>`;
  const host = holder.firstChild;
  await until(() => bars(host).length > 0 && bars(host)[0].hasAttribute('role'), `${ON}: served`, 2000);
  host.heard = [];
  host.addEventListener('splitviewresize', ({ detail }) => host.heard.push(detail));
  return host;
};
const bars = (host) => [...host.querySelectorAll(':scope > [data-vera-part="divider"]')];
const panes = (host) => [...host.querySelectorAll(':scope > [data-vera-pane]')];
const wide = (host) => panes(host).map((pane) => Math.round(pane.getBoundingClientRect().width));
const near = (read, want, what) => expect(read.every((value, i) => Math.abs(value - want[i]) <= 2) && read.length === want.length, `${ON}: ${what}: ${read}, wanted ${want}`).to.equal(true);
const grab = async (bar, dx, dy = 0) => {
  const { left, top, width, height } = bar.getBoundingClientRect();
  const [x, y] = [Math.round(left + width / 2), Math.round(top + height / 2)];
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [x + Math.round(dx / 2), y + Math.round(dy / 2)] });
  await sendMouse({ type: 'move', position: [x + dx, y + dy] });
};
const drag = async (bar, dx, dy) => {
  await grab(bar, dx, dy);
  await sendMouse({ type: 'up' });
};
/** Two bars of 7 in 814: 800 for three panes. */
const THREE = '<nav aria-label="N" style="min-width:100px">a</nav><main>b</main><aside style="max-width:300px">c</aside>';

it('a drag moves the two panes beside the bar and no other, writes sizes once, and tells once', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  near(wide(host), [200, 400, 200], 'CONTROL: as served');
  await grab(bars(host)[0], 60);
  near(wide(host), [260, 340, 200], 'under way');
  expect(host.getAttribute('sizes'), `${ON}: not before the end`).to.equal('200px 1fr 200px');
  await sendMouse({ type: 'up' });
  near(wide(host), [260, 340, 200], 'after');
  expect([host.heard.length, host.heard[0].reason], ON).to.deep.equal([1, 'pointer']);
  await drag(bars(host)[1], -30);
  near(wide(host), [260, 310, 230], 'the second bar');
});

it('a press on a grip the author put in a bar drags it; one on their button in it does not', async () => {
  const host = await mount('<nav>a</nav><div data-vera-part="divider" style="inline-size:15px"><span style="display:block;block-size:50%"></span><button type="button" style="display:block;inline-size:15px;block-size:50%;padding:0;border:0"></button></div><main>b</main>', 'sizes="200px 1fr"');
  const [grip, button] = bars(host)[0].children;
  /** The second pane is what the bar leaves, whatever the button makes the bar's width. */
  const [first, second] = wide(host);
  near([first], [200], 'CONTROL: as served');
  await drag(button, 60);
  near(wide(host), [first, second], 'the button is the author\'s');
  await drag(grip, 60);
  near(wide(host), [first + 60, second - 60], 'the grip is the bar');
});

it('a pane\'s own minimum and maximum stop it', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  await drag(bars(host)[0], -190);
  near(wide(host), [100, 500, 200], 'the minimum');
  await drag(bars(host)[1], -300);
  near(wide(host), [100, 400, 300], 'the maximum');
});

it('a length keeps its size in a narrower view, and a share gives way, down to a minimum', async () => {
  const host = await mount('<nav style="min-width:100px">a</nav><main style="min-width:150px">b</main>', 'sizes="200px 1fr"', 'inline-size:607px;block-size:200px');
  near(wide(host), [200, 400], 'CONTROL');
  await drag(bars(host)[0], 50);
  host.style.inlineSize = '457px';
  near(wide(host), [250, 200], 'narrower');
  host.style.inlineSize = '357px';
  near(wide(host), [200, 150], 'the share at its minimum, the length gives way');
});

it('right to left the first pane is on the right, and a drag to the left widens it', async () => {
  const host = await mount(THREE, 'dir="rtl" sizes="200px 1fr 200px"');
  await drag(bars(host)[0], -60);
  near(wide(host), [260, 340, 200], 'rtl');
});

it('stacked: the heights', async () => {
  const host = await mount('<div>a</div><div>b</div>', 'orientation="vertical"', 'inline-size:300px;block-size:407px');
  const high = () => panes(host).map((pane) => Math.round(pane.getBoundingClientRect().height));
  near(high(), [200, 200], 'CONTROL: even');
  await drag(bars(host)[0], 0, 50);
  near(high(), [250, 150], 'dragged');
});

it('dragged past half its minimum a collapsible pane goes to nothing, and back; what is in it is out of reach while it is', async () => {
  const host = await mount('<nav aria-label="N" style="min-width:120px;padding:10px" data-vera-collapsible><button>In</button></nav><main>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  await grab(bars(host)[0], -130);
  near(wide(host).slice(0, 1), [120], 'CONTROL: over half, it stops at its minimum, its padding in it');
  await sendMouse({ type: 'up' });
  await grab(bars(host)[0], -100);
  near(wide(host), [0, 800], 'past it, with the button still down');
  expect(host.firstChild.hasAttribute('data-vera-collapsed'), `${ON}: the page reads it at the end`).to.equal(false);
  await sendKeys({ press: 'Escape' });
  near(wide(host).slice(0, 1), [120], 'Escape');
  await sendMouse({ type: 'up' });
  await drag(bars(host)[0], -100);
  near(wide(host), [0, 800], 'collapsed');
  expect(host.heard.at(-1).collapsed, ON).to.deep.equal([true, false]);
  host.querySelector('button').focus();
  expect(document.activeElement === host.querySelector('button'), `${ON}: not focusable`).to.equal(false);
  await drag(bars(host)[0], 180);
  near(wide(host), [180, 620], 'opened by a drag');
  host.querySelector('button').focus();
  expect(document.activeElement === host.querySelector('button'), `${ON}: CONTROL, focusable again`).to.equal(true);
});

it('Enter collapses and brings back the size it had, the focus stays on the bar, and the other panes take its room', async () => {
  const host = await mount('<nav aria-label="N" style="min-width:100px" data-vera-collapsible>a</nav><main>b</main><aside>c</aside>', 'sizes="200px 1fr 200px"');
  const [bar] = bars(host);
  bar.focus();
  await sendKeys({ press: 'Enter' });
  near(wide(host), [0, 600, 200], 'collapsed');
  expect(document.activeElement === bar, ON).to.equal(true);
  await sendKeys({ press: 'Enter' });
  near(wide(host), [200, 400, 200], 'back');
});

it('Escape in a drag puts everything back and tells nothing; a double click gives back the sizes served', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  await grab(bars(host)[0], 60);
  near(wide(host), [260, 340, 200], 'CONTROL: it moved');
  await sendKeys({ press: 'Escape' });
  await sendMouse({ type: 'up' });
  near(wide(host), [200, 400, 200], 'back');
  expect([host.heard.length, host.getAttribute('sizes')], ON).to.deep.equal([0, '200px 1fr 200px']);
  await drag(bars(host)[0], 60);
  const { left, top, height } = bars(host)[0].getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + 3), Math.round(top + height / 2)], clickCount: 2 });
  bars(host)[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  near(wide(host), [200, 400, 200], 'as served');
});

it('snap holds a dragged bar at its places, within the threshold', async () => {
  const host = await mount('<div>a</div><div>b</div>', 'snap="50% repeat(200px)" snap-threshold="20" sizes="300px 1fr"', 'inline-size:807px;block-size:200px');
  await grab(bars(host)[0], -90);
  near(wide(host).slice(0, 1), [200], 'held at 200');
  await sendMouse({ type: 'up' });
  await drag(bars(host)[0], 60);
  near(wide(host).slice(0, 1), [260], 'CONTROL: far from every place, where the pointer is');
});

it('a view in a view has its own layout', async () => {
  const host = await mount('<nav>a</nav><vera-split-view><div>x</div><div>y</div></vera-split-view>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  const inner = host.querySelector('vera-split-view');
  await until(() => bars(inner).length === 1, `${ON}: served`, 2000);
  near(wide(inner), [296, 296], 'even');
  await drag(bars(inner)[0], 50);
  near(wide(inner), [346, 246], 'the inner');
  near(wide(host), [200, 600], 'the outer as it was');
  expect(host.heard.length, `${ON}: the event bubbles`).to.equal(1);
});

it('a page\'s own rule wins over a dragged layout with no !important', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  await drag(bars(host)[0], 60);
  near(wide(host), [260, 340, 200], 'CONTROL');
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('vera-split-view{display:block}vera-split-view > [data-vera-part="divider"]{display:none}');
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  expect(getComputedStyle(host).display, ON).to.equal('block');
  near(wide(host).slice(0, 2), [814, 814], 'full rows');
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
});

it('a bar\'s value is the share of the pane before it, with what is reachable now, read at focus', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  const [bar] = bars(host);
  bar.focus();
  expect(['aria-valuenow', 'aria-valuemin', 'aria-valuemax'].map((name) => bar.getAttribute(name)), ON).to.deep.equal(['25', '13', '75']);
});

it('a collapsed pane dragged open short of its minimum opens to it: the minimum is read though the pane has none while collapsed', async () => {
  const host = await mount('<nav aria-label="N" style="min-width:120px" data-vera-collapsible data-vera-collapsed>a</nav><main>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  near(wide(host), [0, 800], 'CONTROL: collapsed');
  await drag(bars(host)[0], 70);
  near(wide(host), [120, 680], 'opened');
  expect(host.getAttribute('sizes'), ON).to.equal('120px 1fr');
});

it('a bar dragged far toward the last open pane opens the collapsed one and does not shut the other', async () => {
  const host = await mount('<nav aria-label="N" data-vera-collapsible data-vera-collapsed>a</nav><main style="min-width:100px" data-vera-collapsible>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  near(wide(host), [0, 800], 'CONTROL: collapsed');
  await drag(bars(host)[0], 780);
  near(wide(host), [700, 100], 'the other at its minimum');
  expect(panes(host).map((pane) => pane.hasAttribute('data-vera-collapsed')), ON).to.deep.equal([false, false]);
});

it('the page opens a pane that was collapsed by hand: it is a pane still, and nothing of ours is left on it', async () => {
  const host = await mount('<nav aria-label="N" data-vera-collapsible>a</nav><main>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  bars(host)[0].focus();
  await sendKeys({ press: 'Enter' });
  near(wide(host), [0, 800], 'CONTROL: collapsed');
  host.firstChild.removeAttribute('data-vera-collapsed');
  await until(() => wide(host)[0] > 190, `${ON}: open`, 2000);
  near(wide(host), [200, 600], 'both panes');
  expect([host.firstChild.hasAttribute('hidden'), host.firstChild.hasAttribute('data-vera-shut'), bars(host).length], ON).to.deep.equal([false, false, 1]);
});

it('the bar is where the hand is and nothing jumps at the release, with a padding on one share, a wide bar and a view of a fractional width', async () => {
  const host = await mount('<nav style="padding:20px">a</nav><div data-vera-part="divider" style="inline-size:15px"></div><main>b</main><aside>c</aside>', 'sizes="1fr 1fr 2fr"', 'inline-size:1003.4px;block-size:200px');
  const exact = () => panes(host).map((pane) => pane.getBoundingClientRect().width);
  const before = exact();
  expect(before[0] - before[1] > 20, `${ON}: CONTROL, the padding is on top of its share: ${before}`).to.equal(true);
  await grab(bars(host)[0], 61);
  const held = exact();
  expect([61, -61, 0].every((by, i) => Math.abs(held[i] - before[i] - by) < 0.5), `${ON}: ${before} then ${held}`).to.equal(true);
  await sendMouse({ type: 'up' });
  const after = exact();
  expect(after.every((width, i) => Math.abs(width - held[i]) < 0.5), `${ON}: ${held} then ${after}`).to.equal(true);
});

it('stacked with no height of its own the panes have their content\'s', async () => {
  const host = await mount('<div><p style="margin:0;block-size:40px">a</p></div><div><p style="margin:0;block-size:60px">b</p></div>', 'orientation="vertical"', 'inline-size:300px');
  expect(panes(host).map((pane) => Math.round(pane.getBoundingClientRect().height)), ON).to.deep.equal([40, 60]);
});

it('a page that writes a pane\'s whole style attribute keeps the layout', async () => {
  const host = await mount('<nav>a</nav><main>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  host.firstChild.setAttribute('style', 'color: red');
  await until(() => wide(host)[0] === 200, `${ON}: laid out again`, 2000);
  expect(host.firstChild.style.color, `${ON}: CONTROL, the page's is there`).to.equal('red');
  near(wide(host), [200, 600], 'as it was');
});

it('a maximum holds in a wider view, and the other share takes what it leaves', async () => {
  const host = await mount('<nav style="max-width:300px">a</nav><main>b</main>', '', 'inline-size:807px;block-size:200px');
  near(wide(host), [300, 500], 'no hole');
});

it('a pane collapsed in a drag and opened in the same one: its room goes where the sizes say, and the release changes nothing', async () => {
  const host = await mount('<nav style="min-width:120px" data-vera-collapsible>a</nav><main>b</main><aside>c</aside>', 'sizes="200px 1fr 1fr"');
  await grab(bars(host)[0], -150);
  const shut = wide(host);
  near(shut, [0, 400, 400], 'under way');
  const { left, top, height } = bars(host)[0].getBoundingClientRect();
  await sendMouse({ type: 'move', position: [Math.round(left + 240), Math.round(top + height / 2)] });
  const open = wide(host);
  expect(open[0] > 200 && Math.abs(open[2] - 300) <= 1, `${ON}: open again, the third as it was: ${open}`).to.equal(true);
  await sendMouse({ type: 'up' });
  near(wide(host), open, 'after');
});

it('in a view too narrow for its lengths they share it, and a drag moves the two beside the bar alone', async () => {
  const host = await mount('<nav>a</nav><main>b</main><aside>c</aside>', 'sizes="400px 400px 400px"', 'inline-size:614px;block-size:200px');
  near(wide(host), [200, 200, 200], 'CONTROL: shrunk alike');
  await grab(bars(host)[1], 50);
  near(wide(host), [200, 250, 150], 'under way');
  await sendMouse({ type: 'up' });
  near(wide(host), [200, 250, 150], 'after');
});

it('in a drag one pane is written, the larger beside the bar takes the rest and the others stand; the release gives the shares back', async () => {
  const host = await mount('<nav>a</nav><main>b</main><aside>c</aside>', 'sizes="1fr 2fr 1fr"');
  const written = () => panes(host).map(({ style }) => `${style.flexGrow} ${parseFloat(style.flexBasis)}`);
  await grab(bars(host)[0], 60);
  near(wide(host), [260, 340, 200], 'under way');
  expect(written(), ON).to.deep.equal(['0 260', '1 0', '0 200']);
  await sendMouse({ type: 'up' });
  near(wide(host), [260, 340, 200], 'after');
  expect(panes(host).every(({ style }) => parseFloat(style.flexGrow) > 0), `${ON}: shares again`).to.equal(true);
});

it('in a view the page has scaled, the bar is where the hand is', async () => {
  const host = await mount('<nav>a</nav><main>b</main><aside>c</aside>', 'sizes="1fr 2fr 1fr"', 'inline-size:814px;block-size:300px;transform:scale(.5);transform-origin:0 0');
  near(wide(host), [100, 200, 100], 'CONTROL: half');
  await grab(bars(host)[0], 40);
  near(wide(host), [140, 160, 100], 'under way');
  await sendMouse({ type: 'up' });
  near(wide(host), [140, 160, 100], 'after');
});

it('dragged past the middle and back nothing jumps: which pane takes the rest is settled at the press', async () => {
  const host = await mount('<nav>a</nav><main>b</main><aside>c</aside>', 'sizes="1fr 2fr 1fr"');
  const { left, top, height } = bars(host)[0].getBoundingClientRect();
  await grab(bars(host)[0], 90);
  near(wide(host), [290, 310, 200], 'before the middle');
  for (const [by, want] of [[110, [310, 290, 200]], [250, [450, 150, 200]], [40, [240, 360, 200]]]) {
    await sendMouse({ type: 'move', position: [Math.round(left + 3.5) + by, Math.round(top + height / 2)] });
    near(wide(host), want, `by ${by}`);
  }
  await sendMouse({ type: 'up' });
  near(wide(host), [240, 360, 200], 'after');
});

it('snap="50%" is where even panes have the bar, in a padded view too', async () => {
  const host = await mount('<div>a</div><div>b</div>', 'snap="50%" snap-threshold="20"', 'box-sizing:border-box;inline-size:807px;block-size:200px;padding-inline:100px 0');
  const even = wide(host);
  await drag(bars(host)[0], -60);
  expect(Math.abs(wide(host)[0] - even[0]) > 50, `${ON}: CONTROL, away from it`).to.equal(true);
  await drag(bars(host)[0], 50);
  expect(Math.abs(panes(host)[0].getBoundingClientRect().width - panes(host)[1].getBoundingClientRect().width) < 0.5, `${ON}: even again: ${wide(host)}`).to.equal(true);
});

it('a collapsed size in em is of the pane, so the bar says what is laid out', async () => {
  const host = await mount('<nav style="font-size:20px" data-vera-collapsible="3em">a</nav><main>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px;font-size:10px');
  const [bar] = bars(host);
  bar.focus();
  const least = bar.getAttribute('aria-valuemin');
  await sendKeys({ press: 'Enter' });
  near(wide(host), [60, 740], 'laid out');
  expect([least, bar.getAttribute('aria-valuenow')], ON).to.deep.equal(['8', '8']);
});

it('snap counts the panes alone: 25% is 1fr 3fr, and a length for the second bar of three leaves the first bar out', async () => {
  const exact = (host) => panes(host).map((pane) => pane.getBoundingClientRect().width);
  const two = await mount('<div>a</div><div>b</div>', 'snap="25%" sizes="1fr 3fr"', 'inline-size:807px;block-size:200px');
  const served = exact(two);
  await drag(bars(two)[0], 100);
  expect(Math.abs(exact(two)[0] - served[0]) > 90, `${ON}: CONTROL, away from it`).to.equal(true);
  await drag(bars(two)[0], -95);
  expect(Math.abs(exact(two)[0] - served[0]) < 0.5, `${ON}: back: ${served} then ${exact(two)}`).to.equal(true);
  holder.remove();
  const three = await mount('<div>a</div><div>b</div><div>c</div>', 'snap="500px" sizes="200px 250px 1fr"');
  await drag(bars(three)[1], 45);
  near(wide(three), [200, 300, 300], 'the first two are 500');
});

it('a drag that only collapses writes no sizes (CONTROL: one that moves the bar does)', async () => {
  const host = await mount('<nav style="min-width:120px" data-vera-collapsible>a</nav><main>b</main>', '', 'inline-size:807px;block-size:200px');
  await drag(bars(host)[0], -380);
  near(wide(host), [0, 800], 'collapsed');
  expect([host.hasAttribute('sizes'), host.heard.length], ON).to.deep.equal([false, 1]);
  await drag(bars(host)[0], 300);
  expect(host.hasAttribute('sizes'), `${ON}: CONTROL`).to.equal(true);
});

/** Every event the view sends, heard or not, with the frame it came in. The count is asked for first, so it is up before the view's own frame. */
const follow = (host) => {
  const sent = [];
  let frame = 0;
  let on = true;
  const count = () => {
    frame++;
    if (on) requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
  const { dispatchEvent } = host;
  host.dispatchEvent = (event) => {
    if (event.type.startsWith('splitview')) sent.push({ type: event.type, frame, detail: event.detail });
    return dispatchEvent.call(host, event);
  };
  return { sent, stop: () => (on = false) };
};
const resizings = (sent) => sent.filter(({ type }) => type === 'splitviewresizing');
const same = (a, b) => a.sizes === b.sizes && a.collapsed.join() === b.collapsed.join() && a.pane === b.pane && a.reason === b.reason;

it('splitviewresizing comes at most once a frame in a real drag, with the sizes laid out, and splitviewresize last with the same detail', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  const { sent, stop } = follow(host);
  const shown = [];
  host.addEventListener('splitviewresizing', ({ detail }) => shown.push([parseFloat(detail.sizes), wide(host)[0]]));
  const { left, top, height } = bars(host)[0].getBoundingClientRect();
  const y = Math.round(top + height / 2);
  await grab(bars(host)[0], 20);
  for (const by of [30, 40, 50, 60]) await sendMouse({ type: 'move', position: [Math.round(left + 3.5) + by, y] });
  await until(() => shown.at(-1)?.[1] === 260, () => `${ON}: the last move told: ${JSON.stringify(shown)}`, 2000);
  await sendMouse({ type: 'up' });
  await until(() => host.heard.length === 1, `${ON}: the end`, 2000);
  await frames(2);
  stop();
  const told = resizings(sent);
  expect(new Set(told.map(({ frame }) => frame)).size, `${ON}: one a frame`).to.equal(told.length);
  expect(shown.every(([says, is]) => Math.abs(says - is) <= 1), `${ON}: what it says is laid out: ${JSON.stringify(shown)}`).to.equal(true);
  expect(sent.map(({ type }) => type).indexOf('splitviewresize'), `${ON}: the end event is the last`).to.equal(sent.length - 1);
  expect(same(told.at(-1).detail, sent.at(-1).detail), `${ON}: the same detail: ${told.at(-1).detail.sizes}, ${sent.at(-1).detail.sizes}`).to.equal(true);
});

it('several moves in one frame send one splitviewresizing though nobody listens, and moves that change nothing send none', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  const [bar] = bars(host);
  const { sent, stop } = follow(host);
  /** A pointer of our own: a real mouse cannot be made to move three times in one frame, and its own moves are left out. */
  const fire = (type, by, buttons = 1) => bar.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 77, button: type === 'pointermove' ? -1 : 0, buttons, clientX: 200 + by, clientY: 10 }));
  const move = (by) => fire('pointermove', by);
  fire('pointerdown', 0);
  for (let i = 1; i <= 3; i++) {
    for (const by of [2, 4, 6]) move(i * 10 + by);
    await frames(2);
    expect(resizings(sent).map(({ detail }) => parseFloat(detail.sizes)), `${ON}: frame ${i}`).to.deep.equal([216, 226, 236].slice(0, i));
  }
  for (const by of [36, 36]) {
    move(by);
    await frames(2);
  }
  expect(resizings(sent).length, `${ON}: the same place again`).to.equal(3);
  move(46);
  fire('pointerup', 46, 0);
  await frames(2);
  stop();
  expect(sent.slice(3).map(({ type }) => type), `${ON}: the end alone, and nothing after it`).to.deep.equal(['splitviewresize']);
  expect(parseFloat(sent.at(-1).detail.sizes), `${ON}: with the last sizes`).to.equal(246);
});

it('Escape after a splitviewresizing sends one more, with the sizes and the layout put back, and none waits', async () => {
  const host = await mount(THREE, 'sizes="200px 1fr 200px"');
  const { sent, stop } = follow(host);
  await grab(bars(host)[0], 60);
  await until(() => parseFloat(sent.at(-1)?.detail.sizes) === 260, `${ON}: CONTROL, told of the drag`, 2000);
  await sendKeys({ press: 'Escape' });
  near(wide(host), [200, 400, 200], 'back');
  const count = sent.length;
  expect([sent.at(-1).type, sent.at(-1).detail.sizes], ON).to.deep.equal(['splitviewresizing', '200px 1fr 200px']);
  await sendMouse({ type: 'up' });
  await frames(2);
  stop();
  expect([sent.length, host.heard.length], `${ON}: and no more`).to.deep.equal([count, 0]);
});

it('a listener that replaces the panes, or takes the view out, in a drag: the new ones drag, and nothing more is sent', async () => {
  const host = await mount('<nav>a</nav><main>b</main>', 'sizes="200px 1fr"', 'inline-size:807px;block-size:200px');
  const [old] = bars(host);
  host.addEventListener('splitviewresizing', () => host.replaceChildren(document.createElement('section'), document.createElement('article')), { once: true });
  await grab(old, 40);
  await until(() => bars(host).length === 1 && bars(host)[0] !== old && bars(host)[0].hasAttribute('role'), `${ON}: a new bar`, 2000);
  await sendMouse({ type: 'up' });
  near(wide(host), [200, 600], 'as the attribute says');
  await drag(bars(host)[0], 50);
  near(wide(host), [250, 550], 'the new bar drags');
  const { sent, stop } = follow(host);
  host.addEventListener('splitviewresizing', () => host.remove(), { once: true });
  await grab(bars(host)[0], 40);
  await until(() => !host.isConnected, `${ON}: taken out`, 2000);
  await sendMouse({ type: 'up' });
  await frames(2);
  stop();
  expect(sent.map(({ type }) => type), `${ON}: the one that took it out`).to.deep.equal(['splitviewresizing']);
});
