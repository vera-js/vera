/**
 * **The kit file of a component that is a look alone** (`"vera": { "kind": "attribute" }`): its tag, and its look as readable `static styles`. The CSS is
 * made from the package's own `src/sheet.ts`, so the tag and the marked element have one source. The sheet is keyed on a mark; in the tag's file the mark is
 * a place: `[data-vera-badge]` is `:host`, `[data-vera-steps]` is `:host > ol`. So nothing is written on the element inside, and a served page has its look
 * with no script.
 *
 *   node scripts/component-kit-look.mjs            → packages/components/<name>/kit/vera-<name>.js, and its .d.ts and custom-elements.json beside it
 *   node scripts/component-kit-look.mjs --check    → fails, naming each file that is not what its sheet gives
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildSync } from 'esbuild';
import { ROOT, packageDirs } from './packages.mjs';
import { withDependencies } from './component-dependencies.mjs';
import { lastValues, parse, split, usual } from './component-kit-css.mjs';
import { typesOf } from './component-kit-types.mjs';

const GONE = '[hidden]:not([hidden="until-found"])';
const SHOWN = ':is(:not([hidden]),[hidden="until-found"])';
/** The tag has no box: the element inside is the page's flex or grid item, as it is without the tag. */
const NO_BOX = ':host{display:contents}';
const HIDDEN = `:host(${GONE}){display:none}`;

/**
 * What each tag needs beside its sheet:
 * - `at`: where a marked element stands, by its element's name (`''` for a mark with none); one that is not here cannot be in the tag, and its selectors go.
 * - `says`: a mark's attribute, and the tag's own in its place; `''` is the value of the mark itself.
 * - `before`, `after`: rules of the tag's own. `each`: the last word on a selector (`null` leaves it out).
 */
export const LOOKS = {
  badge: { at: { '': ':host' }, says: { '': 'variant', 'data-vera-appearance': 'appearance' }, after: HIDDEN },
  card: { at: { '': ':host' }, says: { '': 'variant' }, after: HIDDEN },
  separator: {
    at: { '': ':host', hr: ':host(:empty:not([orientation="vertical"]))' },
    says: { '': 'orientation' },
    before: ':host(:empty:not([orientation="vertical"])){display:block}',
    after: HIDDEN,
    /** Words in it: the sheet asks for an element that is no `<hr>`, the tag for one that is not empty. */
    each: (selector) => selector.replace(':not(hr, ', ':not(:empty, '),
  },
  skeleton: { at: { '': ':host' }, says: { '': 'shape' }, after: HIDDEN },
  'empty-state': { at: { '': ':host' }, says: {}, after: HIDDEN, also: { 'data-vera-card': 'vera-card' }, each: (selector) => (selector === 'vera-card > :host' ? 'vera-card > :host, [data-vera-card] > :host' : selector) },
  /** No box, so it stands in a sentence around one name and around a page of prose alike. */
  code: { at: { '': ':host' }, says: {}, before: NO_BOX, after: HIDDEN },
  chip: {
    at: { '': ':host', label: ':host(:has(> label))' },
    says: {},
    /** A filter's label holds the input and the words, and the tag is the pill: its children stand in the pill's row. */
    before: ':host>label{display:contents;border-radius:inherit;cursor:inherit}',
    each: (selector) => {
      const input = /^:host\((:has\(> label\))(:hover)?\) > input(.*)$/.exec(selector);
      if (input) return `:host${input[2] ? '(:hover)' : ''} > label > input${input[3]}`;
      if (selector === ':host(:has(> label):has(>input:disabled))') return ':host(:has(> label > input:disabled))';
      return selector.startsWith(':host > ') && !selector.startsWith(':host > label') ? `${selector}, :host > label > ${selector.slice(8)}` : selector;
    },
  },
  disclosure: {
    at: { details: ':host > details', '': ':host > details' },
    says: { '': 'variant' },
    before: `${NO_BOX}:host([accordion]){display:block}`,
    after: HIDDEN,
    also: { 'data-vera-accordion': ':host([accordion])' },
    attributes: ['accordion'],
  },
  breadcrumb: { at: { '': ':host > nav' }, says: { 'data-vera-divider': 'divider' }, before: NO_BOX, after: HIDDEN },
  pagination: { at: { '': ':host > nav' }, says: {}, before: NO_BOX, after: HIDDEN },
  nav: { at: { '': ':host > nav' }, says: { 'data-vera-orientation': 'orientation' }, before: NO_BOX, after: HIDDEN },
  steps: { at: { '': ':host > ol' }, says: { 'data-vera-orientation': 'orientation' }, before: NO_BOX, after: HIDDEN },
  timeline: { at: { '': ':host > ol' }, says: { 'data-vera-align': 'align' }, before: NO_BOX, after: HIDDEN },
  stat: { at: { dl: ':host > dl' }, says: { 'data-vera-sense': 'sense' }, before: NO_BOX, after: HIDDEN },
  meter: { at: { meter: ':host > meter' }, says: {}, before: NO_BOX, after: HIDDEN },
  'avatar-group': {
    at: { '': ':host > ul' },
    says: { 'data-vera-shape': 'shape' },
    before: NO_BOX,
    after: HIDDEN,
    /** The cut-out goes from an item that holds focus, whatever the shape and the direction: these two weigh nothing beside it. */
    each: (selector) => (selector.includes('nth-child') ? selector.replace(':host([shape="rounded"])', ':host(:where([shape="rounded"]))').replace(':dir(rtl)', ':where(:dir(rtl))') : selector),
  },
  textarea: { at: { textarea: ':host > textarea' }, says: { '': 'scale', 'data-vera-autosize': 'autosize' }, before: NO_BOX, after: HIDDEN },
  /** The tag is the wrapper that scrolls. What it says of its table stands on the tag, but for what the table's script reads, which its setup writes there too. */
  table: {
    at: { '': ':host > table' },
    says: { 'data-vera-zebra': 'zebra', 'data-vera-density': 'density', 'data-vera-borders': 'borders', 'data-vera-sticky': 'sticky', 'data-vera-stacked': 'stacked' },
    before: ':host{display:block}',
    after: HIDDEN,
    also: { 'data-vera-table-scroll': ':host' },
    attributes: ['sort'],
    setup: true,
    /** A cell's column name by the attribute before this one, which a new tag never had. */
    each: (selector) => (selector.includes('[data-label]') ? null : selector.replace(/:host\(:has\(>.*$/, ':host([stacked])')),
    /** Where it stacks each part shows by a condition, not as its usual look: a hidden row stays the browser's, which no script means shown (`scripting: none`). */
    guarded: /^:host\(\[stacked\]\)/,
  },
  'button-group': { at: { '': ':host' }, says: { 'data-vera-orientation': 'orientation', 'data-vera-toggles': 'toggles' }, setup: true },
  'copy-button': { at: { '': ':host > button' }, says: { 'data-vera-copy': 'text', 'data-vera-copy-from': 'from', 'data-vera-copied-label': 'copied-label', 'data-vera-failed-label': 'failed-label' }, before: NO_BOX, after: HIDDEN, setup: true },
  'error-summary': { at: { '': ':host' }, says: { '': 'for' }, before: ':host{display:block}', after: HIDDEN, setup: true },
  'hover-card': { at: { '': ':host' }, says: { 'data-vera-placement': 'placement', 'data-vera-delay': 'delay' }, setup: true },
  popover: { at: { '': ':host' }, says: { 'data-vera-placement': 'placement' }, setup: true },
  tooltip: { at: { '': ':host' }, says: { 'data-vera-placement': 'placement', 'data-vera-delay': 'delay' }, setup: true },
  /** Whether the image came is the script's to write, by the mark's own value. */
  image: { at: { '': ':host' }, says: {}, setup: true, state: true },
  resizer: { at: { '': ':host' }, says: { 'data-vera-collapsible': 'collapsible', 'data-vera-step-sizes': 'step-sizes', 'data-vera-value-text': 'value-text', 'data-vera-collapsed-text': 'collapsed-text' }, before: ':host{display:block}', after: HIDDEN, setup: true },
  'color-swatch': { at: { button: ':host > button', span: ':host > span', label: ':host > label', '': ':host > *' }, says: {}, before: NO_BOX, after: HIDDEN },
};

/** What stands in each tag, and what an attribute of its own says where the surface says it of the mark. */
const SAID = {
  badge: { in: 'The words of the badge.', variant: 'The tone. Without one, or with any other, it is neutral.' },
  card: { in: 'What the card holds, its parts by data-vera-part.', variant: '"raised" adds a shadow.' },
  separator: { in: 'Nothing, for a plain line, or the words the line runs either side of. The role is yours to write.', orientation: '"vertical" is a rule up the line it stands in.' },
  skeleton: { in: 'Nothing, or content whose size it takes and which it hides.', shape: 'A line of text, or a circle. Without it, a block as wide as its box.' },
  'empty-state': { in: 'An icon, a heading (h2, h3 or h4), a <p> and a row of actions, each its direct child.' },
  code: { in: 'A <code>, <samp> or <pre>, or prose with them in it.' },
  chip: { in: 'Words and a <button> that removes it, a link, or a <label> around a checkbox or a radio.' },
  disclosure: { in: 'One <details>, or several with accordion.', variant: '"box" draws an edge around it.', accordion: 'For several <details>: one edge around them all. Give them one name to keep one open at a time.' },
  breadcrumb: { in: 'Your <nav> with its list of links. Give it a name.' },
  pagination: { in: 'Your <nav> with its list of links or buttons, and a <form> for the page size if you have one. Give it a name.' },
  nav: { in: 'Your <nav> with its list of links, a <details> in an item for a group. Give it a name when the page has more than one.' },
  steps: { in: 'Your <ol>. Keep role="list" and a name on it.' },
  timeline: { in: 'Your <ol>. Keep role="list" and a name on it.' },
  stat: { in: 'Your <dl>, each figure a <div> in it with its <dt> and its <dd>.' },
  meter: { in: 'Your <meter>, with its value and bounds on it.' },
  'avatar-group': { in: 'Your <ul>, one face an item. Keep role="list" and a name on it.' },
  table: { in: 'One <table>, its parts by data-vera-part.', sort: '"manual": a press on a sort button fires beforetablesort and moves nothing. Your server or your framework sorts.' },
  textarea: { in: "Your <textarea>, which stays the form's own.", scale: 'Its size, around the size of the page.' },
  'button-group': { in: 'Your buttons, or components with one each. Give the tag role="group" and a name.' },
  'copy-button': { in: 'Your <button type="button">. Its aria-disabled="true" copies nothing.', text: 'The text to copy, where from is not there.' },
  'error-summary': { in: 'A heading and an empty <ul> or <ol>. Serve the tag hidden, and name it by its heading.', for: "The form's id, where the tag stands outside the form." },
  'hover-card': { in: "The card. Give the tag an id, which the link's data-vera-hover-card names, and popover=\"manual\"." },
  popover: { in: 'Anything. Give the tag popover, an id, and a name.' },
  tooltip: { in: 'Text alone. Give the tag popover="manual" and an id, which the control names by aria-describedby or aria-labelledby.' },
  image: { in: 'Your <img>, and what shows where it fails, by data-vera-part="fallback".' },
  resizer: { in: 'Nothing. Give the tag role="separator", tabindex="0", aria-orientation, aria-valuenow and a name.' },
  'color-swatch': { in: 'A <button>, a <label> around a radio or a checkbox, or a <span> that only shows a color. Name it in words.' },
};

/** The names before today's, which a new tag never had. */
const OLD = /^\[data-(?:separator|orientation|status|align|shape|vera-badge-variant|zebra|density|borders|sticky|stacked|numeric|label|placement|toggles)\b/;

/**
 * The forced colors' rules stand last in a sheet and win there by their order: what they answer weighs no more than they do.
 * `light(…)` makes an `each` that takes the weight off these conditions, in the selectors `where` finds.
 */
const light = (where, ...conditions) => (selector) => (where.test(selector) ? conditions.reduce((s, one) => s.replace(one, one.startsWith(':host(') ? `:host(:where(${one.slice(6, -1)}))` : one.startsWith(':is(') ? `:where${one.slice(3)}` : `:where(${one})`), selector) : selector);
LOOKS.nav.each = light(/./, ':host([orientation="horizontal"])');
LOOKS.steps.each = light(/::after$/, ':host([orientation="vertical"])', '[data-vera-status="complete"]');
LOOKS.timeline.each = light(/::after$/, '[data-vera-status="complete"]');
LOOKS.stat.each = light(/::before$/, ':is([data-vera-trend="up"], [data-vera-trend="down"], [data-vera-trend="flat"])');

/** On paper nothing sticks and no sign is drawn, and in forced colors each row has its line: those rules stand last and weigh what a plain one does. */
const { each: named } = LOOKS.table;
const last = light(/./, ':host([sticky~="header"])', ':host([sticky~="column"])', ':host([borders="none"])', '[aria-expanded="true"]');
LOOKS.table.each = (selector) => {
  const text = named(selector);
  return text === null ? null : last(text);
};

/** Where the bracket opened at `open` closes. */
const closing = (text, open) => {
  let depth = 0;
  let quote = '';
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if ((c === ')' || c === ']') && --depth === 0) return i;
  }
  throw new Error(`unclosed: ${text}`);
};

/** One compound's parts: an element's name, attributes, pseudo-classes and pseudo-elements. */
const parts = (compound) => {
  const out = [];
  for (let i = 0; i < compound.length; ) {
    let end = i + 1;
    if (compound[i] === '[') end = closing(compound, i) + 1;
    else {
      while (end < compound.length && /[\w:-]/.test(compound[end]) && !(compound[end] === ':' && compound[end - 1] !== ':')) end++;
      if (compound[end] === '(') end = closing(compound, end) + 1;
    }
    out.push(compound.slice(i, end));
    i = end;
  }
  return out;
};

/** A complex selector as compounds and the combinators between them: `[compound, combinator, compound, …]`. */
const steps = (selector) => {
  const out = [''];
  let depth = 0;
  let quote = '';
  for (const c of selector.trim().replace(/\s*([>~+])\s*(?![^()]*\))/g, '$1')) {
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    if (depth === 0 && !quote && /[\s>~+]/.test(c)) out.push(c, '');
    else out[out.length - 1] += c;
  }
  return out;
};

/** The look's guard and the old names out of every `:not()` and `:is()`; one that is left empty goes, an `:is()` of one simple selector is that one. */
const trimmed = (text) => {
  let s = text;
  for (const name of [':not(', ':is(']) {
    for (let at = 0; (at = s.indexOf(name, at)) >= 0; ) {
      const end = closing(s, at + name.length - 1);
      const all = split(s.slice(at + name.length, end), ',').map((one) => one.trim());
      /** Only where the look is off: left as it stands, for `placed` to leave the rule out. */
      if (name === ':is(' && all.every((one) => one.startsWith('[data-vera-look="none"]'))) {
        at = end + 1;
        continue;
      }
      const left = all.filter((one) => !one.includes('data-vera-look') && !OLD.test(one)).map(trimmed);
      const alone = name === ':is(' && left.length === 1 && all.length > 1 && steps(left[0]).length === 1;
      s = s.slice(0, at) + (left.length === 0 ? '' : alone ? left[0] : `${name}${left.join(',')})`) + s.slice(end + 1);
      /** Where one went, the next may stand in its place. */
      if (left.length > 0) at++;
    }
  }
  return s;
};

/** A selector with the groups that hold its mark written out: `:where(a,b)::before` is two, and so is `:is(x[mark],[mark]>y)`. */
const opened = (selector, marks) => {
  const group = /^:(?:where|is)\(/.exec(selector);
  if (!group) return [selector];
  const end = closing(selector, group[0].length - 1);
  const rest = selector.slice(end + 1);
  const inside = split(selector.slice(group[0].length, end), ',');
  const holds = group[0] === ':where(' || inside.some((one) => marks.some((mark) => one.includes(`[${mark}`)));
  if (!holds && !marks.some((mark) => rest.startsWith(`[${mark}`))) return [selector];
  return inside.flatMap((one) => opened(one.trim() + rest, marks));
};

/** `[data-vera-orientation="vertical"]` as the tag's own `[orientation="vertical"]`; null for what is no word of the tag's. In a group on the tag itself (`own`) such a one stays as it is. */
const said = (part, mark, says, own) => {
  const attribute = /^\[([\w-]+)([~|^$*]?=.*)?\]$/.exec(part);
  if (!attribute) {
    const group = /^:(not|is)\((.*)\)$/s.exec(part);
    if (!group) return null;
    const all = split(group[2], ',').map((one) => said(one.trim(), mark, says, own) ?? (own ? one.trim() : null));
    if (all.every((one) => one === null)) return null;
    if (all.some((one) => one === null || one === '')) throw new Error(`a group of the tag's words and others: ${part}`);
    return `:${group[1]}(${all.join(', ')})`;
  }
  const [, name, test = ''] = attribute;
  if (name === mark && (test === '' || test === '=""')) return '';
  const word = says[name === mark ? '' : name];
  return word === undefined ? null : `[${word}${test}]`;
};

/** `:host` with one more condition. */
const hosted = (place, conditions) => {
  if (conditions === '') return place;
  if (place === ':host') return `:host(${conditions})`;
  const own = /^:host\(/.exec(place);
  if (own) return `${place.slice(0, closing(place, 5))}${conditions})${place.slice(closing(place, 5) + 1)}`;
  return place.replace(/^:host/, `:host(${conditions})`);
};

/** One selector of the sheet as the tag's, or null where it can't be in the tag. */
const placed = (selector, name, look) => {
  const mark = `data-vera-${name}`;
  const { at, says, also = {}, each = (one) => one } = look;
  const autosize = says['data-vera-autosize'] === undefined ? null : 'data-vera-autosize';
  const out = steps(trimmed(selector)).map((step, i) => {
    if (i % 2 === 1) return step === ' ' ? ' ' : ` ${step} `;
    const all = parts(step);
    /** What holds where the look is off: a kit file has no such switch. */
    if (all.some((one) => /^(?::is\()?\[data-vera-look="none"\]/.test(one))) return null;
    const other = Object.keys(also).find((one) => all.includes(`[${one}]`));
    if (other) return hosted(also[other], all.filter((one) => one !== `[${other}]`).join(''));
    if (!all.some((one) => one === `[${mark}]` || one.startsWith(`[${mark}=`) || one === `[${autosize}]`)) return step;
    const element = /^[a-z]/i.test(all[0]) ? all.shift() : '';
    const place = at[element];
    if (place === undefined) return null;
    const own = place.startsWith(':host') && !place.includes(' > ');
    const pseudo = all.filter((one) => one.startsWith('::')).join('');
    const rest = all.filter((one) => !one.startsWith('::'));
    /** A tag that isn't hidden is the plain case: the sheet's last rule hides one that is. */
    const onHost = rest.map((one) => (own && one === SHOWN ? '' : (said(one, mark, says, own) ?? (own ? one : '')))).join('');
    const onElement = own ? '' : rest.filter((one) => said(one, mark, says) === null).join('');
    return `${hosted(place, onHost)}${onElement}${pseudo}`;
  });
  /** One tag's mark under another of its own: two marked elements, which one tag is not. */
  if (out.includes(null) || (out[0].startsWith(':host') && out.slice(1).some((one) => one.startsWith(':host')))) return null;
  return each(out.join('').replace(/,(?=\S)(?=[^"]*(?:"[^"]*"[^"]*)*$)/g, ', '));
};

/**
 * What is counted and what stands before weigh nothing, as in the sheet, where nothing does: the rules that follow have the last word by their order.
 */
const weightless = (selector) => {
  let s = selector.replace(/(\[aria-current\]):not\(\[aria-current="false"\]\)/g, '$1:where(:not([aria-current="false"]))');
  for (const [name, inner] of [[':nth-child(', / of /], [':nth-last-child(', / of /], [':is(', /^[^(]*[+]|\)\s*\+/]]) {
    for (let at = 0; (at = s.indexOf(name, at)) >= 0; at++) {
      const from = at + name.length;
      const end = closing(s, from - 1);
      const text = s.slice(from, end);
      if (!inner.test(text)) continue;
      s = s.slice(0, at) + `:where(${name === ':is(' ? text : `${name}${text})`})` + s.slice(end + 1);
      at += ':where('.length;
    }
  }
  return s;
};

/** `property: value`, a comma in a value followed by a space. */
const declaration = (text) => {
  const at = text.indexOf(':');
  return `${text.slice(0, at).trim()}: ${split(text.slice(at + 1), ',').map((one) => one.trim()).join(', ')}`;
};

/** Words that open a line of settings for a tool that reads the first comment of a file. */
const SETTING = /^\s*\*?\s*(?:label|icon|group|categories|tags|order|blocks):/im;

/** A part's usual look is one plain rule, and `hides` gets the selector that hides it, for one last rule (`usual`): a person who changes the look finds it whole. */
const rulesOf = (rules, name, look, pad, hides) =>
  rules
    .flatMap(({ head, body }) => {
      /** The switch that drops the look from an ancestor: a kit file has none, its look is edited. */
      if (head === ':where([data-vera-look="none"])' || head.startsWith('@container style(--_vera-look:')) return [];
      /** @verajs/styles puts a tag's look in that layer itself. */
      if (head === '@layer vera') return [rulesOf(body, name, look, pad, hides)];
      const nested = body.length > 0 && typeof body[0] === 'object';
      let title = head.replace(/^(@(?:media|supports|container)\b[^(]*\([\w-]+):(?=\S)/, '$1: ');
      if (!head.startsWith('@') && !/^(?:from|to|[\d.]+%)$/.test(head)) {
        const marks = [`data-vera-${name}`, ...Object.keys(look.also ?? {}), ...Object.keys(look.says).filter(Boolean)];
        const all = [...new Set(split(head, ',').flatMap((one) => (one.trim().startsWith(':host') ? [one.trim().replace(/^:host>/, ':host > ')] : opened(one.trim(), marks).map((each) => placed(each, name, look)))).filter(Boolean))];
        /** What the accordion alone would say again. */
        const told = all.filter((one) => !(one.startsWith(':host([accordion]) > ') && all.includes(one.replace('([accordion])', ''))));
        if (told.length === 0) return [];
        const plain = told.flatMap((one) => split(one, ',')).map((one) => {
          if (look.guarded?.test(one)) return weightless(one.trim());
          const [shown, hide] = usual(one.trim().replace(', [hidden="until-found"])', ',[hidden="until-found"])')) ?? [one];
          if (shown.includes(':not([hidden]),') || shown.includes(':not([hidden]), ')) throw new Error(`${name}: a part that shows stands inside a selector: ${one}`);
          if (hide !== undefined && body.some((each) => each.startsWith('display:'))) hides.push(hide);
          return weightless(shown.trim());
        });
        title = plain.join(`,\n${pad}`);
      }
      const inside = nested ? rulesOf(body, name, look, `${pad}  `, hides) : body.map((one) => `${pad}  ${declaration(one)};`).join('\n');
      return inside === '' ? [] : [`${pad}${title} {\n${inside}\n${pad}}`];
    })
    .join('\n');

const moduleOf = async (name, file) => {
  const { outputFiles } = buildSync({
    absWorkingDir: ROOT, entryPoints: [`packages/components/${name}/src/${file}.ts`], bundle: true, write: false, format: 'esm', define: { __DEV__: 'false' }, logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
};
const sheetOf = async (name) => (await moduleOf(name, 'sheet')).LOOK;

/** The tag's Custom Elements Manifest, beside its file: the mark's surface, by the tag's own names. */
export const manifestOf = async (name) => {
  const [surface] = Object.values(await moduleOf(name, `${name}/surface`));
  const { says, attributes = [] } = LOOKS[name];
  const of = (attribute) => surface.attributes.find((one) => one.name === (attribute === '' ? `data-vera-${name}` : attribute));
  const own = [
    ...Object.entries(says).map(([from, to]) => ({ name: to, description: SAID[name][to] ?? of(from).description, ...(of(from).values ? { type: { text: of(from).values.map((one) => `"${one}"`).join(' | ') } } : {}) })),
    ...attributes.map((one) => ({ name: one, description: SAID[name][one] })),
  ];
  const tag = `vera-${name}`;
  return `${JSON.stringify(
    {
      schemaVersion: '1.0.0',
      readme: '',
      modules: [
        {
          kind: 'javascript-module',
          path: `${tag}.js`,
          declarations: [
            {
              kind: 'class', customElement: true, tagName: tag, name: classOf(tag), description: surface.description, attributes: own, members: [], events: [],
              slots: [{ name: '', description: SAID[name].in }],
              cssParts: surface.parts,
              cssProperties: surface.tokens.map((one) => ({ name: one })),
            },
          ],
        },
      ],
    },
    null,
    2,
  )}\n`;
};

const classOf = (tag) => tag.replace(/(?:^|-)([a-z])/g, (_, letter) => letter.toUpperCase());

/** The kit file's text for one of `LOOKS`. */
export const kitOf = async (name) => {
  const look = LOOKS[name];
  const { description, name: pack, version } = JSON.parse(readFileSync(join(ROOT, 'packages/components', name, 'package.json'), 'utf8'));
  const hides = [];
  const written = rulesOf(parse(`${look.before ?? ''}${await sheetOf(name)}${look.after ?? ''}`), name, look, '    ', hides);
  /** What the tag adds to a rule of its own stands in that rule. */
  const merged = written.replace(/^( {4}:host \{\n[^}]*\n) {4}\}\n {4}:host \{\n/m, '$1');
  /** The tag's own hiding is the last rule, and the parts' stand in it. */
  const last = `    :host(${GONE}) {`;
  if (hides.length > 0 && !written.includes(`\n${last}\n      display: none;\n    }`)) throw new Error(`${name}: no last rule for its parts' hiding`);
  const css = merged.replace(last, () => [...hides.map((one) => `    ${one}`), last].join(',\n'));
  if (/[\\`]|\$\{/.test(css)) throw new Error(`${name}: its sheet holds a backslash, a backtick or \${, which a css\`\` text can't carry`);
  if (!look.state && new RegExp(`data-vera-(?:${name}|look|accordion|autosize)\\b`).test(css)) throw new Error(`${name}: a mark was left in the tag's look: ${css.match(new RegExp(`.*data-vera-(?:${name}|look|accordion|autosize).*`))[0]}`);
  const tag = `vera-${name}`;
  const Class = classOf(tag);
  const attributes = [...new Set([...Object.values(look.says), ...(look.attributes ?? [])])];
  const text = `/**
 * ${pack} ${version}
 *
 * <${tag}>: ${description.split(/(?<=[.:])\s/)[0].replace(/[:.]$/, '')}.
 * How it looks is \`static styles\`, here. ${look.setup ? `What it does is ${pack}/behavior, and what stands in it is the page's own.` : "What stands in it is the page's own, and it works with no script."}
 * The same ${look.setup ? '' : 'look '}as a mark on an element of the page's: the package's own import${look.setup ? '' : ', or its stylesheet'}.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
${look.setup ? `import { setup } from '${pack}/behavior';\n` : ''}
const options = { tag: '${tag}', attributes: [${attributes.map((one) => `'${one}'`).join(', ')}], foreignNodes: 'preserve', ownsChildren: true };

export class ${Class} extends define({ ...options, shadow: false, register: false }, ${look.setup ? 'setup' : '() => undefined'}) {
  static styles = css\`
${lastValues(css)}
  \`;
}

if (!customElements.get('${tag}')) customElements.define('${tag}', ${Class});
`;
  if (SETTING.test(text.slice(0, text.indexOf('*/')))) throw new Error(`${name}: a line of its first comment begins as a setting does: ${SETTING.exec(text)[0]}`);
  return text;
};

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const check = process.argv.includes('--check');
  const stale = [];
  /** `component-kit.mjs` leaves a look alone to this script, so one with the entry and no line in `LOOKS` would be read by neither. */
  const asked = packageDirs().filter((dir) => dir.startsWith('packages/components/')).filter((dir) => {
    const { exports, vera } = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'));
    return exports?.['./kit'] && vera?.kind === 'attribute';
  }).map((dir) => dir.slice('packages/components/'.length));
  if (asked.sort().join() !== Object.keys(LOOKS).sort().join()) throw new Error(`packages with a look alone and a ./kit entry: ${asked}; in LOOKS: ${Object.keys(LOOKS).sort()}`);
  for (const name of Object.keys(LOOKS)) {
    const kit = await withDependencies(await kitOf(name), join(ROOT, 'packages/components', name));
    for (const [as, text] of [[`vera-${name}.js`, kit], [`vera-${name}.d.ts`, typesOf(kit, `@vera-components/${name}`, false)], ['custom-elements.json', await manifestOf(name)]]) {
      const file = join(ROOT, 'packages/components', name, 'kit', as);
      if (existsSync(file) && readFileSync(file, 'utf8') === text) continue;
      if (check) stale.push(`${name}/${as}`);
      else {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, text);
        console.log(`wrote ${name}/kit/${as}`);
      }
    }
  }
  if (stale.length > 0) {
    console.error(`stale, run node scripts/component-kit-look.mjs: ${stale.join(', ')}`);
    process.exit(1);
  }
  console.log(`${Object.keys(LOOKS).length} kit files, their types and their manifests${check ? ' are what their sources give' : ''}`);
}
