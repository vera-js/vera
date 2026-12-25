/**
 * **What `directiveRefuses` says beside what the running directives do**, on every HTML element, some of SVG and custom ones:
 * one comparison, for jsdom (`tests/directive-refuses.test.mjs`) and for the engines (`tests/browser/directive-refuses.test.js`).
 */

/** Every element of the HTML standard, its obsolete ones too, and the never-standard ones an engine still knows. */
export const HTML = `a abbr acronym address applet area article aside audio b base basefont bdi bdo bgsound big blink blockquote body br button
canvas caption center cite code col colgroup command content data datalist dd del details dfn dialog dir div dl dt element em embed fencedframe
fieldset figcaption figure font footer form frame frameset geolocation h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe image img input ins isindex kbd
keygen label legend li link listing main map mark marquee menu menuitem meta meter multicol nav nextid nobr noembed noframes noscript object
ol optgroup option output p param picture plaintext portal pre progress q rb rp rt rtc ruby s samp script search section select selectedcontent shadow slot
small source spacer span strike strong style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track tt u ul
var video wbr xmp`.split(/\s+/);

const XHTML = 'http://www.w3.org/1999/xhtml';
const SVG = 'http://www.w3.org/2000/svg';
const BINDS = ['href', 'type', 'content', 'title', 'onclick', 'viewBox', 'data-vd-text'].map((name) => `bind-${name}`);
/** The directives set on one element together, their value, and what else it holds. */
const SETS = [
  [['text'], "'v'", []],
  [['sync'], 'k', []],
  [['each'], 'items as item', []],
  [[...BINDS, 'sync'], "'v'", ['data-vd-each']],
  [BINDS, "'v'", []],
  [BINDS, "'v'", ['http-equiv']],
];
export const CODES = ['text-refused-target', 'bind-refused-target', 'sync-not-a-control', 'each-pattern'];

/** Where the two differ, and how many answers of each kind were compared. `x-valued` has a `value`, `x-plain` has none. */
export const compare = async ({ document, settled, rejections, directiveRefuses }) => {
  const view = document.defaultView;
  if (view.customElements.get('x-valued') === undefined) view.customElements.define('x-valued', class extends view.HTMLElement { value = ''; });
  const makes = [
    ...HTML.map((tag) => [tag, () => document.createElement(tag)]),
    ...['script', 'style', 'plaintext', 'P'].map((tag) => [`${tag.toUpperCase()} in capitals`, () => document.createElementNS(XHTML, tag.toUpperCase())]),
    ...['svg', 'g', 'a', 'text', 'title', 'style', 'script', 'image', 'foreignObject'].map((tag) => [`svg:${tag}`, () => document.createElementNS(SVG, tag)]),
    ['x-plain', () => document.createElement('x-plain')],
    ['x-valued', () => document.createElement('x-valued')],
  ];
  const placed = [];
  const host = document.createElement('div');
  host.setAttribute('data-vd-state', "{ k: '', items: [1] }");
  for (const [label, make] of makes)
    for (const [names, value, held] of SETS) {
      const element = make();
      for (const other of held) element.setAttribute(other, 'items as item');
      /** With exactly one element in it an `each` is refused for its own element alone. */
      if (element.localName === 'template' && element.content) element.content.append(document.createElement('i'));
      for (const name of names) element.setAttribute(`data-vd-${name}`, value);
      host.append(element);
      placed.push({ label: held.length > 0 ? `${label}[${held}]` : label, element, names });
    }
  document.body.append(host);
  await settled();
  const differ = [];
  const count = { null: 0 };
  for (const { label, element, names } of placed) {
    const said = rejections(element);
    for (const name of names) {
      /** An engine writes the name lower-cased on an HTML element, and the record names the directive as it stands there. */
      const ran = said.find((each) => CODES.includes(each.code) && [name, name.toLowerCase()].some((spelled) => each.directive.endsWith(spelled)))?.code ?? null;
      const told = directiveRefuses(name, element);
      if (told !== ran) differ.push(`${label} ${name}: says ${told}, does ${ran}`);
      count[ran] = (count[ran] ?? 0) + 1;
    }
  }
  host.remove();
  await settled();
  return { differ, count };
};

/** The one difference there is: markup cannot say whether a custom element has a `value`, so the answer is that none is known. */
export const KNOWN = ['x-plain sync', 'x-plain[data-vd-each] sync'].map((where) => `${where}: says null, does sync-not-a-control`);

/** A lie of each kind, each to be found and nothing else: `[directive, tag, the answer given]`. */
export const LIES = [
  ['text', 'style', null],
  ['text', 'title', 'text-refused-target'],
  ['bind-href', 'a', null],
  ['bind-title', 'p', 'bind-refused-target'],
  ['sync', 'fieldset', null],
  ['sync', 'li', 'sync-not-a-control'],
  ['each', 'ul', null],
  ['each', 'template', 'each-pattern'],
];
