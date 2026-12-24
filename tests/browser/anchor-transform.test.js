/**
 * **A popup whose trigger sits inside a transformed ancestor lands on its trigger**, as it does with no transform: the
 * real `<vera-menu>` and `<vera-select>`, opened by a real click, under `transform: translate()`, `transform: scale()` and
 * the `translate` property, on an ancestor and on the trigger itself, each against an untransformed control in the same row. The popup is in the top layer, where
 * an ancestor's transform does not reach it, while the trigger's painted box is moved by it. Firefox 159 on Windows
 * placed an anchored popup where the trigger would be without the transform, and sized select's list to the
 * untransformed trigger. The measured path of `@verajs/hooks/anchor`, the menu at the pointer (`opener="context"`) and
 * `<vera-tabs>`' indicator, whose anchor shares its transformed ancestor, are held to the same cases.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { anchor } from '@verajs/hooks/anchor';
import '@vera-components/menu';
import '@vera-components/select';
import '@vera-components/tabs';
import { until } from './until.js';
import { ENGINE, ON } from './engine.js';

wire([renderer, styles]);

const CASES = {
  'transform: translate()': 'transform:translate(80px,60px)',
  'transform: scale()': 'transform:scale(1.5)',
  'the translate property': 'translate:80px 60px',
  /** A filter and a backdrop filter make the containing block too: a fixed layer under one is placed in its box, not the viewport's. */
  'filter, with the translate property': 'filter:blur(0px);translate:80px 60px',
  'backdrop-filter, with the translate property': 'backdrop-filter:blur(1px);translate:80px 60px',
};
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
/** Every transition and animation of the page has ended, shadow trees' too, and what follows them has been placed. */
/**
 * Every finite animation on the page, open shadow roots included: `document.getAnimations()` lists only the document's
 * own tree, so a popup in a shadow root (select's list) was never waited for, and a read landed inside its slide on a
 * loaded runner (2 animations on it, translate -1.08px, Linux Firefox and WebKit in CI).
 */
const animations = () =>
  [document, ...deep(document.body).flatMap((node) => (node.shadowRoot ? [node.shadowRoot] : []))]
    .flatMap((root) => root.getAnimations())
    .filter((animation) => animation.playState !== 'finished' && animation.effect?.getComputedTiming().endTime !== Infinity);
const settled = async () => {
  await frame();
  /** A transition can start a frame late: wait until a frame finds none left, not once. */
  for (let left = 30; left > 0; left--) {
    const running = animations();
    if (running.length === 0) break;
    await Promise.all(running.map(({ finished }) => finished.catch(() => {})));
    await frame();
  }
  await frame();
  await frame();
};
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};
/** Every element under `node`, open shadow roots included. */
const deep = (node, out = []) => {
  for (const child of node.children) {
    out.push(child);
    if (child.shadowRoot) deep(child.shadowRoot, out);
    deep(child, out);
  }
  return out;
};

const inTopLayer = () => deep(document.body).filter((node) => node.matches(':popover-open'));
/** What was open is closed: select hides its list a while after the key. */
const gone = async () => {
  await until(() => inTopLayer().length === 0, `${ON}: the popup closed`, 2000);
  await settled();
};

let made = [];
afterEach(async () => {
  await sendKeys({ press: 'Escape' });
  for (const node of made) node.remove();
  made = [];
});
/** The padding keeps the trigger off the transform's origin, so scale() moves it across and down, not down alone. */
const boxOf = (css) => {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = `position:absolute;left:150px;top:100px;width:300px;padding:40px 0 0 40px;transform-origin:0 0;${css}`;
  made.push(box);
  return box;
};
/** The popup's start and top edges against its trigger's start and bottom edges, as painted. */
const offset = (trigger, popup) => {
  const a = trigger.getBoundingClientRect();
  const b = popup.getBoundingClientRect();
  /** What decides a miss, read with the offset: the anchor used, the popup's box, and what is still moving it or its trigger. */
  const style = getComputedStyle(popup);
  const said = `anchored by ${style.positionAnchor || '(none)'} at ${rectOf(popup)}, translate ${style.translate} transform ${style.transform}, ${popup.getAnimations().length} animation(s) on it and ${trigger.getAnimations().length} on the trigger`;
  return { x: b.left - a.left, y: b.top - a.bottom, width: b.width, trigger: a, popup, said, again: () => offset(trigger, popup) };
};
/** A box as left,top widthxheight, whole pixels. */
const rectOf = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return `${Math.round(left)},${Math.round(top)} ${Math.round(width)}x${Math.round(height)}`;
};
/**
 * For a miss's message, for the arm read and the one it is held against: what each offset read (the anchor, the popup's
 * box, what was still animating), where the stand-in (`data-vera-part="point"`) is, and where the trigger was painted.
 */
const told = (shown, box, against) => {
  const point = deep(box).find((node) => node.getAttribute('data-vera-part') === 'point');
  const { left, top, width, height } = shown.trigger;
  return `; read: ${shown.said}; held against: ${against?.said ?? '(none)'}; the stand-in ${point === undefined ? 'absent' : `${point.matches(':popover-open') ? 'open' : 'closed'} at ${rectOf(point)}`}; the trigger painted at ${Math.round(left)},${Math.round(top)} ${Math.round(width)}x${Math.round(height)}`;
};

const OPEN = {
  'vera-menu': async (box) => {
    box.innerHTML = '<vera-menu><button slot="trigger">Actions</button><div slot="menu"><button value="a">Alpha</button><button value="b">Beta</button></div></vera-menu>';
    await frame();
    const trigger = box.querySelector('[slot="trigger"]');
    const popup = box.querySelector('[slot="menu"]');
    await sendMouse({ type: 'click', position: center(trigger) });
    await until(() => popup.matches(':popover-open'), `${ON}: the menu opened`, 2000);
    await frame();
    return offset(trigger, popup);
  },
  'vera-select': async (box) => {
    const select = box.appendChild(document.createElement('vera-select'));
    select.options = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }];
    await frame();
    await sendMouse({ type: 'click', position: center(select) });
    /** By its part: the stand-in is an open popover as well, inside the trigger, and would be found first. */
    const shown = () => deep(box).find((node) => node.getAttribute('part') === 'menu' && node.matches(':popover-open') && node.getBoundingClientRect().height > 0);
    await until(() => shown() !== undefined, `${ON}: the list opened`, 2000);
    /**
     * At rest: the list slides in from 6px above (`@starting-style`), so a read one frame after the open can land inside
     * the slide when frames run late, on either arm, untransformed too (read 4 against -1.53, -1.30 and 0.03 on a loaded
     * Firefox).
     */
    await settled();
    return offset(select, shown());
  },
};

/** CONTROL: the transform moved the trigger's painted box across and down, so a popup that ignores it misses on both. */
const reallyMoved = (plain, moved) => {
  expect(Math.abs(moved.left - plain.left), `${ON}: CONTROL, the transform moved the trigger across`).to.be.greaterThan(10);
  expect(Math.abs(moved.top - plain.top), `${ON}: CONTROL, and down`).to.be.greaterThan(10);
};

/** Opens once with no transform (the control) and once under `css`, each in its own box, and compares the two offsets. */
const compare = async (open, css) => {
  const plain = await open(boxOf(''));
  await sendKeys({ press: 'Escape' });
  made.pop().remove();
  const box = boxOf(css);
  const moved = await open(box);
  expect(Math.abs(plain.x), `${ON}: CONTROL, untransformed the popup starts at its trigger (${plain.x})`).to.be.lessThan(2);
  expect(Math.abs(plain.y), `${ON}: CONTROL, untransformed it is just below it (${plain.y})`).to.be.lessThan(12);
  reallyMoved(plain.trigger, moved.trigger);
  expect(Math.abs(moved.x - plain.x), `${ON}: across, ${moved.x} against ${plain.x} untransformed${told(moved, box, plain)}`).to.be.lessThan(3);
  expect(Math.abs(moved.y - plain.y), `${ON}: down, ${moved.y} against ${plain.y} untransformed${told(moved, box, plain)}`).to.be.lessThan(3);
};

for (const [tag, open] of Object.entries(OPEN))
  for (const [name, css] of Object.entries(CASES)) it(`${tag} under ${name}: the popup is on its trigger`, () => compare(open, css));

it('vera-select under transform: scale(): the list is at least as wide as its trigger is painted (CONTROL: so it is untransformed)', async () => {
  const open = OPEN['vera-select'];
  const plain = await open(boxOf(''));
  await sendKeys({ press: 'Escape' });
  made.pop().remove();
  expect(plain.width, `${ON}: CONTROL, untransformed`).to.be.at.least(plain.trigger.width - 2);
  const moved = await open(boxOf(CASES['transform: scale()']));
  expect(moved.trigger.width, `${ON}: CONTROL, the trigger is painted wider`).to.be.greaterThan(plain.trigger.width * 1.4);
  expect(moved.width, `${ON}: the list against the painted trigger`).to.be.at.least(moved.trigger.width - 2);
});

/**
 * A canvas that zooms while the popup is open: at rest its ancestor is scale(1), where every engine places the popup
 * rightly, and the zoom is a transition, so no scroll or resize event reports it.
 */
for (const [tag, open] of Object.entries(OPEN))
  it(`${tag} open while its ancestor zooms from scale(1) to scale(1.5): the popup follows its trigger (CONTROL: it was on it at scale(1))`, async () => {
    const box = boxOf('transform:scale(1);transition:transform 120ms linear');
    const opened = await open(box);
    /** Select's list slides in for a moment after it opens: read once it has settled. */
    await settled();
    const before = opened.again();
    expect(Math.abs(before.x), `${ON}: CONTROL, on its trigger at scale(1), across (${before.x})`).to.be.lessThan(2);
    expect(Math.abs(before.y), `${ON}: CONTROL, and down (${before.y})`).to.be.lessThan(12);
    const ended = new Promise((resolve) => box.addEventListener('transitionend', resolve, { once: true }));
    box.style.transform = 'scale(1.5)';
    await ended;
    await frame();
    await frame();
    const after = before.again();
    reallyMoved(before.trigger, after.trigger);
    expect(Math.abs(after.x - before.x), `${ON}: across, ${after.x} against ${before.x} at scale(1)${told(after, box, before)}`).to.be.lessThan(3);
    expect(Math.abs(after.y - before.y), `${ON}: down, ${after.y} against ${before.y} at scale(1)${told(after, box, before)}`).to.be.lessThan(3);
  });

/** Select's list hides 180 ms after it closes, its fade still playing: it must not jump off its trigger meanwhile. */
it('vera-select under transform: translate(): while it closes, its list stays where it was (CONTROL: the list was seen still open)', async () => {
  const box = boxOf(CASES['transform: translate()']);
  const before = await OPEN['vera-select'](box);
  /**
   * The frame chain starts BEFORE the key is sent and counts from the Escape's own keydown: `sendKeys` returns after a
   * round trip to the runner, which on a loaded CI machine outlasted the list's 180 ms (Firefox read 0 frames,
   * 2026-12-06), so sampling only after it returned measured nothing.
   */
  const seen = [];
  let pressed = null;
  let sampling = true;
  const note = (event) => { if (event.key === 'Escape' && pressed === null) pressed = event.timeStamp; };
  document.addEventListener('keydown', note, true);
  const sample = () => {
    if (pressed !== null) {
      const now = before.again();
      if (now.width > 0) seen.push(now.x);
      if (performance.now() - pressed >= 150) sampling = false;
    }
    if (sampling) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
  try {
    await sendKeys({ press: 'Escape' });
    await until(() => !sampling, 'the 150 ms after the Escape to be sampled', 5000);
  } finally {
    sampling = false;
    document.removeEventListener('keydown', note, true);
  }
  expect(seen.length, `${ON}: CONTROL, the list was read while closing`).to.be.greaterThan(2);
  for (const x of seen) expect(Math.abs(x - before.x), `${ON}: ${x} against ${before.x} when open`).to.be.lessThan(3);
});

/** Closing hides the list 180 ms later, so a reopen inside that finds it still in the top layer. */
for (const wait of [0, 90])
  it(`vera-select under transform: translate(), closed and reopened ${wait} ms later: the list is on its trigger, and so is the next open's (CONTROL: the first was)`, async () => {
    const box = boxOf(CASES['transform: translate()']);
    const first = await OPEN['vera-select'](box);
    await settled();
    const before = first.again();
    expect(Math.abs(before.x), `${ON}: CONTROL, the first open is on it (${before.x})`).to.be.lessThan(3);
    const select = box.querySelector('vera-select');
    const trigger = deep(box).find((node) => node.getAttribute('part') === 'trigger');
    for (let i = 0; i < 2; i++) {
      trigger.click();
      await new Promise((resolve) => setTimeout(resolve, i === 0 ? wait : 400));
      trigger.click();
      await new Promise((resolve) => setTimeout(resolve, 400));
      const list = deep(box).find((node) => node.getAttribute('part') === 'menu');
      const now = offset(select, list);
      expect(list.matches(':popover-open'), `${ON}: CONTROL, open again`).to.equal(true);
      expect(Math.abs(now.x - before.x), `${ON}: reopen ${i + 1}, across, ${now.x} against ${before.x}${told(now, box, before)}`).to.be.lessThan(3);
      expect(Math.abs(now.y - before.y), `${ON}: reopen ${i + 1}, down, ${now.y} against ${before.y}${told(now, box, before)}`).to.be.lessThan(3);
    }
  });

/** A slotted trigger takes the part's place and leaves again, so the next open finds new nodes. */
it('vera-select under transform: translate(), its trigger given way to a slotted one and back between two opens: the list is on it again (CONTROL: it was not drawn meanwhile, and the first open was on it)', async () => {
  const box = boxOf(CASES['transform: translate()']);
  const part = (name) => deep(box).find((node) => node.getAttribute('part') === name);
  const first = await OPEN['vera-select'](box);
  await frame();
  await Promise.allSettled(part('menu').getAnimations().map(({ finished }) => finished));
  const before = first.again();
  expect(Math.abs(before.x), `${ON}: CONTROL, the first open is on it (${before.x})`).to.be.lessThan(3);
  await sendKeys({ press: 'Escape' });
  await new Promise((resolve) => setTimeout(resolve, 400));
  const select = box.querySelector('vera-select');
  const old = part('trigger');
  const slotted = select.appendChild(document.createElement('button'));
  slotted.slot = 'trigger';
  slotted.textContent = 'Pick';
  await until(() => old.getClientRects().length === 0, `${ON}: CONTROL, the slotted trigger took its place`, 2000);
  slotted.remove();
  await until(() => part('trigger')?.getClientRects().length > 0, `${ON}: CONTROL, the part is back`, 2000);
  await frame();
  part('trigger').click();
  await until(() => part('menu')?.matches(':popover-open'), `${ON}: the list opened again`, 2000);
  await frame();
  await Promise.allSettled(part('menu').getAnimations().map(({ finished }) => finished));
  const now = offset(select, part('menu'));
  expect(Math.abs(now.x - before.x), `${ON}: across, ${now.x} against ${before.x}${told(now, box, before)}`).to.be.lessThan(3);
  expect(Math.abs(now.y - before.y), `${ON}: down, ${now.y} against ${before.y}${told(now, box, before)}`).to.be.lessThan(3);
});

/** The node of ours sits in the trigger: it must change neither the trigger's box nor its text. */
it('vera-select under transform: translate(): the trigger is the same size with the same text before, during and after an open (CONTROL: the node was there)', async () => {
  const box = boxOf(CASES['transform: translate()']);
  const shape = () => {
    const trigger = deep(box).find((node) => node.getAttribute('part') === 'trigger');
    const { width, height } = trigger.getBoundingClientRect();
    return [Math.round(width * 10), Math.round(height * 10), trigger.textContent.trim()];
  };
  const select = box.appendChild(document.createElement('vera-select'));
  select.options = [{ label: 'Alpha', value: 'a' }];
  await frame();
  const before = shape();
  await sendMouse({ type: 'click', position: center(select) });
  await until(() => deep(box).some((node) => node.getAttribute('data-vera-part') === 'point'), `${ON}: CONTROL, the node was made`, 2000);
  await settled();
  expect(shape(), `${ON}: open`).to.deep.equal(before);
  await sendKeys({ press: 'Escape' });
  await gone();
  expect(shape(), `${ON}: closed`).to.deep.equal(before);
});

/** A slotted trigger skips the anchored list and uses the in-flow one; this holds what a transform does to that path. */
it('vera-select with a slotted trigger under each transform: the list is on its trigger (CONTROL: so it is untransformed)', async () => {
  const open = async (box) => {
    box.innerHTML = '<vera-select><button slot="trigger" style="inline-size:200px">Pick</button></vera-select>';
    const select = box.firstElementChild;
    select.options = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }];
    await frame();
    const trigger = box.querySelector('[slot="trigger"]');
    await sendMouse({ type: 'click', position: center(trigger) });
    const list = () => deep(box).find((node) => node.getAttribute('part') === 'menu');
    await until(() => (list()?.getBoundingClientRect().height ?? 0) > 20, `${ON}: the list opened`, 2000);
    await settled();
    return offset(trigger, list());
  };
  for (const css of Object.values(CASES)) {
    await compare(open, css);
    await sendKeys({ press: 'Escape' });
    made.pop().remove();
  }
});

/**
 * The transform on the trigger itself, the everyday form (a button that grows on hover or press): a page rule in the
 * box, so the trigger carries it before it is clicked. The origin is off the trigger, so scale() moves it both ways.
 */
const TRIGGER = { 'vera-menu': '[slot="trigger"]', 'vera-select': 'vera-select' };
for (const [tag, open] of Object.entries(OPEN))
  for (const [name, css] of Object.entries(CASES))
    it(`${tag}, its own trigger under ${name}: the popup is on its trigger`, async () => {
      const plain = await open(boxOf(''));
      await sendKeys({ press: 'Escape' });
      made.pop().remove();
      const rule = document.head.appendChild(document.createElement('style'));
      rule.textContent = `.own-transform ${TRIGGER[tag]}{transform-origin:-40px -40px;${css}}`;
      const box = boxOf('');
      made.push(rule);
      box.className = 'own-transform';
      const moved = await open(box);
      expect(Math.abs(plain.x) + Math.abs(plain.y), `${ON}: CONTROL, untransformed it is at its trigger (${plain.x}, ${plain.y})`).to.be.lessThan(14);
      reallyMoved(plain.trigger, moved.trigger);
      expect(Math.abs(moved.x - plain.x), `${ON}: across, ${moved.x} against ${plain.x} untransformed${told(moved, box, plain)}`).to.be.lessThan(3);
      expect(Math.abs(moved.y - plain.y), `${ON}: down, ${moved.y} against ${plain.y} untransformed${told(moved, box, plain)}`).to.be.lessThan(3);
    });

/**
 * A button that shrinks while pressed, and grows back after the click that opened its popup: the trigger's box at the
 * click is not the one it rests at, and no scroll or resize event reports the difference.
 */
for (const [tag, open] of Object.entries(OPEN))
  it(`${tag}, its trigger shrinking while pressed: once it rests, the popup is on it (CONTROL: the press was seen shrinking it)`, async () => {
    const shown = await open(boxOf(''));
    /** Read once select's list has slid in. */
    await settled();
    const plain = shown.again();
    await sendKeys({ press: 'Escape' });
    made.pop().remove();
    const rule = document.head.appendChild(document.createElement('style'));
    rule.textContent = `.press ${TRIGGER[tag]}{transform-origin:-40px -40px;transition:transform 120ms linear}.press ${TRIGGER[tag]}:active{transform:scale(.7)}`;
    made.push(rule);
    const box = boxOf('');
    box.className = 'press';
    let shrank = 0;
    box.addEventListener('transitionrun', () => shrank++);
    const opened = await open(box);
    await settled();
    expect(shrank, `${ON}: CONTROL, the press started the transition`).to.be.greaterThan(0);
    const rest = opened.again();
    expect(getComputedStyle(box.querySelector(TRIGGER[tag])).transform, `${ON}: CONTROL, the trigger is at rest`).to.equal('none');
    expect(Math.abs(rest.x - plain.x), `${ON}: across, ${rest.x} against ${plain.x} with no press style${told(rest, box, plain)}`).to.be.lessThan(3);
    expect(Math.abs(rest.y - plain.y), `${ON}: down, ${rest.y} against ${plain.y}${told(rest, box, plain)}`).to.be.lessThan(3);
  });

/** Inside a scroller inside the transform: the popup follows its trigger through a scroll. */
for (const [tag, open] of Object.entries(OPEN))
  it(`${tag} under transform: translate(), its scroller scrolled while open: the popup follows its trigger (CONTROL: the trigger moved)`, async () => {
    const box = boxOf(`${CASES['transform: translate()']};height:200px;overflow:auto`);
    const inner = box.appendChild(document.createElement('div'));
    box.append(Object.assign(document.createElement('div'), { style: 'height:600px' }));
    const opened = await open(inner);
    await settled();
    const before = opened.again();
    box.scrollTop = 25;
    await settled();
    const after = before.again();
    expect(before.trigger.top - after.trigger.top, `${ON}: CONTROL, the scroll moved the trigger`).to.be.closeTo(25, 1);
    expect(Math.abs(after.x - before.x), `${ON}: across, ${after.x} against ${before.x} before the scroll${told(after, box, before)}`).to.be.lessThan(3);
    expect(Math.abs(after.y - before.y), `${ON}: down, ${after.y} against ${before.y} before the scroll${told(after, box, before)}`).to.be.lessThan(3);
  });

/** Whatever closes a menu under a transform, and whatever stops it opening, leaves nothing in the top layer. */
const CLOSES = {
  Escape: () => sendKeys({ press: 'Escape' }),
  'a click outside': () => sendMouse({ type: 'click', position: [5, 5] }),
  'an item': (box) => sendMouse({ type: 'click', position: center(box.querySelector('[value="b"]')) }),
  'a click on the trigger': (box) => sendMouse({ type: 'click', position: center(box.querySelector('[slot="trigger"]')) }),
  'the removal of the menu alone': (box) => box.querySelector('[slot="menu"]').remove(),
  'the removal of the host': (box) => box.querySelector('vera-menu').remove(),
};
for (const [name, close] of Object.entries(CLOSES))
  it(`vera-menu under transform: translate(), closed by ${name}: nothing is left in the top layer (CONTROL: it was open)`, async () => {
    const box = boxOf(CASES['transform: translate()']);
    await OPEN['vera-menu'](box);
    expect(inTopLayer().length, `${ON}: CONTROL, the menu is in the top layer`).to.be.greaterThan(0);
    await close(box);
    await until(() => inTopLayer().length === 0, `${ON}: nothing left open after ${name}`, 2000);
  });
it('vera-menu under transform: translate(), its trigger\'s click prevented by the page: nothing is in the top layer (CONTROL: the same click, let through, opens it)', async () => {
  const box = boxOf(CASES['transform: translate()']);
  const refuse = (event) => event.preventDefault();
  box.innerHTML = '<vera-menu><button slot="trigger">Actions</button><div slot="menu"><button value="a">Alpha</button></div></vera-menu>';
  await frame();
  box.addEventListener('click', refuse);
  const trigger = box.querySelector('[slot="trigger"]');
  await sendMouse({ type: 'click', position: center(trigger) });
  await frame();
  await frame();
  expect(inTopLayer().length, `${ON}: nothing in the top layer`).to.equal(0);
  box.removeEventListener('click', refuse);
  await sendMouse({ type: 'click', position: center(trigger) });
  await until(() => box.querySelector('[slot="menu"]').matches(':popover-open'), `${ON}: CONTROL, let through it opens`, 2000);
});

/** An open the menu does not see (the page's own `showPopover()`) is anchored to the trigger, whatever the last open left. */
for (const name of ['an open and a close', 'a click the page prevented'])
  it(`vera-menu: after ${name} under a transform, the transform gone, the page's own showPopover() lands on the trigger (CONTROL: so does a click before)`, async () => {
    const plain = await OPEN['vera-menu'](boxOf(''));
    expect(Math.abs(plain.x) + Math.abs(plain.y), `${ON}: CONTROL, a click lands on it`).to.be.lessThan(14);
    await sendKeys({ press: 'Escape' });
    made.pop().remove();
    const box = boxOf(CASES['transform: translate()']);
    if (name === 'an open and a close') {
      await OPEN['vera-menu'](box);
      await sendKeys({ press: 'Escape' });
    } else {
      box.innerHTML = '<vera-menu><button slot="trigger">Actions</button><div slot="menu"><button value="a">Alpha</button></div></vera-menu>';
      await frame();
      const refuse = (event) => event.preventDefault();
      box.addEventListener('click', refuse);
      await sendMouse({ type: 'click', position: center(box.querySelector('[slot="trigger"]')) });
      box.removeEventListener('click', refuse);
    }
    await gone();
    box.style.transform = 'none';
    const popup = box.querySelector('[slot="menu"]');
    popup.showPopover();
    await settled();
    const own = offset(box.querySelector('[slot="trigger"]'), popup);
    expect(Math.abs(own.x - plain.x), `${ON}: across, ${own.x} against ${plain.x}`).to.be.lessThan(3);
    expect(Math.abs(own.y - plain.y), `${ON}: down, ${own.y} against ${plain.y}`).to.be.lessThan(3);
  });

/** The node of ours lives in the author's host, where a framework's re-render may drop it between two opens. */
it('vera-menu under transform: translate(): the page drops every node it did not write between two opens, and the second lands on its trigger', async () => {
  const box = boxOf(CASES['transform: translate()']);
  const first = await OPEN['vera-menu'](box);
  await sendKeys({ press: 'Escape' });
  await gone();
  for (const node of [...box.querySelector('vera-menu').children]) if (!node.hasAttribute('slot')) node.remove();
  const trigger = box.querySelector('[slot="trigger"]');
  trigger.focus();
  await sendKeys({ press: 'ArrowDown' });
  const popup = box.querySelector('[slot="menu"]');
  await until(() => popup.matches(':popover-open'), `${ON}: the arrow key opened it`, 2000);
  await settled();
  const second = offset(trigger, popup);
  expect(Math.abs(second.x), `${ON}: across (${second.x}; the first open ${first.x})`).to.be.lessThan(3);
  expect(Math.abs(second.y), `${ON}: down (${second.y}; the first open ${first.y})`).to.be.lessThan(12);
});

/** A menu's exit fade: it does not jump off its trigger while it is still painted. */
it('vera-menu under transform: translate(): while it fades out, it stays where it was (CONTROL: it was seen still painted)', async function () {
  /** Without `overlay` a closing popover leaves the top layer at once: nothing is painted to jump. */
  if (!CSS.supports('overlay', 'auto')) return this.skip();
  const rule = document.head.appendChild(document.createElement('style'));
  rule.textContent = '[slot="menu"]{transition:opacity 200ms linear,display 200ms allow-discrete,overlay 200ms allow-discrete}[slot="menu"]:not(:popover-open){opacity:0}';
  made.push(rule);
  const before = await OPEN['vera-menu'](boxOf(CASES['transform: translate()']));
  await sendKeys({ press: 'Escape' });
  const seen = [];
  const start = performance.now();
  while (performance.now() - start < 150) {
    const now = before.again();
    if (now.width > 0) seen.push(now.x);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  expect(seen.length, `${ON}: CONTROL, it was read while fading`).to.be.greaterThan(2);
  for (const x of seen) expect(Math.abs(x - before.x), `${ON}: ${x} against ${before.x} when open`).to.be.lessThan(3);
});

/** The measured path, alone: a popover in the top layer, its target under the transform. */
const measured = async (box) => {
  box.innerHTML = '<button>Target</button><div popover="manual" style="width:120px;height:60px;border:0;padding:0">Layer</div>';
  const [target, layer] = box.children;
  layer.showPopover();
  const anchored = anchor(layer, target, { positioning: 'measured' });
  anchored.open();
  await frame();
  const read = offset(target, layer);
  anchored.release();
  return read;
};
for (const [name, css] of Object.entries(CASES)) it(`@verajs/hooks/anchor, measured, under ${name}: the layer is on its target`, () => compare(measured, css));

/** The engine placed it: an anchor named and no pixel coordinate written. */
const engineDid = (layer) => layer.style.getPropertyValue('position-anchor') !== '' && !layer.style.getPropertyValue('left').endsWith('px');
/**
 * `positioning` given, the popover opened under `box`: `'auto'` must hand the untransformed box to the engine and measure the
 * transformed one (a box above the target has a transform, read at open); `'css'` hands both to the engine.
 */
const opened = (path) => async (box) => {
  box.innerHTML = '<button>Target</button><div popover="manual" style="width:120px;height:60px;border:0;padding:0">Layer</div>';
  const [target, layer] = box.children;
  layer.showPopover();
  const anchored = anchor(layer, target, { positioning: path });
  anchored.open();
  const transformed = box.style.transform !== '' || box.style.translate !== '';
  const want = path === 'css' || !transformed;
  expect(engineDid(layer), `${ON}: CONTROL, '${path}' ${transformed ? 'under the transform' : 'untransformed'} ${want ? 'lets the engine place it' : 'measures'}`).to.equal(want);
  await frame();
  const read = offset(target, layer);
  anchored.release();
  return read;
};
for (const [name, css] of Object.entries(CASES)) it(`@verajs/hooks/anchor, 'auto', under ${name}: measured at open, and the layer is on its target`, () => compare(opened('auto'), css));
/**
 * `'css'` keeps the engine's placement: on its target on Chromium and WebKit, and on Firefox where the target would be
 * untransformed (BROWSER-LEDGER: Firefox anchors to the untransformed box), a listed difference this row pins both ways.
 */
for (const [name, css] of Object.entries(CASES))
  it(`@verajs/hooks/anchor, 'css', under ${name}: on its target, except on Firefox (a listed difference)`, async () => {
    if (ENGINE?.name !== 'Firefox') return compare(opened('css'), css);
    let off = false;
    try {
      await compare(opened('css'), css);
    } catch (error) {
      off = /across|down/.test(String(error?.message));
      if (!off) throw error;
    }
    expect(off, `${ON}: 'css' under ${name} sits on the untransformed box, as the ledger says (if this passes on target, Firefox changed: drop the difference)`).to.equal(true);
  });

/** Context mode: the menu opens at the pointer, so the control and the row compare its corner with the pointer itself. */
const contextAt = async (box) => {
  box.innerHTML = '<vera-menu opener="context"><div slot="target" style="inline-size:200px;block-size:80px">Canvas</div><div slot="menu" aria-label="Canvas actions"><button value="a">Alpha</button></div></vera-menu>';
  await frame();
  const popup = box.querySelector('[slot="menu"]');
  const [x, y] = center(box.querySelector('[slot="target"]'));
  await sendMouse({ type: 'click', position: [x, y], button: 'right' });
  await until(() => popup.matches(':popover-open'), `${ON}: the context menu opened`, 2000);
  await frame();
  const rect = popup.getBoundingClientRect();
  return { x: rect.left - x, y: rect.top - y, trigger: box.querySelector('[slot="target"]').getBoundingClientRect() };
};
for (const [name, css] of Object.entries(CASES))
  it(`vera-menu opener="context" under ${name}: the menu is at the pointer`, async () => {
    const plain = await contextAt(boxOf(''));
    await sendKeys({ press: 'Escape' });
    made.pop().remove();
    expect(Math.abs(plain.x) + Math.abs(plain.y), `${ON}: CONTROL, untransformed it is at the pointer (${plain.x}, ${plain.y})`).to.be.lessThan(16);
    const moved = await contextAt(boxOf(css));
    reallyMoved(plain.trigger, moved.trigger);
    expect(Math.abs(moved.x - plain.x), `${ON}: across, ${moved.x} against ${plain.x}`).to.be.lessThan(3);
    expect(Math.abs(moved.y - plain.y), `${ON}: down, ${moved.y} against ${plain.y}`).to.be.lessThan(3);
  });

/** The indicator's used values are in its container's own pixels, as `offsetLeft` and `offsetWidth` are: no transform in them. */
for (const [name, css] of Object.entries(CASES))
  it(`vera-tabs under ${name}: the indicator is under the selected tab, at its width`, async function () {
    if (!CSS.supports('top: anchor(bottom)')) return this.skip();
    const mount = async (style) => {
      const box = boxOf(style);
      box.innerHTML =
        '<vera-tabs><div slot="tabs"><button type="button" value="a">Alpha</button><button type="button" value="b">Beta, longer</button></div>' +
        '<section data-value="a">A</section><section data-value="b">B</section></vera-tabs>';
      await frame();
      const second = box.querySelectorAll('[role="tab"]')[1];
      const after = getComputedStyle(box.querySelector('[data-vera-part="tablist"]'), '::after');
      expect(after.content, `${ON}: CONTROL, the ::after is drawn`).to.not.equal('none');
      second.click();
      /** The move is written in the same pixels: it begins at the first tab, at its width. */
      const move = document.getAnimations().find((one) => one.effect?.pseudoElement === '::after');
      move.pause();
      move.currentTime = 0;
      const first = box.querySelector('[role="tab"]');
      const { a, e } = new DOMMatrix(after.transform);
      expect(e, `${ON}: ${style || 'CONTROL, untransformed'}: it comes from the first tab`).to.be.closeTo(first.offsetLeft - second.offsetLeft, 1);
      expect(a * second.offsetWidth, `${ON}: at its width`).to.be.closeTo(first.offsetWidth, 1);
      move.finish();
      const at = () => Math.abs(parseFloat(after.left) - second.offsetLeft) < 1 && Math.abs(parseFloat(after.width) - second.offsetWidth) < 1;
      await until(at, `${ON}: ${style || 'CONTROL, untransformed'}: under the second tab, at its width`, 2000);
      return second.getBoundingClientRect();
    };
    const plain = await mount('');
    made.pop().remove();
    reallyMoved(plain, await mount(css));
  });
