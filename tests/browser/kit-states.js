/**
 * **A few states of each tag that is made from a mark** (`@vera-components/badge/kit`, `@vera-components/popover/kit`), as `[marked, tag]`: the same content with the mark on
 * the element, and with the tag. Read by `look-kits.test.js` and `marked-kits.test.js`, and the tags alone by `scripts/no-script.mjs`.
 */
const ITEMS = '<li data-vera-status="complete"><a href="#a">a</a></li><li hidden>b</li><li aria-current="step">c <span data-vera-part="note">n</span><span data-vera-part="note" hidden>o</span><span data-vera-part="note" hidden="until-found">p</span></li><li data-vera-status="error" aria-current="true">d</li>';
const FACES = '<li hidden>z</li><li><b>a</b></li><li><b>b</b></li><li><button type="button">+4</button></li>';
const LINKS = '<li><a href="#a">a</a></li><li><details open><summary>g</summary><ul><li><a href="#b" aria-current="page">b</a></li></ul></details></li><li><details><summary>h</summary><ul><li><a href="#c" aria-current="page">c</a></li></ul></details></li>';
/** `[marked, tag]`: the same content, the mark on the element or the tag around it (or in its place). */
const around = (name, element, inside, marks = '', attributes = '', own = '') => [`<${element} data-vera-${name}${marks} ${own}>${inside}</${element}>`, `<vera-${name} ${attributes}><${element} ${own}>${inside}</${element}></vera-${name}>`];
const instead = (name, inside, marks = '', attributes = '') => [`<span data-vera-${name}${marks}>${inside}</span>`, `<vera-${name} ${attributes}>${inside}</vera-${name}>`];
/** The looks alone. */
export const LOOK_STATES = {
  'avatar-group': [around('avatar-group', 'ul', FACES), around('avatar-group', 'ul', FACES, ' data-vera-shape="rounded"', 'shape="rounded"', 'dir="rtl"')],
  badge: ['accent', 'danger'].flatMap((tone) => [instead('badge', 'x', `="${tone}"`, `variant="${tone}"`), instead('badge', 'x', `="${tone}" data-vera-appearance="filled"`, `variant="${tone}" appearance="filled"`), instead('badge', 'x', `="${tone}" data-vera-appearance="outlined"`, `variant="${tone}" appearance="outlined"`)]),
  breadcrumb: [around('breadcrumb', 'nav', `<ol>${LINKS}</ol>`), around('breadcrumb', 'nav', '<ol><li hidden>z</li><li><a href="#a">a</a></li><li><a href="#b" aria-current="page">b</a></li></ol>', ' data-vera-divider="slash"', 'divider="slash"')],
  card: [instead('card', '<b data-vera-part="media" hidden>m</b><b data-vera-part="header" hidden>h</b><b data-vera-part="header" hidden="until-found">h</b><b data-vera-part="media">m</b><h3 data-vera-part="title"><a data-vera-part="link" href="#a">t</a></h3><p>w</p><b data-vera-part="footer" hidden>f</b><b data-vera-part="footer"><button type="button">s</button></b>', '="raised"', 'variant="raised"')],
  chip: [
    instead('chip', '<b data-vera-part="start">s</b>a<button type="button" aria-label="Remove a"></button>'),
    ...['checked', 'disabled', 'checked disabled'].map((how) => [`<label data-vera-chip><input type="checkbox" ${how}> a</label>`, `<vera-chip><label><input type="checkbox" ${how}> a</label></vera-chip>`]),
  ],
  code: [['<div data-vera-code><code>a</code><pre>b <code>c</code></pre></div>', '<vera-code><code>a</code><pre>b <code>c</code></pre></vera-code>']],
  'color-swatch': [around('color-swatch', 'button', '', '', '', 'aria-pressed="true"'), around('color-swatch', 'label', '<input type="radio" checked> a'), around('color-swatch', 'label', '<input type="checkbox" disabled> a')],
  disclosure: [
    around('disclosure', 'details', '<summary><b>a</b></summary><p>b</p>', '="box"', 'variant="box"', 'open'),
    around('disclosure', 'details', '<summary hidden>a</summary><p>b</p>', '', '', 'open'),
    ['<div data-vera-accordion><details hidden><summary>z</summary></details><details><summary>a</summary></details><details open><summary>b</summary><p>c</p></details></div>', '<vera-disclosure accordion><details hidden><summary>z</summary></details><details><summary>a</summary></details><details open><summary>b</summary><p>c</p></details></vera-disclosure>'],
  ],
  'empty-state': [instead('empty-state', '<b data-vera-part="icon" hidden>i</b><b data-vera-part="actions" hidden>x</b><b data-vera-part="actions" hidden="until-found">x</b><b data-vera-part="icon">i</b><h3>a</h3><p>b</p><b data-vera-part="actions"><button type="button">c</button></b>')],
  meter: [around('meter', 'meter', '', '', '', 'value=".5"'), around('meter', 'meter', '', '', '', 'min="0" max="9" low="3" high="6" optimum="9" value="1"')],
  nav: [around('nav', 'nav', `<ul>${LINKS}</ul>`), around('nav', 'nav', `<ul>${LINKS}</ul>`, ' data-vera-orientation="horizontal"', 'orientation="horizontal"')],
  pagination: [around('pagination', 'nav', '<ul><li><a href="#a">1</a></li><li><a href="#b" aria-current="page">2</a></li><li hidden>x</li><li><a>3</a></li><li><button type="button" disabled>4</button></li><li><button type="button" hidden>5</button></li></ul><form><select><option>10</option></select><input type="number"><button type="button">Go</button></form>'), around('pagination', 'nav', '<ol hidden><li>x</li></ol><form hidden><input></form><p>x</p>')],
  separator: [instead('separator', 'or'), instead('separator', '', '="vertical"', 'orientation="vertical"'), ['<hr data-vera-separator>', '<vera-separator></vera-separator>']],
  skeleton: [instead('skeleton', '<i>x</i>'), instead('skeleton', '', '="text"', 'shape="text"'), instead('skeleton', '', '="circle"', 'shape="circle"')],
  stat: [around('stat', 'dl', '<div><dt>a</dt><dd>1</dd><dd data-vera-part="change" data-vera-trend="up">b</dd></div><div><dt>c</dt><dd data-vera-part="change" data-vera-trend="flat">d</dd><dd data-vera-part="change" data-vera-trend="up" hidden>e</dd></div><div hidden><dt>f</dt></div><div hidden="until-found"><dt>g</dt></div>'), around('stat', 'dl', '<div><dt>a</dt></div>', '', '', 'hidden'), around('stat', 'dl', '<div><dd data-vera-part="change" data-vera-trend="down">b</dd></div>', ' data-vera-sense="inverse"', 'sense="inverse"')],
  steps: [around('steps', 'ol', ITEMS), around('steps', 'ol', ITEMS, ' data-vera-orientation="vertical"', 'orientation="vertical"')],
  textarea: [around('textarea', 'textarea', 'x', '="lg" data-vera-autosize', 'scale="lg" autosize', 'rows="3"'), around('textarea', 'textarea', 'x', '', '', 'aria-invalid="true" disabled')],
  timeline: [around('timeline', 'ol', ITEMS), around('timeline', 'ol', ITEMS, ' data-vera-align="alternate"', 'align="alternate"')],
};

const IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='40'%3E%3C/svg%3E";
export const BUTTONS = '<button type="button">a</button><button type="button" aria-pressed="true">b</button><button type="button" hidden>c</button><button type="button">d</button>';
/** Those with a behavior keyed on the mark: it stands on the element, or on the child of the tag that goes around it. */
export const MARKED_STATES = {
  'button-group': ['', 'orientation="vertical"'].map((said) => [`<div role="group" data-vera-button-group ${said.replace(/^(?=.)/, 'data-vera-')}>${BUTTONS}</div>`, `<vera-button-group role="group" ${said}>${BUTTONS}</vera-button-group>`]),
  'copy-button': ['', 'data-copied="true"', 'data-copied="false"'].map((how) => [`<button type="button" data-vera-copy-button ${how}><b>a</b></button>`, `<vera-copy-button text="x"><button type="button" ${how}><b>a</b></button></vera-copy-button>`]),
  'error-summary': ['', 'hidden'].map((how) => [`<div data-vera-error-summary ${how}><h2>a</h2><ul><li><a href="#b">b</a></li></ul></div>`, `<vera-error-summary ${how}><h2>a</h2><ul><li><a href="#b">b</a></li></ul></vera-error-summary>`]),
  'hover-card': ['', 'placement="inline-end"'].map((said) => [`<div id="c" popover="manual" data-vera-hover-card ${said.replace(/^(?=.)/, 'data-vera-')}>a</div>`, `<vera-hover-card id="c" popover="manual" ${said}>a</vera-hover-card>`]),
  image: [IMG, 'data:image/png;base64,broken'].map((src) => ['span data-vera-image', 'vera-image'].map((tag) => `<${tag}><img alt="" width="60" height="40" src="${src}"><span data-vera-part="fallback" hidden>x</span></${tag.split(' ')[0]}>`)),
  popover: ['', 'placement="block-start"'].map((said) => [`<div id="p" popover data-vera-popover ${said.replace(/^(?=.)/, 'data-vera-')}>a</div>`, `<vera-popover id="p" popover ${said}>a</vera-popover>`]),
  resizer: ['aria-orientation="vertical"', '', 'aria-orientation="vertical" aria-disabled="true"', 'hidden'].map((said) => ['div data-vera-resizer', 'vera-resizer'].map((tag) => `<div style="display:flex;block-size:60px"><aside style="inline-size:200px">a</aside><${tag} role="separator" tabindex="0" ${said} aria-valuenow="200" aria-label="w"></${tag.split(' ')[0]}></div>`)),
  tooltip: ['', 'placement="block-end"'].map((said) => [`<span id="t" popover="manual" data-vera-tooltip ${said.replace(/^(?=.)/, 'data-vera-')}>a</span>`, `<vera-tooltip id="t" popover="manual" ${said}>a</vera-tooltip>`]),
};
