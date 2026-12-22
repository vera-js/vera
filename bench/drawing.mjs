/**
 * **Whether two pages draw the same**: a race's candidate against its base. A change that drops part of a component's look, or
 * an element, does less work and reads as a faster component, so every candidate race asks this before it times anything, on
 * pages of its own (`components/race.mjs`, its DRAWS lines).
 *
 * `readDrawing` runs in the page, once its work is done: every element under the body, through open and closed shadow roots
 * (`keepRoots`, before the page's own script), in tree order. `apart` compares two readings by name.
 *
 * What is compared: the elements, each with its tag, part and class; its own text; whether it shows and where, its box to a pixel;
 * and every computed property of it, its `::before` and its `::after`, a length to one layout unit. Where many elements carry one name (200 options), the first and last `EACH` of
 * each are read for style, and all of them for the rest. What is not: a state the page is not in (hover, focus, open), an
 * attribute, a `<script>` or a `<style>` (what a sheet does shows in the styles it gives), a rule nothing here matches, and a message in the announcer's hidden region (the region itself is).
 */

/** Of the elements that share a name, this many from each end have their style read. */
export const EACH = 3;

/** Before the page's own script: a closed shadow root is reachable from its host afterwards. */
export const keepRoots = () => {
  const roots = (window.raceRoots = new WeakMap());
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = attach.call(this, init);
    roots.set(this, root);
    return root;
  };
};

/** In the page. Self-contained: it is sent as source. `plant` makes one difference of the kind it names. */
export const readDrawing = async ({ each, plant = null }) => {
  const rootOf = (el) => el.shadowRoot ?? window.raceRoots?.get(el) ?? null;
  const trees = () => {
    const out = [document];
    for (const tree of out) for (const el of tree.querySelectorAll('*')) if (rootOf(el) !== null) out.push(rootOf(el));
    return out;
  };
  const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  /** An animation with an end is at its end, one without stands at its start: the same moment on every page. */
  const settle = async () => {
    await document.fonts.ready;
    for (let turn = 0; turn < 20; turn++) {
      await frames();
      const moving = [...new Set(trees().flatMap((tree) => tree.getAnimations()))].filter((one) => one.timeline === document.timeline && one.playState !== 'paused' && one.playState !== 'finished');
      if (moving.length === 0) return;
      for (const one of moving)
        if (Number.isFinite(one.effect?.getComputedTiming().endTime)) one.finish();
        else {
          one.pause();
          one.currentTime = 0;
        }
    }
    throw new Error('DRAWS: the page never came to rest: animations start again after each is finished');
  };
  await settle();
  /** A spoken message stands in its region from 100 ms after the call until 7 s later: a reading may fall on either side, and nobody sees it. */
  const REGION = '[data-vera-announce]';
  const NOT_DRAWN = 'script, style';
  const shown = (el) => el.checkVisibility() && el.getBoundingClientRect().width > 0;
  const every = () => trees().flatMap((tree) => [...(tree === document ? document.body : tree).querySelectorAll('*')]).filter((el) => !el.matches(`${NOT_DRAWN}, ${REGION} *`));
  if (plant !== null) {
    const target = every().filter((el) => shown(el) && (plant === 'shadow') === (el.getRootNode() !== document)).at(-1);
    if (target === undefined) throw new Error(`DRAWS: nowhere to plant a difference of kind ${plant}`);
    if (plant === 'style' || plant === 'shadow') target.style.setProperty('color', 'rgb(1, 2, 3)', 'important');
    else if (plant === 'pseudo') {
      target.toggleAttribute('data-race-planted', true);
      document.head.appendChild(document.createElement('style')).textContent = '[data-race-planted]::before{content:""!important;position:absolute!important}';
    } else if (plant === 'missing') target.remove();
    else if (plant === 'text') target.append('planted');
    else if (plant === 'box') target.style.setProperty('padding-block-start', '7px', 'important');
    else throw new Error(`DRAWS: no plant is called ${plant}`);
    await settle();
  }
  const elements = [];
  const nodes = [];
  const walk = (tree, inside) => {
    for (const el of tree.children) {
      if (el.matches(NOT_DRAWN)) continue;
      const part = el.getAttribute('part');
      const name = `${el.localName}${part === null ? '' : `[part="${part}"]`}${[...el.classList].map((one) => `.${one}`).join('')}`;
      const at = `${inside}${name}`;
      const box = el.checkVisibility() ? el.getBoundingClientRect() : null;
      elements.push({ name, at, text: [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data.trim()).filter(Boolean).join(' '), box: box === null ? null : [box.x, box.y, box.width, box.height] });
      nodes.push(el);
      if (rootOf(el) !== null) walk(rootOf(el), `${at} #shadow `);
      if (!el.matches(REGION)) walk(el, `${at} > `);
    }
  };
  walk(document.body, '');
  /** The pages stand under different routes, which a computed `url()` spells out. */
  const plain = (value) => value.replace(/\/(?:aa2?|cand2?|plant)\/packages\//g, '/packages/');
  const styleOf = (el, pseudo) => {
    const style = getComputedStyle(el, pseudo);
    return Object.fromEntries([...style].sort().map((property) => [property, plain(style.getPropertyValue(property))]));
  };
  const groups = Map.groupBy(elements.keys(), (k) => elements[k].at);
  for (const group of groups.values())
    for (const k of new Set([...group.slice(0, each), ...group.slice(-each)])) {
      const styles = { '': styleOf(nodes[k], null) };
      for (const pseudo of ['::before', '::after']) {
        const content = getComputedStyle(nodes[k], pseudo).content;
        styles[pseudo] = content === 'none' || content === 'normal' ? { content: 'none' } : styleOf(nodes[k], pseudo);
      }
      elements[k].styles = styles;
    }
  return { elements, roots: trees().length - 1 };
};

/**
 * One value, for lengths that differ by no more than a layout unit: Chromium lays out in 1/64 px and prints two decimals, and
 * a long select's gap stood at 2556.39px on one page and 2556.4px on the next, of the same bytes.
 * What it lets through: a real change of a length by less than 0.026 px, a border's or a shadow's included, where nothing else moves with it.
 */
const UNIT = 1 / 64 + 0.01;
const LENGTH = /-?[\d.]+(?=px)/g;
const same = (was, now) => {
  if (was === now) return true;
  if (was === undefined || now === undefined || was.replace(LENGTH, '') !== now.replace(LENGTH, '')) return false;
  const lengths = now.match(LENGTH);
  return was.match(LENGTH).every((length, i) => Math.abs(length - lengths[i]) <= UNIT);
};

/**
 * What `other` draws apart from `base`: `{ kind, at, property, was, now }`, `kind` one of `element`, `text`, `box`, `style` and `pseudo`.
 * An element missing or added stops the list there, since every one after it would be compared with its neighbor.
 *
 * `allows` is a change that MEANS to change the look, written before any data: `{ element, property, why }`, an element's name
 * and a property of it (`box` and `text` for those). Anything else still counts. `used` says which of them were met.
 */
export const apart = (base, other, allows = []) => {
  for (const { element, property, why } of allows) if (!element || !property || !why) throw new Error('DRAWS: an allowed difference names its element, its property and why');
  const used = new Set();
  const found = [];
  const differs = (kind, { name, at }, property, was, now) => {
    const allowed = allows.find((one) => one.element === name && one.property === property);
    if (allowed) used.add(allowed);
    else found.push({ kind, at, property, was, now });
  };
  for (let k = 0; k < Math.max(base.elements.length, other.elements.length); k++) {
    const [was, now] = [base.elements[k], other.elements[k]];
    if (was?.at !== now?.at) {
      found.push({ kind: 'element', at: `element ${k + 1}`, property: `${base.elements.length} elements, ${other.elements.length} here`, was: was?.at ?? '(none)', now: now?.at ?? '(none)' });
      break;
    }
    if (was.text !== now.text) differs('text', was, 'text', was.text, now.text);
    if ((was.box === null) !== (now.box === null) || was.box?.some((side, i) => Math.abs(side - now.box[i]) > 1)) differs('box', was, 'box', String(was.box ?? 'not shown'), String(now.box ?? 'not shown'));
    for (const pseudo of Object.keys(was.styles ?? {})) {
      const [had, has] = [was.styles[pseudo], now.styles[pseudo]];
      for (const property of new Set([...Object.keys(had), ...Object.keys(has)]))
        if (!same(had[property], has[property])) differs(pseudo === '' ? 'style' : 'pseudo', was, `${pseudo}${pseudo ? ' ' : ''}${property}`, had[property] ?? '(none)', has[property] ?? '(none)');
    }
  }
  return { found, used };
};
export const said = ({ kind, at, property, was, now }) => `${kind} ${at}: ${property}: ${was}, here ${now}`;
