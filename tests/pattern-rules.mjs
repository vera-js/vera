/**
 * **What a pattern is held to, as functions over its two files** (`packages/patterns/README.md` says it in words). A pattern is
 * copied into a page we cannot reach, so a fault in one that is out stays where it was copied: each rule here is one a copy cannot
 * be mended of. `patterns.test.mjs` runs them over every version of every pattern, with a planted fault for each;
 * `scripts/patterns-gate.mjs` runs that file.
 */
import { createHash } from 'node:crypto';
import { existsSync, globSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { ONCE } from './browser/pattern-faults.js';
import { blocksOf, split } from './css-rules.mjs';
import { withoutCssComments } from './source-comments.mjs';
import { posix } from '../scripts/fs-path.mjs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';

export const FOLDER = 'packages/patterns';

/** Every version of every pattern, as `features/1`. */
export const versions = () => globSync('*/*/pattern.html', { cwd: `${ROOT}${FOLDER}` }).map((file) => posix(file).slice(0, -'/pattern.html'.length)).sort();

/** tokens.ts's constants, by the property each reads: `accent` → `var(--vera-accent,…)`, one constant inside another put in. */
export const tokenDefaults = (text) => {
  const values = new Map();
  for (const [, constant, plain, template] of text.matchAll(/export const ([A-Z_]+) = (?:'([^']*)'|`([^`]*)`);/g))
    values.set(constant, plain ?? template.replace(/\$\{([A-Z_]+)\}/g, (_, name) => values.get(name)));
  return new Map([...values.values()].map((value) => [/^var\(--vera-([a-z-]+),/.exec(value)[1], value]));
};

/** What the packages publish of themselves: each manifest's text, and each element's attributes, by its tag. */
export const published = () => {
  const manifests = new Map();
  const elements = new Map();
  for (const dir of packageDirs())
    for (const file of ['custom-elements.json', 'components.json']) {
      if (!existsSync(`${ROOT}${dir}/${file}`)) continue;
      const text = readFileSync(`${ROOT}${dir}/${file}`, 'utf8');
      const name = dir.split('/').at(-1);
      manifests.set(name, text);
      for (const { declarations = [] } of JSON.parse(text).modules ?? [])
        for (const { tagName, attributes = [] } of declarations) if (tagName !== undefined) elements.set(tagName, { name, attributes: new Set(attributes.map((one) => one.name)) });
    }
  return { manifests, elements };
};

/**
 * An attribute a component writes or reads, that a pattern leans on and its published data does not say: a gap in the data, listed
 * until it is closed. `patterns.test.mjs` refuses an entry the data has since closed.
 */
export const OWED = {};

const squeezed = (text) => text.replace(/(?<![\d.])0\./g, '.').replace(/\s+/g, '');
/** The text of each `name(…)` in `text`, brackets balanced. */
const calls = (text, name) => {
  const found = [];
  for (const { index } of text.matchAll(new RegExp(`(?<![\\w-])${name}\\(`, 'g'))) {
    let depth = 0;
    let end = index;
    for (; end < text.length; end++) if (text[end] === '(') depth++; else if (text[end] === ')' && --depth === 0) break;
    found.push(text.slice(index, end + 1));
  }
  return found;
};
/** An at-rule's own name, or a declared one, that the whole page shares. */
const GLOBAL_AT = /^@(?:-webkit-)?(?:keyframes|property|position-try|counter-style|font-palette-values|view-transition)\s+-{0,2}([\w-]+)/;
const GLOBAL_DECLARED = /(?<![\w-])(font-family|container-name|container|view-transition-name|anchor-name|view-timeline-name|scroll-timeline-name)\s*:\s*([^;}]+)/g;

/**
 * The faults of one version, as sentences; none when it holds.
 *
 * @param {{ id: string, html: string, css: string, files: string[] }} pattern `files` are the version folder's own, relative to it
 * @param {{ tokens: Map<string, string>, manifests: Map<string, string>, elements: Map<string, { name: string, attributes: Set<string> }>, owed?: Record<string, string[]>, once?: Record<string, string> }} known
 * @returns {string[]}
 */
export const faults = ({ id, html, css, files }, { tokens, manifests, elements, owed = OWED, once = ONCE }) => {
  const said = [];
  const fault = (text) => said.push(`${id}: ${text}`);
  const [name, version] = id.split('/');
  const line = `Vera pattern: ${name}, version ${version}`;
  const root = `vp-${name}`;
  if (css.split('\n')[0].trim() !== `/* ${line}`) fault(`the CSS's first line is not /* ${line}`);

  /** The markup. */
  const { document } = new JSDOM(`<!doctype html><body>${html}`).window;
  const tops = [...document.body.children];
  if (tops.length !== 1 || tops[0].getAttribute('class') !== root) fault(`the markup is not one element with class="${root}"`);
  /** Inside the element, so that it goes along when somebody moves or copies that. */
  const first = [...(tops[0]?.childNodes ?? [])].find((node) => node.nodeType !== 3 || node.data.trim() !== '');
  if (first?.nodeType !== 8 || first.data.trim() !== line) fault(`the element does not begin with <!-- ${line} -->`);
  const used = new Set();
  const inMarkup = new Set();
  const own = (path, where) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) fault(`${where} names an address of its own: ${path}`);
    else if (!files.includes(path)) fault(`${where} names ${path}, which is not in the version's folder`);
  };
  for (const node of document.body.querySelectorAll('*')) {
    const tag = node.localName;
    if (['script', 'style', 'link', 'iframe', 'base', 'object', 'embed'].includes(tag)) fault(`the markup holds a <${tag}>`);
    if (tag.includes('-')) {
      if (elements.has(tag)) used.add(elements.get(tag).name);
      else fault(`<${tag}> is in no package's published data`);
    }
    for (const attribute of node.getAttributeNames()) {
      inMarkup.add(attribute);
      if (attribute === 'id' && !Object.hasOwn(once, id)) fault(`an id ("${node.id}"): put in twice, it is there twice`);
      if (attribute === 'id' && Object.hasOwn(once, id) && !node.id.startsWith(`${root}-`)) fault(`an id that does not begin with ${root}-: "${node.id}"`);
      if (attribute === 'popovertarget' && document.getElementById(node.getAttribute(attribute))?.hasAttribute('popover') !== true) fault(`popovertarget="${node.getAttribute(attribute)}" is the id of no popover here`);
      if (attribute.startsWith('on') || attribute === 'style') fault(`a ${attribute} attribute on <${tag}>`);
      if (tag.includes('-') && elements.has(tag) && !/^(?:class|lang|dir|hidden|slot|title|role|aria-.+|data-.+)$/.test(attribute) && !elements.get(tag).attributes.has(attribute)) fault(`<${tag}> publishes no attribute ${attribute}`);
    }
    if (tag === 'img') for (const needed of ['alt', 'width', 'height']) if (!node.hasAttribute(needed)) fault(`an <img> with no ${needed}`);
    for (const attribute of ['src', 'poster']) if (node.hasAttribute(attribute)) own(node.getAttribute(attribute), `${attribute} on <${tag}>`);
    if (node.hasAttribute('srcset')) for (const one of node.getAttribute('srcset').split(',')) own(one.trim().split(/\s+/)[0], `srcset on <${tag}>`);
    /** A picture's link leads to the picture, which goes along with the copy; any other is the person's to fill in. */
    const href = node.getAttribute('href') ?? '';
    if (!/^#?$/.test(href) && !(href.startsWith('images/') && files.includes(href))) fault(`href="${href}": a pattern's links are "#", for the person to fill in, or a picture in its folder`);
  }
  if (Object.hasOwn(once, id) && document.body.querySelector('[id]') === null) fault('listed as once on a page, and holds no id');
  const words = [...used].map((one) => manifests.get(one)).join('\n');
  const isPublished = (word) => new RegExp(`(?<![\\w-])${word}(?![\\w-])`).test(words);
  /** A slot or a part by its entry, never by a word of the prose. */
  const isNamed = (word) => new RegExp(`"name":\\s*"${word}"`).test(words);
  const isOwed = (attribute) => [...used].some((one) => owed[one]?.includes(attribute));
  for (const node of document.body.querySelectorAll('[slot]')) if (!isNamed(node.getAttribute('slot'))) fault(`slot="${node.getAttribute('slot')}" is in none of its components' published data`);
  for (const attribute of inMarkup) if (attribute.startsWith('data-') && !attribute.startsWith('data-vd-') && !isPublished(attribute) && !isOwed(attribute)) fault(`${attribute} is in none of its components' published data`);

  /** The CSS. */
  const sheet = withoutCssComments(css);
  if (/@import\b|@charset\b|@namespace\b/.test(sheet)) fault('an @import, @charset or @namespace');
  if (/!\s*important/.test(sheet)) fault('an !important');
  for (const path of calls(sheet, 'url')) own(path.slice(4, -1).trim().replace(/^(['"])(.*)\1$/, '$2'), 'url()');
  let blocks = [];
  try {
    blocks = blocksOf(sheet);
  } catch (error) {
    fault(`the CSS does not parse: ${error.message}`);
  }
  if (blocks.length === 0) fault('the CSS holds no rule');
  for (const { head, body, under } of blocks) {
    if (under[0] !== '@layer vera') fault(`${head} is not in @layer vera`);
    if (under.slice(1).some((one) => one.startsWith('@layer'))) fault(`${head} is in a layer of its own`);
    const at = GLOBAL_AT.exec(head);
    if (at !== null && !at[1].startsWith(root)) fault(`${head}: a name the whole page shares does not begin with ${root}`);
    for (const [, property, value] of body.matchAll(GLOBAL_DECLARED)) {
      const names = property === 'container' ? value.split('/')[0] : value;
      const shared = property === 'font-family' ? head === '@font-face' : !/^\s*(?:none|auto|normal|match-element|inherit|initial|unset)\s*$/.test(names);
      if (shared && !names.trim().replace(/^['"]|^-{2}/, '').startsWith(root)) fault(`${head}: ${property}: ${value.trim()}: a name the whole page shares does not begin with ${root}`);
    }
    if (head.startsWith('@')) continue;
    for (const selector of split(head, (c) => c === ',')) {
      if (!new RegExp(`^\\.${root}(?![\\w-])`).test(selector)) fault(`${selector} does not begin with .${root}`);
      for (const [, attribute, , value] of selector.matchAll(/\[([\w-]+)(?:[~|^$*]?=(["']?)([^"'\]]*)\2)?\]/g)) {
        /** The browser's own states, which it writes itself. */
        if (attribute === 'hidden' || (attribute === 'open' && document.querySelector('details') !== null)) continue;
        if (!inMarkup.has(attribute) && !isPublished(attribute) && !isOwed(attribute)) fault(`${selector} reads ${attribute}, which neither the markup nor its components' published data has`);
        if (attribute === 'data-vera-part' && value && !isNamed(value)) fault(`${selector} reads a part that is in none of its components' published data`);
      }
      /** A `display` on what can be hidden has to say so: the engine's own rule for `hidden` loses to any of ours. */
      if (/(?<![\w-])display\s*:(?!\s*none)/.test(body) && !selector.includes(':not([hidden])')) {
        let hits = [];
        try {
          hits = [...document.querySelectorAll(selector.replace(/:not\(:popover-open\)|:popover-open/g, '').replace(/::?(?:before|after|hover|focus|focus-visible|active|marker)\b/g, ''))];
        } catch {
          fault(`${selector}: jsdom cannot read it, so what it can hide is not known`);
        }
        if (hits.some((node) => node.hasAttribute('hidden'))) fault(`${selector} sets a display and matches something hidden: say :not([hidden])`);
      }
    }
  }
  for (const [, property] of sheet.matchAll(/(--[\w-]+)/g)) {
    if (property.startsWith(`--${root}`)) continue;
    if (!tokens.has(property.replace(/^--vera-/, ''))) fault(`${property} is not one of the shared properties`);
  }
  for (const read of calls(sheet, 'var')) {
    const token = /^var\(\s*--vera-([a-z-]+)/.exec(read)?.[1];
    if (token !== undefined && tokens.has(token) && squeezed(read) !== squeezed(tokens.get(token))) fault(`${read} is not Vera's own default, ${tokens.get(token)}`);
  }
  if (/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab|lab|lch|color)a?\(/i.test(calls(sheet, 'var').reduce((rest, read) => rest.replace(read, ''), sheet))) fault('a color that is not a shared property');
  return [...new Set(said)];
};

/** A version as one hash: each file's name and its bytes, a text's line ends as git keeps them. */
export const hashOf = (id) => {
  const hash = createHash('sha256');
  for (const file of patternOf(id).files.toSorted()) {
    const bytes = readFileSync(`${ROOT}${FOLDER}/${id}/${file}`);
    hash.update(`${file}\0`).update(bytes.includes(0) ? bytes : bytes.toString('utf8').replaceAll('\r\n', '\n')).update('\0');
  }
  return hash.digest('hex');
};

/** One version's files as `faults` takes them; a symbolic link in it throws. */
export const patternOf = (id) => {
  const folder = `${ROOT}${FOLDER}/${id}`;
  const files = readdirSync(folder, { recursive: true }).map(posix).filter((file) => {
    const stat = lstatSync(`${folder}/${file}`);
    if (stat.isSymbolicLink()) throw new Error(`${id}/${file} is a symbolic link`);
    return stat.isFile();
  });
  return { id, files, html: readFileSync(`${folder}/pattern.html`, 'utf8').replaceAll('\r\n', '\n'), css: readFileSync(`${folder}/pattern.css`, 'utf8').replaceAll('\r\n', '\n') };
};
