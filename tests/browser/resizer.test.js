/**
 * **`data-vera-resizer` in the engines**: a real drag in each layout, the target's own CSS bounds, a padded content box, a target after the bar,
 * right to left, Escape, what is left of a collapsed one, the size served in the markup, and a shadow root.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { adopt } from '../../packages/components/resizer/dist/development/vera-resizer.js';
import '../../packages/components/steps/dist/development/vera-steps.js';
import { until } from './until.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const line = (way = 'vertical', more = '') => `<div data-vera-resizer role="separator" tabindex="0" aria-orientation="${way}" aria-valuenow="200" aria-label="Size" ${more}></div>`;
const ROW = 'display:flex;width:800px;height:200px';

let holder;
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder?.remove();
});
/** A parent of `style` with the target (`aside`), the bar and the rest. */
const mount = (style, { aside = 'width:200px;height:200px', bar = line(), dir = 'ltr', after = false } = {}) => {
  holder = document.body.appendChild(document.createElement('div'));
  const target = `<aside id="rz" style="${aside}">needle</aside>`;
  const rest = '<main style="flex:1;min-width:0">Editor</main>';
  holder.innerHTML = `<div dir="${dir}" style="${style}">${after ? rest + bar + target : target + bar + rest}</div>`;
  const heard = [];
  holder.addEventListener('resizerresize', ({ detail }) => heard.push(detail));
  return { aside: holder.querySelector('aside'), bar: holder.querySelector('[data-vera-resizer]'), heard };
};
const center = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};
/** A driven Firefox may lose a move and a release that are outside the window (the browser ledger), so no row sends one there. */
const inWindow = ([x, y]) => {
  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) throw new Error(`${x},${y} is outside the window of ${innerWidth} by ${innerHeight}: drag less far`);
  return [x, y];
};
const grab = async (bar, dx, dy) => {
  const [x, y] = center(bar);
  const end = inWindow([x + dx, y + dy]);
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [x + Math.round(dx / 2), y + Math.round(dy / 2)] });
  await sendMouse({ type: 'move', position: end });
};
const drag = async (bar, dx, dy) => {
  await grab(bar, dx, dy);
  await sendMouse({ type: 'up' });
  await frame();
};
const near = (read, want, what) => expect(Math.abs(read - want), `${ON}: ${what}, read ${read}`).to.be.at.most(2);

for (const [name, style, way, dx, dy, side, written] of [
  ['a flex row', ROW, 'vertical', 60, 0, 'width', 'flex'],
  ['a flex column', 'display:flex;flex-direction:column;width:400px;height:600px', 'horizontal', 0, 60, 'height', 'flex'],
  ['a grid with an auto track', 'display:grid;grid-template-columns:auto auto 1fr;width:800px;height:200px', 'vertical', 60, 0, 'width', 'width'],
  ['a block', 'width:800px', 'horizontal', 0, 60, 'height', 'height'],
])
  it(`${name}: a drag adds its travel over the page's own inline size, in one property, and is told once`, async () => {
    const { aside, bar, heard } = mount(style, { bar: line(way) });
    near(aside.getBoundingClientRect()[side], 200, 'CONTROL: the page\'s size');
    await drag(bar, dx, dy);
    near(aside.getBoundingClientRect()[side], 260, name);
    expect(aside.style.getPropertyValue(written), `${ON}: ${written}`).to.not.equal('');
    expect(heard.map(({ reason }) => reason), ON).to.deep.equal(['pointer']);
    near(Number(bar.getAttribute('aria-valuenow')), 260, 'aria-valuenow');
  });

it('data-vera-collapsible: a drag past half the minimum collapses it on the shared rule, and one back opens it (CONTROL: without it the minimum stops it)', async () => {
  const plain = mount(ROW, { aside: 'width:200px;min-width:100px;height:200px' });
  await drag(plain.bar, -160, 0);
  expect([plain.aside.hidden, Math.round(plain.aside.getBoundingClientRect().width)], `${ON}: CONTROL`).to.deep.equal([false, 100]);
  holder.remove();
  const { aside, bar, heard } = mount(ROW, { aside: 'width:200px;min-width:100px;height:200px', bar: line('vertical', 'data-vera-collapsible') });
  await drag(bar, -120, 0);
  expect([aside.hasAttribute('data-vera-collapsed'), Math.round(aside.getBoundingClientRect().width)], `${ON}: 80 is past 50: not yet`).to.deep.equal([false, 100]);
  await drag(bar, -60, 0);
  expect([aside.hasAttribute('data-vera-collapsed'), aside.hidden !== false || aside.getAttribute('hidden') !== null, heard.at(-1)], `${ON}: collapsed`).to.deep.equal([true, true, { size: 0, collapsed: true, reason: 'pointer' }]);
  expect(aside.style.flexBasis, `${ON}: the size it had, for Enter`).to.equal('100px');
  await drag(bar, 150, 0);
  expect(aside.hasAttribute('data-vera-collapsed'), `${ON}: open`).to.equal(false);
  near(aside.getBoundingClientRect().width, 150, 'opened where it was let go');
  expect(heard.at(-1).collapsed, ON).to.equal(false);
});

it('a track of 1fr does not follow, and nothing is told (as the README says)', async () => {
  const { aside, bar, heard } = mount('display:grid;grid-template-columns:1fr auto 1fr;width:800px;height:200px', { aside: 'min-width:0' });
  const before = [aside.getBoundingClientRect().width, bar.getBoundingClientRect().left];
  await grab(bar, -60, 0);
  near(aside.getBoundingClientRect().width, before[0] - 60, 'CONTROL: the item shrank in its track');
  await sendMouse({ type: 'up' });
  await frame();
  expect([aside.getBoundingClientRect().width, bar.getBoundingClientRect().left], ON).to.deep.equal(before);
  expect([heard.length, aside.style.width], ON).to.deep.equal([0, '']);
});

it('a content box with padding does not jump, and its bounds are the box\'s', async () => {
  const { aside, bar } = mount(ROW, { aside: 'box-sizing:content-box;width:200px;padding:0 30px;max-width:250px' });
  near(aside.getBoundingClientRect().width, 260, 'CONTROL: the box is wider than its width');
  await drag(bar, 20, 0);
  near(aside.getBoundingClientRect().width, 280, 'by the travel alone');
  await drag(bar, 200, 0);
  near(aside.getBoundingClientRect().width, 310, 'the max and the padding');
  expect(bar.getAttribute('aria-valuemax'), ON).to.equal('310');
});

it('a content box that scrolls does not shrink by its scrollbar at the first move', async () => {
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = '#rz::-webkit-scrollbar{width:16px}';
  const { aside, bar } = mount(ROW, { aside: 'width:200px;height:100px;overflow-y:scroll' });
  const takes = aside.clientWidth < aside.offsetWidth;
  const before = aside.getBoundingClientRect().width;
  await drag(bar, 20, 0);
  style.remove();
  near(aside.getBoundingClientRect().width, before + 20, `by the travel alone (the scrollbar takes room: ${takes})`);
});

it('a percentage holds it too, and the bar says the size it got', async () => {
  const { aside, bar } = mount(ROW, { aside: 'width:200px;max-width:40%' });
  await drag(bar, 300, 0);
  near(aside.getBoundingClientRect().width, 320, '40% of 800');
  expect(bar.getAttribute('aria-valuenow'), ON).to.equal('320');
  expect(bar.hasAttribute('aria-valuemax'), `${ON}: a percentage is no number here`).to.equal(false);
  holder.firstChild.style.width = '1200px';
  near(aside.getBoundingClientRect().width, 320, 'what it got is kept, with more room too');
});

it('a target after the bar grows toward it, and right to left one before it does', async () => {
  const right = mount(ROW, { after: true, bar: line('vertical', 'aria-controls="rz"') });
  await drag(right.bar, -60, 0);
  near(right.aside.getBoundingClientRect().width, 260, 'after');
  holder.remove();
  const rtl = mount(ROW, { dir: 'rtl' });
  await drag(rtl.bar, -60, 0);
  near(rtl.aside.getBoundingClientRect().width, 260, 'rtl');
});

it('Escape in a drag puts it back and tells nothing; a click changes nothing and arrives', async () => {
  const { aside, bar, heard } = mount(ROW);
  let clicks = 0;
  bar.addEventListener('click', () => clicks++);
  await grab(bar, 60, 0);
  near(aside.getBoundingClientRect().width, 260, 'CONTROL: it moved');
  await sendKeys({ press: 'Escape' });
  near(aside.getBoundingClientRect().width, 200, 'back');
  await sendMouse({ type: 'up' });
  clicks = 0;
  await sendMouse({ type: 'click', position: center(bar) });
  await until(() => clicks === 1, `${ON}: the click`, 1000);
  expect([heard.length, aside.style.flex], ON).to.deep.equal([0, '']);
  await drag(bar, 30, 0);
  await until(() => clicks === 2, `${ON}: a drag that ends on the bar clicks it too`, 1000);
});

it('Enter leaves nothing of it, whatever the page says of its width and display, with focus on the bar; Enter brings back the size it had', async () => {
  const { aside, bar, heard } = mount(ROW, { aside: 'display:flex;width:200px;min-width:120px;padding:10px' });
  bar.focus();
  await sendKeys({ press: 'ArrowRight' });
  await until(() => heard.length === 1, `${ON}: the arrow`, 1000);
  const had = aside.getBoundingClientRect().width;
  await sendKeys({ press: 'Enter' });
  near(aside.getBoundingClientRect().width, 0, 'collapsed');
  aside.innerHTML = '<button>In</button>';
  aside.firstChild.focus();
  expect(document.activeElement === bar, `${ON}: what is in it takes no focus`).to.equal(true);
  expect(aside.getAttribute('hidden'), ON).to.equal('onbeforematch' in aside ? 'until-found' : '');
  expect(document.activeElement === bar, ON).to.equal(true);
  near(holder.querySelector('main').getBoundingClientRect().left, bar.getBoundingClientRect().right, 'the rest took its place');
  await sendKeys({ press: 'Enter' });
  near(aside.getBoundingClientRect().width, had, 'as it was');
});

it('text found inside two collapsed ones, one in the other, opens both (where the engine opens by a fragment at all)', async function () {
  const probe = document.body.appendChild(document.createElement('div'));
  probe.innerHTML = '<div hidden="until-found"><p id="rz-probe">x</p></div>';
  const go = async (id, done) => {
    location.hash = id;
    try {
      await until(done, id, 1000);
      return true;
    } catch {
      return false;
    } finally {
      history.replaceState(null, '', location.pathname + location.search);
    }
  };
  const opens = await go('rz-probe', () => !probe.firstChild.hasAttribute('hidden'));
  probe.remove();
  if (!opens) this.skip();
  const { aside, bar, heard } = mount(ROW);
  aside.innerHTML = `<div style="display:flex"><section style="width:80px"><p id="rz-deep">deep</p></section>${line()}</div>`;
  const inner = aside.querySelector('[data-vera-resizer]');
  for (const each of [inner, bar]) {
    each.focus();
    await sendKeys({ press: 'Enter' });
  }
  /** The inner bar is out of reach in the collapsed outer one, so it was first. */
  expect([aside, aside.querySelector('section')].map((node) => node.getAttribute('hidden')), `${ON}: CONTROL`).to.deep.equal(['until-found', 'until-found']);
  expect(await go('rz-deep', () => !aside.hasAttribute('hidden') && !aside.querySelector('section').hasAttribute('hidden')), `${ON}: both open`).to.equal(true);
  await until(() => heard.filter(({ reason }) => reason === 'find').length === 2, `${ON}: both told`, 1000);
});

it('the size served inline is the first paint\'s, and a drag goes on from it', async () => {
  const { aside, bar } = mount(ROW, { aside: 'width:200px;flex:0 0 333px' });
  near(aside.getBoundingClientRect().width, 333, 'served');
  await drag(bar, 20, 0);
  near(aside.getBoundingClientRect().width, 353, 'from there');
});

it('in a shadow root: nothing before adopt, then a key and a drag act once each', async () => {
  holder = document.body.appendChild(document.createElement('div'));
  const root = holder.attachShadow({ mode: 'open' });
  root.innerHTML = `<div style="${ROW}"><aside style="width:200px">x</aside>${line()}<main>y</main></div>`;
  const bar = root.querySelector('[data-vera-resizer]');
  const sizes = [];
  bar.addEventListener('resizerresize', ({ detail }) => sizes.push(detail.size));
  bar.focus();
  /**
   * The key before adopt is the row's own, so its default is too: unhandled, it scrolled the page (800 px of row in the
   * runner's 800 px viewport, with the body's margin, overflow by 16 px), and on a loaded Firefox the smooth scroll was
   * still moving at the drag below: the bar slid 8 px from where it was read and the press landed on <main> (scrollX 0.05
   * when read, 8 at the press).
   */
  const quiet = (event) => event.preventDefault();
  root.addEventListener('keydown', quiet);
  await sendKeys({ press: 'ArrowRight' });
  root.removeEventListener('keydown', quiet);
  expect(sizes, `${ON}: CONTROL, not adopted`).to.deep.equal([]);
  adopt(root);
  adopt(root);
  await sendKeys({ press: 'ArrowRight' });
  await until(() => sizes.length > 0, `${ON}: the key`, 1000);
  /** What the bar heard, in the message: a drag that tells nothing says whether the press reached the bar at all. */
  const heard = [];
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'lostpointercapture']) bar.addEventListener(type, ({ buttons }) => heard.push(`${type}:${buttons}`));
  /** And where the press went, with the page's scroll and the bar's box before the drag and at the press: whether the bar moved away or the press went elsewhere. */
  const at = () => `scroll ${scrollX},${scrollY} bar ${Math.round(bar.getBoundingClientRect().left)},${Math.round(bar.getBoundingClientRect().top)}`;
  const before = at();
  const page = [];
  const onPage = (event) => {
    const target = event.composedPath()[0];
    const part = target?.getAttribute?.('data-vera-part') ?? target?.getAttribute?.('part');
    page.push(`${event.type} on ${target?.localName ?? target?.nodeName}${part ? `[${part}]` : ''}${target === bar ? ' (the bar)' : ''} at ${event.clientX},${event.clientY}${event.type === 'pointerdown' ? `, ${at()}` : ''}`);
  };
  for (const type of ['pointerdown', 'pointerup']) addEventListener(type, onPage, true);
  try {
    await drag(bar, 60, 0);
  } finally {
    for (const type of ['pointerdown', 'pointerup']) removeEventListener(type, onPage, true);
  }
  expect(sizes.length, `${ON}: ${sizes}; the bar heard ${heard.join(' ') || 'nothing'}; the aside ${root.querySelector('aside').getBoundingClientRect().width}; before the drag ${before}; the page heard ${page.join('; ') || 'no press'}`).to.equal(2);
  near(sizes[1], 270, 'the drag');
});

it('its step sizes on a wrapper, or a list of steps around it: the wrapper gets no look of the list, and in the list an arrow moves it by 10 (CONTROL: by the sizes in the wrapper)', async () => {
  const { bar, aside } = mount(ROW);
  const around = document.createElement('div');
  around.setAttribute('data-vera-step-sizes', '16 64');
  const list = document.createElement('ol');
  list.setAttribute('data-vera-steps', '');
  holder.replaceWith(around);
  around.append(holder);
  try {
    expect(getComputedStyle(around).display, `${ON}: the list is laid out in a row`).to.equal('block');
    bar.focus();
    await sendKeys({ press: 'ArrowRight' });
    expect(Math.round(aside.getBoundingClientRect().width), `${ON}: CONTROL`).to.equal(216);
    around.replaceWith(list);
    list.append(holder);
    expect(getComputedStyle(list).display, `${ON}: CONTROL, the list has its look`).to.not.equal('block');
    bar.focus();
    await sendKeys({ press: 'ArrowRight' });
    expect(Math.round(aside.getBoundingClientRect().width), ON).to.equal(226);
  } finally {
    around.remove();
    list.remove();
  }
});

describe('no larger than its flex row has room for', () => {
  /** The pane, the bar and a neighbor of `rest`, in a container of `style`. */
  const row = (style, { pane = 'width:200px', rest = '<div style="flex:1;min-width:320px">Rest</div>', way = 'vertical', dir = 'ltr', first = true } = {}) => {
    holder = document.body.appendChild(document.createElement('div'));
    const own = `<aside id="rz" style="${pane}">needle</aside>`;
    holder.innerHTML = `<div dir="${dir}" style="${style}">${first ? own + line(way) + rest : rest + line(way, 'aria-controls="rz"') + own}</div>`;
    const heard = [];
    holder.addEventListener('resizerresize', ({ detail }) => heard.push(detail));
    return { around: holder.firstChild, aside: holder.querySelector('aside'), bar: holder.querySelector('[data-vera-resizer]'), heard };
  };
  const BAR = 7;
  for (const [name, style, more, dx, dy, side, want] of [
    ['a neighbor with a minimum', ROW, {}, 520, 0, 'width', 800 - BAR - 320],
    ['right to left', ROW, { dir: 'rtl' }, -520, 0, 'width', 800 - BAR - 320],
    ['a pane after the bar', ROW, { first: false }, -520, 0, 'width', 800 - BAR - 320],
    ['a gap, padding and a border', `${ROW};box-sizing:border-box;gap:10px;padding:0 20px;border:1px solid`, {}, 520, 0, 'width', 800 - BAR - 320 - 20 - 42],
    ['centered', `${ROW};justify-content:center`, {}, 520, 0, 'width', 800 - BAR - 320],
    ['a margin of its own', ROW, { pane: 'width:200px;margin:0 12px' }, 520, 0, 'width', 800 - BAR - 320 - 24],
    ['a neighbor with a basis, which can go down to its minimum', ROW, { rest: '<div style="flex:0 1 400px;min-width:100px">Rest</div>' }, 560, 0, 'width', 800 - BAR - 100],
    ['a neighbor as wide as its word', ROW, { rest: '<div style="flex:1"><div style="width:250px">Rest</div></div>' }, 520, 0, 'width', 800 - BAR - 250],
    ['a neighbor in a display: contents', ROW, { rest: '<div style="display:contents"><div style="flex:1;min-width:320px">Rest</div></div>' }, 520, 0, 'width', 800 - BAR - 320],
    ['one laid over it, which takes no room', `${ROW};position:relative`, { rest: '<div style="flex:1;min-width:320px">Rest</div><div style="position:absolute;left:0;width:3000px;height:1px"></div>' }, 520, 0, 'width', 800 - BAR - 320],
    ['a transition on everything', ROW, { pane: 'width:200px;transition:all .05s' }, 520, 0, 'width', 800 - BAR - 320],
    ['a column with a height', 'display:flex;flex-direction:column;width:300px;height:400px', { pane: 'height:100px', rest: '<div style="flex:1;min-height:150px">Rest</div>', way: 'horizontal' }, 0, 380, 'height', 400 - BAR - 150],
  ])
    it(`${name}: a drag past the room stops at it, the row does not run over, and the bar and the event say so`, async () => {
      const { around, aside, bar, heard } = row(style, more);
      await drag(bar, dx, dy);
      await until(() => aside.getAnimations().length === 0, `${ON}: at rest`, 2000);
      const read = aside.getBoundingClientRect()[side];
      expect(Math.abs(read - want) <= 1, `${ON}: ${name}, ${want} wanted, read ${read}`).to.equal(true);
      expect([around.scrollWidth <= around.clientWidth || /absolute/.test(around.innerHTML), Number(bar.getAttribute('aria-valuemax')) === Math.round(read)], `${ON}: ${name}: fits, and is said (${bar.getAttribute('aria-valuemax')})`).to.deep.equal([true, true]);
      if (!/transition/.test(name)) expect(heard.map(({ size }) => size), `${ON}: the event`).to.deep.equal([Math.round(read)]);
    });

  for (const [name, style] of [
    ['scrolls along', `${ROW};overflow-x:auto`],
    ['wraps', `${ROW};flex-wrap:wrap`],
    ['grows with its content', 'display:inline-flex;height:200px'],
  ])
    it(`no limit where the row ${name}`, async () => {
      const { aside, bar } = row(style, { rest: '<div style="flex:none;width:500px">Rest</div>' });
      bar.focus();
      expect(bar.hasAttribute('aria-valuemax'), `${ON}: ${name}`).to.equal(false);
      await drag(bar, 300, 0);
      near(aside.getBoundingClientRect().width, 500, name);
      bar.focus();
      await sendKeys({ press: 'End' });
      near(aside.getBoundingClientRect().width, 500, `${name}: End has no end to go to`);
    });

  it('End goes to the limit, which is said once it was met, and an arrow at it does nothing', async () => {
    const { aside, bar, heard } = row(ROW);
    bar.focus();
    expect(bar.hasAttribute('aria-valuemax'), `${ON}: nobody knows it yet`).to.equal(false);
    await sendKeys({ press: 'End' });
    near(aside.getBoundingClientRect().width, 800 - BAR - 320, 'End');
    expect(bar.getAttribute('aria-valuemax'), ON).to.equal(String(800 - BAR - 320));
    await sendKeys({ press: 'ArrowRight' });
    expect(heard.length, `${ON}: told once`).to.equal(1);
  });

  it('End goes to a maximum in percent', async () => {
    const { aside, bar } = row(ROW, { pane: 'width:200px;max-width:40%' });
    bar.focus();
    await sendKeys({ press: 'End' });
    near(aside.getBoundingClientRect().width, 320, '40% of 800');
  });

  it('one that is too large already does not jump: a small move back is a small move, and then the room is the limit', async () => {
    const { aside, bar } = row(ROW, { pane: 'flex:0 0 600px' });
    near(aside.getBoundingClientRect().width, 600, 'CONTROL: it runs over');
    await drag(bar, 30, 0);
    near(aside.getBoundingClientRect().width, 600, 'no larger');
    await drag(bar, -20, 0);
    near(aside.getBoundingClientRect().width, 580, 'by the hand');
  });

  it('a press, the focus and a drag short of the limit leave the neighbor where it is scrolled, a list and a frame (CONTROL: at its least the list hides its rows)', async () => {
    const { aside, bar } = row(ROW, { rest: '<div style="flex:1;min-width:200px;height:200px;overflow:auto;container-type:inline-size"><style>@container (width < 300px){.row{display:none}}</style></div>' });
    const list = bar.nextElementSibling;
    list.insertAdjacentHTML('beforeend', '<div class="row" style="height:50px">Row</div>'.repeat(40));
    list.scrollTop = 400;
    await frame();
    await frame();
    const heard = [];
    list.addEventListener('scroll', () => heard.push(list.scrollTop));
    bar.focus();
    await drag(bar, 100, 0);
    await frame();
    await frame();
    expect([list.scrollTop, aside.offsetWidth, heard.filter((at) => at !== 400)], `${ON}: the list`).to.deep.equal([400, 300, []]);
    await drag(bar, 420, 0);
    await frame();
    expect([list.scrollTop, aside.offsetWidth], `${ON}: CONTROL`).to.deep.equal([0, 800 - BAR - 200]);
    holder.remove();

    const framed = row(ROW, { rest: '<iframe title="Canvas" style="flex:1;min-width:200px;height:200px;border:0"></iframe>' });
    const canvas = framed.bar.nextElementSibling;
    const loaded = new Promise((resolve) => canvas.addEventListener('load', resolve, { once: true }));
    canvas.srcdoc = `<!doctype html><style>body{margin:0}div{height:50px}@media (width < 300px){div{display:none}}</style>${'<div>Row</div>'.repeat(40)}`;
    await loaded;
    const inside = canvas.contentWindow;
    await until(() => inside.document.querySelectorAll('div').length === 40, `${ON}: the frame's own page`, 3000);
    inside.scrollTo(0, 400);
    await frame();
    framed.bar.focus();
    await grab(framed.bar, 0, 0);
    await sendMouse({ type: 'up' });
    await frame();
    await frame();
    expect(Math.round(inside.scrollY), `${ON}: the frame`).to.equal(400);
  });

  it('a key held down stops at the room, and the next press has the room there is then', async () => {
    const { around, aside, bar } = row(ROW);
    bar.focus();
    const key = (repeat) => bar.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true, repeat }));
    key(false);
    near(aside.getBoundingClientRect().width, 250, 'CONTROL: a step');
    for (let i = 0; i < 8; i++) key(true);
    near(aside.getBoundingClientRect().width, 800 - BAR - 320, 'stops at the room');
    around.style.width = '900px';
    for (let i = 0; i < 4; i++) key(i > 0);
    near(aside.getBoundingClientRect().width, 800 - BAR - 320 + 100, 'and has the room there is now');
  });

  it('back within the limit and out again in one drag, it finds the room there is by then, more or less (CONTROL: past it nothing moves)', async () => {
    const { around, aside, bar } = row(ROW);
    const [x, y] = center(bar);
    const to = async (by) => {
      await sendMouse({ type: 'move', position: inWindow([x + by, y]) });
      await frame();
      return Math.round(aside.getBoundingClientRect().width);
    };
    const limit = 800 - BAR - 320;
    await grab(bar, 400, 0);
    await frame();
    expect([Math.round(aside.getBoundingClientRect().width), await to(500)], `${ON}: CONTROL`).to.deep.equal([limit, limit]);
    for (const width of [760, 850]) {
      expect(await to(50), `${ON}: back`).to.equal(250);
      around.style.width = `${width}px`;
      expect(await to(550), `${ON}: ${width}`).to.equal(limit + width - 800);
    }
    await sendMouse({ type: 'up' });
  });

  it('opened by a drag from collapsed, it stops at the room it has with its own margin and padding', async () => {
    holder = document.body.appendChild(document.createElement('div'));
    holder.innerHTML = `<div style="${ROW}"><aside data-vera-collapsed hidden style="box-sizing:border-box;width:200px;min-width:100px;margin:0 12px;padding:0 10px">needle</aside>${line('vertical', 'data-vera-collapsible')}<div style="flex:1;min-width:320px">Rest</div></div>`;
    const aside = holder.querySelector('aside');
    expect(aside.offsetWidth, `${ON}: CONTROL: closed`).to.equal(0);
    await drag(holder.querySelector('[data-vera-resizer]'), 700, 0);
    near(aside.getBoundingClientRect().width, 800 - BAR - 320 - 24, 'opened, and at the room');
  });
  it('one step far past the limit is never drawn too wide, runs no transition, and leaves the rest of the style as written', async () => {
    const { aside, bar } = row(ROW, { pane: 'flex:0 0 var(--w);--w:200px;margin:0 4px;overflow:auto;height:100px;transition:all var(--t);--t:1s' });
    const widths = [];
    const watch = new ResizeObserver(([{ contentRect }]) => widths.push(Math.round(contentRect.width)));
    watch.observe(aside);
    await frame();
    await frame();
    expect(widths, `${ON}: CONTROL: the observer hears`).to.deep.equal([200]);
    /** The mouse's own number: Firefox gives it 1 in a file run alone and 10 or 11 among others, and a drag hears only the pointer that pressed. */
    let pointerId;
    bar.addEventListener('pointerdown', (event) => (pointerId = event.pointerId), { once: true });
    await grab(bar, 0, 0);
    const box = bar.getBoundingClientRect();
    bar.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, composed: true, pointerId, buttons: 1, clientX: box.left + 600, clientY: box.top + 5 }));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const now = [aside.offsetWidth, aside.getAnimations().length];
    await frame();
    await frame();
    await sendMouse({ type: 'up' });
    const limit = 800 - BAR - 320 - 8;
    expect(now, `${ON}: before the paint`).to.deep.equal([limit, 0]);
    expect(widths.filter((width) => width > limit), `${ON}: heard ${widths}`).to.deep.equal([]);
    expect([aside.style.transition, aside.style.getPropertyValue('--w')], `${ON}: as written`).to.deep.equal(['all var(--t)', '200px']);
    watch.disconnect();
    /** Halfway, and put back by Escape. */
    const before = aside.style.cssText;
    await grab(bar, -60, 0);
    await frame();
    expect(aside.style.cssText, `${ON}: CONTROL: it was written`).to.not.equal(before);
    await sendKeys({ press: 'Escape' });
    expect(aside.style.cssText, `${ON}: canceled`).to.equal(before);
  });
});
