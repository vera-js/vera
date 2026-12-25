import { expect } from '@esm-bundle/chai';
import { frameSays } from './frame-says.js';
import { until } from './until.js';

/**
 * **The example pages, loaded and OPERATED — because two of them were dead for days under captions
 * describing a working demo.**
 *
 * `examples/light-slots/` died resolving a bundle external its import map did not declare;
 * `examples/select/` died the same way through a dynamic import the map guard could not yet see;
 * and light-slots' centrepiece counter was frozen by design even once the page loaded. Every one of
 * those shipped, because examples are pages only humans open, and humans had not. The import-map
 * guard now covers the load-time half mechanically; this file is the behavioral half: each page is
 * loaded into a same-origin iframe (the runner serves the repo root, so `/examples/...` is simply
 * there, production bundles included) and its HEADLINE claims are exercised — not every caption,
 * but the ones whose failure means the page is lying: does it render, and does its one advertised
 * interaction do the advertised thing.
 *
 * Waits poll for the CONDITION rather than sleeping a chosen duration — the recorded lesson from
 * the Firefox history test — and reads name the exact element that owns each fact, because three
 * probe runs in a row misread this component by asking the host for state it reports onto the
 * user's own markup (button gets `data-state`, the value span gets `data-label`).
 */
const settleFrames = (win, count = 2) =>
  new Promise((resolve) => {
    const step = (left) => (left <= 0 ? resolve() : win.requestAnimationFrame(() => step(left - 1)));
    step(count);
  });


let frame;
afterEach(() => {
  frame?.remove();
  frame = null;
});

const openPage = async (path) => {
  frame = document.createElement('iframe');
  frame.style.cssText = 'width:900px;height:700px';
  frame.src = path;
  document.body.appendChild(frame);
  await new Promise((resolve) => (frame.onload = resolve));
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  return { doc, win };
};

it('light-slots: renders both modes, and the advertised counter actually counts', async () => {
  const { doc, win } = await openPage('/examples/light-slots/index.html');

  /** Dead-page detector first: the module script defines the cards, so their content renders. */
  await until(() => doc.querySelector('info-card[light] header')?.textContent.includes('Light DOM'), 'the light card rendered its slotted title', 3000);
  const shadowCard = doc.querySelector('info-card:not([light])');
  expect(shadowCard.shadowRoot, 'the shadow twin attached its root').to.not.equal(null);

  /** The centrepiece: "Move the badge" must move the METER, which is the claim that sat frozen. */
  const meter = () => doc.querySelector('#movable-host .meter')?.textContent ?? '';
  await until(() => /fired \d+×/.test(meter()), 'the meter rendered', 3000);
  const before = meter();
  doc.querySelector('#mover').click();
  await settleFrames(win);
  await until(() => meter() !== before, `the counter advanced past ${JSON.stringify(before)}`, 3000);

  /** And the real-component section: the page's own fancy button is the slotted trigger. */
  await until(() => doc.querySelector('vera-select[light] button.fancy'), 'the slotted trigger is inside the select', 3000);
});

it('select: ten selects upgrade, the unwired-light card operates, the slotted card reports back', async () => {
  const { doc, win } = await openPage('/examples/select/index.html');

  /** Dead-page detector: every select upgrades (shadow root, or light-mode parts). */
  await until(() => {
    const all = [...doc.querySelectorAll('vera-select')];
    return all.length === 10 && all.every((s) => s.shadowRoot || s.querySelector('[part]')) && all;
  }, 'all ten selects upgraded', 3000);

  /** The unwired-light configuration the feature doc calls supported. */
  const light = doc.getElementById('light');
  expect(light.shadowRoot, 'light mode: no shadow root').to.equal(null);
  const trigger = light.querySelector("[part='trigger']");
  expect(trigger, 'parts answer plain page queries').to.not.equal(null);
  trigger.click();
  await settleFrames(win);
  await until(() => light.querySelector("[part='menu']")?.getAttribute('data-state') === 'open', 'the light select opens', 3000);
  light.querySelector("[part='option']").click();
  await settleFrames(win);
  await until(() => /\S/.test(trigger.textContent), 'the pick landed in the trigger', 3000);

  /** The slotted card: state reported onto the USER'S markup, where the page's CSS reads it. */
  const fancy = doc.querySelector('#slotted button.fancy-trigger');
  fancy.click();
  await settleFrames(win);
  await until(() => fancy.getAttribute('data-state') === 'open', "data-state='open' lands on the page's own button", 3000);
  doc.getElementById('slotted').shadowRoot.querySelector("[part='option']").click();
  await settleFrames(win);
  await until(() => doc.querySelector("#slotted [slot='value']")?.getAttribute('data-label'), 'data-label lands on the value span, for content: attr(data-label)', 3000);
});

it('directives showcase: routes render, the hello-world taps, the diagnostics gallery refuses without breaking', async () => {
  const { doc, win } = await openPage('/examples/directives/index.html');

  /** Dead-page detector: the router rendered the overview, and demo-block restructured. */
  await until(() => doc.querySelector('main h1')?.textContent.includes('Every directive'), 'the overview route rendered', 3000);
  await until(() => doc.querySelector('demo-block .demo-live'), 'demo-block built its live/source split', 3000);
  await until(() => doc.querySelector('vocab-table tbody tr'), 'describeDirectives filled the vocabulary', 3000);

  /** The hello world: a directive click advances directive state on screen. */
  const tapPill = () => doc.querySelector('.demo-live .pill')?.textContent ?? '';
  await until(() => tapPill() === '0', 'the tap counter activated at 0', 3000);
  doc.querySelector('.demo-live button[data-vd-on-click]').click();
  await until(() => tapPill() === '1', 'the tap advanced', 3000);

  /** Route to Diagnostics: the deliberate mistakes are ALIVE as refusals, page intact. */
  doc.querySelector('a[route][href$="/diagnostics"]').click();
  await until(() => doc.querySelector('rejections-panel li'), 'the refusal panel filled', 3000);
  const panel = () => doc.querySelector('rejections-panel')?.textContent ?? '';
  await until(() => /unknown-directive/.test(panel()), 'the unknown directive earned its code', 3000);
  await until(() => /strict-spelling/.test(panel()), 'and === earned the teaching refusal', 3000);
  await settleFrames(win);
  expect(doc.querySelector('main h1').textContent, 'the page survived its own mistake gallery')
    .to.include('Diagnostics');
});

/**
 * The components page, in three rows: each loads the page itself and keeps its own waits inside the runner's 5 s for a
 * test, so a slow step names itself instead of the whole row timing out. Each row's message states its budget.
 */
const COMPONENTS = '/examples/components/index.html';
/** Every component the page has a plate for, by its tag; one with no element (`data-kind="attribute"`) has none. */
const platesOf = (doc) => [...doc.querySelectorAll('section.plate:not([data-kind="attribute"])')].map((plate) => `vera-${plate.id}`);
/**
 * The page's own time. It loads a bundle for each of its plates (about 80), so what the load decides gets 10 s and each
 * row 15 s, as the kitchen pages have their own: alone the page was defined at 1.6 s on Chromium and 3.7 s on WebKit, and
 * on a loaded Firefox, three files beside it, 50 components were still undefined 3.5 s after the load. What the page then
 * does (a dialog's open and close) keeps its tight wait.
 */
const PAGE_MS = 10000;
/** An element's ancestors, nearest first, up to the document's root element. */
const ancestors = function* (el) {
  for (let at = el.parentElement; at !== null; at = at.parentElement) yield at;
};

it('components: every plate\'s component upgrades (the page load, then up to 10 s)', async function () {
  this.timeout(15000);
  const { doc, win } = await openPage(COMPONENTS);
  /** Dead-page detector: one plate per component, and every one of them defined from its bundle. */
  const names = platesOf(doc);
  expect(names.length >= 9, `the page has its plates (${names.length})`).to.equal(true);
  await until(() => names.every((name) => win.customElements.get(name)), () => `every component defined within ${PAGE_MS} ms of the load (${names.filter((n) => !win.customElements.get(n)).join(', ')} missing)`, PAGE_MS);
});

it('components: a state\'s script runs once the components are there: the file browser has files, and a press makes a toast (the page load, then up to 10 s)', async function () {
  this.timeout(15000);
  const { doc, win } = await openPage(COMPONENTS);
  const files = doc.querySelector('[data-root^="file-browser-"] vera-file-browser');
  expect(files !== null, 'CONTROL: the page has a file browser with a script').to.equal(true);
  await until(() => files.textContent.includes('README.md'), `the file browser lists its files within ${PAGE_MS} ms of the load`, PAGE_MS);
  expect([...doc.querySelectorAll('vera-file-browser')].filter((each) => each.textContent.includes('README.md')).length, 'CONTROL: only that one').to.equal(1);
  await until(() => win.customElements.get('vera-toast'), 'vera-toast defined', PAGE_MS);
  await until(() => {
    doc.querySelector('[data-root^="toast-"] button[value="saved"]').click();
    return [...doc.querySelectorAll('vera-toast')].some((each) => each.textContent.includes('Draft saved') && each.querySelector('[data-variant="success"]:not([hidden])') !== null);
  }, 'a press makes a toast', 4000);
});

/**
 * The page's own rules for plain controls must never win over a component's look. They were (0,1,0) and every look is
 * (0,0,0), so they restyled the controls inside eleven components (every <vera-button> looked the same, and an icon
 * button's padding left its icon 0 px). In a cascade layer they lose to any unlayered rule, whatever its specificity.
 */
it('components: a component\'s look wins over the page\'s plain-control rules, which still dress a plain demo button (the page load, then up to 10 s)', async function () {
  this.timeout(15000);
  const { doc, win } = await openPage(COMPONENTS);
  await until(() => win.customElements.get('vera-button') !== undefined, `vera-button defined within ${PAGE_MS} ms of the load`, PAGE_MS);
  const control = (selector) => doc.querySelector(`${selector} button`);
  const brand = control('vera-button[variant="brand"][appearance="filled"]');
  const neutral = control('vera-button:not([variant]):not([appearance]):not([shape]):not([scale]):not([data-vera-look])');
  const icon = control('vera-button[shape="square"]:not([scale])');
  for (const [what, el] of [['brand filled', brand], ['neutral', neutral], ['square icon', icon]]) expect(el !== null, `CONTROL: the page has a ${what} vera-button`).to.equal(true);
  await until(() => brand.hasAttribute('data-vera-variant'), 'the brand button served', 4000);
  /** A plain demo button no component holds: the page's look is still its own. */
  const plain = [...doc.querySelectorAll('.preview button')].find((b) => !b.matches('[slot],[data-vera-part],[part],[role]') && ![b, ...ancestors(b)].some((at) => at.localName.startsWith('vera-') || at.getAttributeNames().some((name) => name.startsWith('data-vera-'))));
  expect(plain !== undefined, 'CONTROL: the page has a plain demo button').to.equal(true);
  const bg = (el) => win.getComputedStyle(el).backgroundColor;
  expect(bg(brand), `the brand filled button is its own color, not the neutral one's (${bg(brand)})`).to.not.equal(bg(neutral));
  expect(win.getComputedStyle(plain).minHeight, 'CONTROL: the page still dresses its plain demo button').to.equal('38px');
  const box = icon.getBoundingClientRect();
  const svg = icon.querySelector('svg').getBoundingClientRect();
  expect(Math.round(box.width), `the square icon button is square (${box.width} x ${box.height})`).to.equal(Math.round(box.height));
  expect(svg.width > 0, `the icon is drawn (${svg.width} px wide)`).to.equal(true);
});

/** The nav lists every plate, so it is taller than the window: held to the window, it scrolls by itself and shows the current link. */
it('components: at the last plate the side nav is still in view, scrolls on its own, and shows the current link (the page load, then up to 10 s)', async function () {
  this.timeout(15000);
  const { doc, win } = await openPage(COMPONENTS);
  /** The page hides the nav at 900 px and below, the frame's width: this row widens its own frame. */
  frame.style.width = '1200px';
  await until(() => win.innerWidth > 900, 'the frame wider than 900 px', 2000);
  const side = doc.querySelector('.side');
  expect(side !== null && win.getComputedStyle(side).display !== 'none', 'CONTROL: the side nav is shown at this width').to.equal(true);
  expect(side.scrollHeight > side.clientHeight, `the nav scrolls on its own: its list is taller than its box (${side.scrollHeight} > ${side.clientHeight})`).to.equal(true);
  const plates = doc.querySelectorAll('section.plate');
  /**
   * The page scrolls smoothly, so each scrollTo below starts an ease the next one restarts, and the row read wherever the
   * ease had got to. The page root scrolls at once while this row runs, so it reads the page's end itself.
   */
  doc.documentElement.style.scrollBehavior = 'auto';

  const last = doc.querySelector(`.side a[href="#${plates[plates.length - 1].id}"]`);
  const where = () => `scrollY ${Math.round(win.scrollY)}, window ${win.innerHeight}, page ${doc.documentElement.scrollHeight}, last plate top ${Math.round(plates[plates.length - 1].getBoundingClientRect().top)}, current ${doc.querySelector('.side a[aria-current="true"]')?.getAttribute('href') ?? 'none'}`;
  try {
    /** Plates above still grow as their components load, pushing the end down: keep going to the bottom, as a reader does. */
    await until(() => {
      win.scrollTo(0, doc.documentElement.scrollHeight);
      return last.getAttribute('aria-current') === 'true';
    }, 'the last plate marked current', PAGE_MS);
  } catch (error) {
    throw new Error(`${error.message} (${where()})`);
  }
  /**
   * What a reader needs at the last plate: the current link on screen, inside the nav's own view. The nav's TOP may leave
   * the window there: a sticky element stays inside its container, and at the page's end the layout's bottom padding and
   * the footer push it up (156 px at a 700 px window, Chromium, Windows; before the root scrolled at once, the row read
   * mid-ease and missed it; the Firefox timeout seen once was likely a run that reached the end). A nav that scrolled away with the
   * page would put the link off screen.
   */
  const shown = () => {
    const link = last.getBoundingClientRect();
    const box = side.getBoundingClientRect();
    return link.top >= Math.max(box.top, 0) - 1 && link.bottom <= Math.min(box.bottom, win.innerHeight) + 1;
  };
  try {
    await until(shown, 'the current link on screen, inside the nav', 2000);
  } catch (error) {
    const link = last.getBoundingClientRect();
    const box = side.getBoundingClientRect();
    throw new Error(`${error.message} (link ${Math.round(link.top)}..${Math.round(link.bottom)}, nav ${Math.round(box.top)}..${Math.round(box.bottom)}, ${where()})`);
  }
  win.scrollTo(0, 0);
  doc.documentElement.style.scrollBehavior = '';
});

it('components: the editors are live, CodeMirror loaded by the page\'s import map (the page load, then up to 10 s for both)', async function () {
  this.timeout(15000);
  const { doc } = await openPage(COMPONENTS);
  const says = frameSays(frame, /codemirror|editor/);
  /** The editors load CodeMirror by the page's import map: one name missing in it, and their textareas stay. */
  const editors = ['vera-code-editor', 'vera-markdown-editor'].map((tag) => [tag, doc.querySelector(`${tag}[load="eager"]`)]);
  for (const [tag, editor] of editors) expect(editor !== null, `CONTROL: the page has a ${tag} that loads at once`).to.equal(true);
  await until(
    () => editors.every(([, editor]) => editor.querySelector('.cm-content') !== null),
    () => `the live editors within ${PAGE_MS} ms of the load (${editors.filter(([, editor]) => editor.querySelector('.cm-content') === null).map(([tag]) => tag).join(', ')} not yet; ${says()})`,
    PAGE_MS,
  );
});

it('components: each dialog\'s own form buttons close it, the page letting method="dialog" submits through (the page load, then 10 s for the dialog to be defined and 2,400 ms shared by the opens and closes)', async function () {
  this.timeout(15000);
  const { doc, win } = await openPage(COMPONENTS);
  await until(() => win.customElements.get('vera-dialog') !== undefined, `vera-dialog defined within ${PAGE_MS} ms of the load`, PAGE_MS);
  /** The dialogs a form closes: the open-at-load one first, as a visitor meets it, then each the trigger opens. */
  const hosts = [...doc.querySelectorAll('vera-dialog')].filter((host) => host.querySelector(':scope > dialog form[method="dialog"] button'));
  expect(hosts.length >= 3, `CONTROL: the page has dialogs with forms (${hosts.length})`).to.equal(true);
  /** An open and a close per dialog share 2,400 ms: each wait's own part of it is in its message. */
  const each = Math.floor(2400 / (2 * hosts.length));
  for (const host of hosts.sort((a, b) => Number(b.hasAttribute('open')) - Number(a.hasAttribute('open')))) {
    const dialog = host.querySelector(':scope > dialog');
    const label = dialog.querySelector('h2')?.textContent ?? 'a dialog';
    if (!dialog.open) host.querySelector(':scope > [slot="trigger"]').click();
    await until(() => dialog.open, `${label}: open within ${each} ms`, each);
    dialog.querySelector('form[method="dialog"] button').click();
    await until(() => !dialog.open && !host.hasAttribute('open'), `${label}: its form button closed it, and the host's open went, within ${each} ms`, each);
  }
});

/**
 * **The motion showcase, on both builds.** Every route's motion elements are compiled and marked, n of n (a stagger
 * parent carries only `stagger`, so it is a setting, not an element that moves). The development build prints no
 * `[vera]` line on any route but Refusals, and there EXACTLY its planted set, one code per deliberate mistake, each
 * element left unmarked. The no-driver frame waits until `intersection` is wired late. The size panel's total is the
 * snapshot's own numbers summed, so the page cannot show a size the repo did not measure.
 */
const MOTION_ROUTES = ['/', '/presets', '/keyframes', '/springs', '/stagger', '/reduced'];
const REFUSED = ['motion-parse-failed', 'motion-positioning-refused', 'motion-preset-unknown', 'motion-url-refused'];

const motionRoutes = async (doc, win, build) => {
  for (const route of MOTION_ROUTES) {
    win.location.hash = `#${route}`;
    const all = () => [...doc.querySelectorAll('main [data-vd-motion]')].filter((el) => !/^\{\s*stagger:/.test(el.getAttribute('data-vd-motion')));
    await until(() => doc.querySelector(`header a[aria-current][href="#${route}"]`), `${build} ${route}: the route rendered`, 3000);
    await until(() => all().length > 0 && all().every((el) => el.hasAttribute('data-vm-motion')) && all(),
      () => `${build} ${route}: every motion element marked (${all().filter((el) => el.hasAttribute('data-vm-motion')).length} of ${all().length})`, 3000);
  }
};

it('motion showcase (development): every route marks n of n with no [vera] line, and Refusals prints exactly its planted set', async () => {
  const { doc, win } = await openPage('/examples/motion/index.html?dev');
  await until(() => doc.documentElement.dataset.build === 'development' && doc.querySelector('main h1'), 'the development page loaded', 3000);
  await motionRoutes(doc, win, 'development');
  expect(doc.documentElement.dataset.printed, 'no [vera] line on any working route').to.equal('0');

  /** The size panel: the snapshot's numbers, summed, never typed in. */
  win.location.hash = '#/';
  const snapshot = await (await fetch('/bench/size-snapshot.json')).json();
  const panel = await until(() => doc.querySelector('size-panel [data-total]'), 'the size panel read the snapshot', 3000);
  const expected = doc.querySelector('size-panel').getAttribute('modules').split(' ').reduce((sum, name) => sum + snapshot.modules[name].gzip, 0);
  expect(panel.textContent, 'the panel total is the snapshot sum').to.equal(`${expected} B`);

  win.location.hash = '#/refusals';
  const list = await until(() => doc.querySelector('problem-list[data-codes]'), 'Refusals listed what it printed', 3000);
  expect(doc.getElementById('refuse-none').hasAttribute('data-vm-motion'), 'CONTROL: the valid element beside them is marked').to.equal(true);
  expect(list.dataset.codes.split(' ').sort(), 'exactly the planted refusals').to.deep.equal(REFUSED);
  for (const id of ['refuse-twice', 'refuse-position', 'refuse-url', 'refuse-preset']) {
    expect(doc.getElementById(id).hasAttribute('data-vm-motion'), `${id} is left unmarked`).to.equal(false);
  }

  /** The no-driver frame: waits unmarked, then starts when `intersection` is wired late. */
  const inner = doc.querySelector('iframe.no-driver');
  /** Its `data-ready`, set after the host is wired and the button listens: before it, "unmarked" proves nothing and a click is lost. */
  const frameDoc = await until(() => inner.contentDocument?.documentElement.hasAttribute('data-ready') && inner.contentDocument, 'the no-driver frame wired its host and listens', 3000);
  expect(frameDoc.getElementById('waiting').hasAttribute('data-vm-motion'), 'CONTROL: with no driver it waits, unmarked').to.equal(false);
  /** The development build names what it waits for, once: the host saw the element, so "unmarked" is waiting, not unscanned. */
  await until(() => frameDoc.documentElement.dataset.printed === 'motion-no-driver', 'the frame printed motion-no-driver, once and alone', 3000);
  frameDoc.getElementById('wire').click();
  await until(() => frameDoc.getElementById('waiting').hasAttribute('data-vm-motion'), 'intersection wired late started the waiting element', 3000);
  expect(frameDoc.documentElement.dataset.printed, 'the late start printed nothing more').to.equal('motion-no-driver');
});

it('motion showcase (production): every route marks n of n on the minified bundles', async () => {
  const { doc, win } = await openPage('/examples/motion/index.html');
  await until(() => doc.documentElement.dataset.build === 'production' && doc.querySelector('main h1'), 'the production page loaded', 3000);
  await motionRoutes(doc, win, 'production');
  /** Production prints nothing, so a refusal's only trace is the mark it never gets: each one stays unmarked. */
  win.location.hash = '#/refusals';
  /** CONTROL: the route's one valid element is marked, so the kernel has compiled this route's elements. */
  await until(() => doc.getElementById('refuse-none')?.hasAttribute('data-vm-motion'), 'production: the valid element on Refusals is marked', 3000);
  for (const id of ['refuse-twice', 'refuse-position', 'refuse-url', 'refuse-preset']) {
    expect(doc.getElementById(id).hasAttribute('data-vm-motion'), `production: ${id} is left unmarked`).to.equal(false);
  }
});
