/**
 * **Whether `static dependencies` is enough, and whether `static hydrationOptional` is true**, read in browsers: each tag's file with what its list says and nothing else,
 * beside the same file with everything of Vera's wired; and, drawn by a server, the tag with no script at all beside the live one.
 *
 *   node scripts/component-dependencies-measure.mjs                       → every kit file of ours that says hydrationOptional: is its list enough, and does no script do? And the planted files that lie
 *   node scripts/component-dependencies-measure.mjs --all                 → every kit file: is its list enough, and would no script do?
 *   node scripts/component-dependencies-measure.mjs <file.js> --states=<file.html>   → somebody's own; the states of its tag, a line `<!-- state -->` between two
 *   --engines=chromium,firefox,webkit    → a run for each engine beside the others is quicker; a tag needs all three
 *
 * For hydrationOptional the tag is drawn by `@verajs/ssr` and read with no script. The two have to agree on every computed value, text and field of each node that is shown, on what a screen
 * reader is given and on what a form would send: in another language and time zone, 26 hours later, narrow and wide, light and dark, with each image missing, then after hover, focus,
 * click and keys on each of up to ten controls (a state with more is a no for hydrationOptional) and two minutes of the page's clock; and the live script may listen for nothing a visitor does. In doubt it is no. What it can't see: an attribute is
 * read in the states it is given, not in every combination, and a page whose own script calls the element needs the element's script whatever this says.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as playwright from 'playwright';
import { LOOK_STATES, MARKED_STATES } from '../tests/browser/kit-states.js';
import { demoMarkups } from '../tests/demo-markups.mjs';
import { withoutComments } from '../tests/source-comments.mjs';
import { codeHash } from './component-dependencies.mjs';
import { ROOT, packageDirs, packageFiles } from './packages.mjs';

/** Another zone than the browser's: a date drawn here must not look right there by luck. */
process.env.TZ = 'America/Los_Angeles';
const arg = (name) => process.argv.find((each) => each.startsWith(`--${name}=`))?.slice(name.length + 3);
const all = process.argv.includes('--all');
const ENGINES = (arg('engines') ?? 'chromium,firefox,webkit').split(',');
const files = process.argv.slice(2).filter((each) => !each.startsWith('--')).map((each) => resolve(each));
const url = (path) => pathToFileURL(join(ROOT, path)).href;
const { renderToStringAsync } = await import(url('packages/ssr/dist/vera/index.js'));

const manifests = packageDirs().map((dir) => [dir, JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'))]);
const imports = Object.fromEntries(manifests.flatMap(([dir, { name, exports = {} }]) =>
  Object.entries(exports).flatMap(([entry, to]) => {
    const file = typeof to === 'string' ? to : (to.default ?? to.browser);
    return typeof file === 'string' ? [[name + entry.slice(1), `/${dir}/${file.slice(2)}`]] : [];
  })));

/** A component's file: its tag, what it says, and the attributes its manifests name. */
const claimsOf = (text) => /^\s*static hydrationOptional = true;$/m.test(text);
const tagOf = (text) => /customElements\.define\(\s*['"]([^'"]+)['"]/.exec(text)?.[1];
const saidOf = (text) => {
  const list = /^\s*static dependencies = \[([^\]]*)\];/m.exec(text)?.[1];
  if (list === undefined) return null;
  const names = [...list.matchAll(/(['"])([^'"]+)\1/g)].map(([, , name]) => name);
  /** A list that is read as empty and isn't would be measured with nothing wired. */
  if (names.length !== list.split(',').filter((each) => each.trim() !== '').length) throw new Error(`its dependencies can't be read, names in quotes with commas between: [${list}]`);
  return names;
};
const manifestAttributes = (file, tag) => {
  const found = [join(dirname(file), 'custom-elements.json'), join(dirname(dirname(file)), 'custom-elements.json')].filter((each) => existsSync(each));
  return found.flatMap((each) => JSON.parse(readFileSync(each, 'utf8')).modules.flatMap(({ declarations = [] }) => declarations.filter(({ tagName }) => tagName === tag).flatMap(({ attributes = [] }) => attributes.map(({ name }) => name))));
};
/** The other components of ours whose script names the tag: one that calls it, or reads it, may need more of it than a page does. A mark (`data-vera-card`) and a drawn `<vera-card>` are neither. */
const callersOf = (tag) => {
  const own = `packages/components/${tag.replace(/^vera-/, '')}/`;
  const names = new RegExp(`(?<![\\w<-])${tag}(?![\\w-])`);
  return packageFiles('src/**/*.ts')
    .filter((each) => !each.startsWith(own) && !/(?:demo|surface)[^/]*\.ts$/.test(each))
    .filter((each) => names.test(withoutComments(readFileSync(join(ROOT, each), 'utf8'), each)));
};

/** What `wire` is given for a package of the page's, and the ones the component's own import is enough for. */
const WIRES = { '@verajs/renderer': 'renderer', '@verajs/renderer/keyed': 'lists', '@verajs/renderer/slots': 'slots', '@verajs/styles': 'styles' };
const IMPORTED = new Set(['@verajs/core', '@verajs/renderer/spread']);
const wiring = (packages) => {
  const unknown = packages.filter((name) => !(name in WIRES) && !IMPORTED.has(name));
  if (unknown.length > 0) throw new Error(`how a page wires ${unknown.join(', ')} is not known here: say it in WIRES`);
  const wired = packages.filter((name) => name in WIRES);
  return wired.length === 0 ? '' : `import { wire } from '@verajs/core';\n${wired.map((name) => `import { ${WIRES[name]} } from '${name}';\n`).join('')}wire([${wired.map((name) => WIRES[name]).join(', ')}]);\n`;
};

/** Ours, by tag: a state may hold another component's. */
const kits = new Map(manifests.filter(([, { exports }]) => exports?.['./kit']).map(([dir, { exports }]) => join(ROOT, dir, exports['./kit'])).map((file) => [tagOf(readFileSync(file, 'utf8')), file]));
const DIR = join(ROOT, `node_modules/.component-dependencies-${process.pid}`);
mkdirSync(DIR, { recursive: true });
const tagsIn = (markup) => [...new Set([...markup.matchAll(/<([a-z][\w]*-[\w-]+)/g)].map(([, tag]) => tag))].filter((tag) => kits.has(tag));

/** A state drawn by the server: a page component around it, whose tags the server draws in their turn. */
let count = 0;
const drawn = async (markup, components) => {
  /** A name stands in the registry for good. */
  const page = `measured-page-${++count}`;
  const file = join(DIR, `state-${process.pid}-${count}.mjs`);
  const text = JSON.stringify(markup);
  writeFileSync(file, `${components.map((each) => `import ${JSON.stringify(pathToFileURL(each).href)};\n`).join('')}import { define, html } from '@verajs/core';
const strings = Object.assign([${text}], { raw: [${text}] });
export class Page extends define({ tag: '${page}', shadow: false }, () => () => html(strings)) {}
if (!customElements.get('${page}')) customElements.define('${page}', Page);
`);
  const { html, styles } = await renderToStringAsync(pathToFileURL(file), { tag: page });
  return { html: html.replace(/^\s*<measured-page-\d+[^>]*>|<\/measured-page-\d+>\s*$/g, ''), styles: styles.replaceAll(page, '#stage') };
};

const pages = new Map();
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer((request, response) => {
  const path = decodeURIComponent(request.url.split('?')[0]);
  const page = pages.get(path);
  if (page !== undefined) {
    response.setHeader('content-type', extname(path) === '.js' ? 'text/javascript' : 'text/html; charset=utf-8');
    response.end(page);
    return;
  }
  const file = join(ROOT, path);
  if (!existsSync(file) || extname(file) === '') {
    response.statusCode = 404;
    response.end();
    return;
  }
  response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  response.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const at = `http://127.0.0.1:${server.address().port}`;

/** In the page, before any script of its own: each listener for something a visitor does that a file of the page's adds. Playwright adds some of its own, from no file. */
const hear = () => {
  const VISITOR = /^(?:click|dblclick|auxclick|contextmenu|key|pointer|mouse|touch|wheel|scroll|focus|blur|input|beforeinput|change|submit|reset|formdata|invalid|drag|drop|paste|copy|cut|toggle|beforetoggle|cancel|close|select|composition|resize|gotpointercapture|lostpointercapture|visibilitychange|pagehide|popstate|hashchange)/;
  window.heard = new Set();
  Error.stackTraceLimit = 50;
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, ...rest) {
    if (VISITOR.test(type) && !(this instanceof MediaQueryList) && new Error().stack.includes(`${location.origin}/`)) window.heard.add(`${type} on ${this === window ? 'window' : this === document ? 'document' : (this.localName ?? this.constructor.name)}`);
    return add.call(this, type, ...rest);
  };
};
/**
 * In the page: every computed value, text and field of each node that is shown, and what a form would send. As a digest of two numbers and a count, taken over all of it, for a
 * component has some hundred thousand values and most steps change none; whole for a step where two digests differ.
 */
const read = (isWhole) => {
  const all = [];
  let [one, two, count] = [0x811c9dc5, 0x9e3779b9, 0];
  const add = (text) => {
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      one = Math.imul(one ^ code, 0x01000193);
      two = Math.imul(two + code, 0x5bd1e995) ^ (two >>> 15);
    }
    one = Math.imul(one ^ 0xffff, 0x01000193);
    two = Math.imul(two + 0xffff, 0x5bd1e995) ^ (two >>> 15);
  };
  const out = {
    push: ([name, value]) => {
      count++;
      if (isWhole) return all.push([name, value]);
      add(name);
      add(value);
    },
  };
  /** One that a script plays runs by the browser's own time, which the page's clock doesn't hold: read where it ends. One without an end is taken off. */
  for (const each of document.getAnimations()) {
    try {
      each.finish();
    } catch {
      each.cancel();
    }
  }
  const walk = (node, over) => {
    if (/^(?:script|style|template)$/.test(node.localName)) return;
    const here = `${over}/${node.localName}`;
    if (getComputedStyle(node).display === 'none') {
      out.push([`${here} display`, 'none']);
      return;
    }
    for (const part of ['', '::before', '::after']) {
      const style = getComputedStyle(node, part || null);
      if (part && /^(?:none|normal)$/.test(style.content)) continue;
      for (const name of style) if (!name.startsWith('--')) out.push([`${here}${part} ${name}`, style.getPropertyValue(name)]);
    }
    for (const child of node.childNodes) if (child.nodeType === 3 && child.data.trim()) out.push([`${here} text`, child.data.replace(/\s+/g, ' ').trim()]);
    if ('value' in node && node.localName !== 'li') out.push([`${here} value`, String(node.value)]);
    for (const child of (node.shadowRoot ?? node).children) walk(child, here);
  };
  for (const node of document.querySelector('#stage').children) walk(node, '');
  out.push(['form data', JSON.stringify([...new FormData(document.querySelector('form'))].map(([name, value]) => [name, String(value)]))]);
  return isWhole ? all : `${one} ${two} ${count}`;
};
/** The first place where the two part, or null. */
const apart = (said, full) => {
  for (let i = 0; i < Math.max(said.length, full.length); i++) {
    const [one, two] = [said[i], full[i]];
    if (one?.[0] === two?.[0] && one?.[1] === two?.[1]) continue;
    const show = (pair) => (pair === undefined ? 'nothing' : `${pair[0].slice(-90)}: ${pair[1].slice(0, 60)}`);
    return `with everything ${show(two)}; as said ${show(one)}`;
  }
  return null;
};

const CONTROLS = '#stage :is(button,input,select,textarea,a[href],summary,[tabindex],[title])';
const STILL = '*,::before,::after{transition:none!important;animation:none!important;caret-color:transparent!important}';
const EVERYTHING = Object.keys(WIRES);
/** The controls of a state that are pressed, one after the other. */
const PRESSED = 10;
/** How often two pages that differ are read again, a tenth of a second apart. */
const SETTLES = 20;

/** Why `packages` isn't enough for the component at `file` in `markup`, or null. */
const shortIn = async (browser, { file, tag }, packages, markup) => {
  const isWithout = packages.length === 0;
  const components = [file, ...tagsIn(markup).filter((each) => each !== tag).map((each) => kits.get(each))];
  const paths = components.map((each, i) => {
    pages.set(`/component-${i}.js`, readFileSync(each, 'utf8'));
    return `/component-${i}.js`;
  });
  const wrapped = (inside) => (/<form[\s>]/.test(markup) ? inside : `<form>${inside}</form>`);
  const page = (inside, head) => `<!doctype html><html lang="en"><head><meta name="color-scheme" content="light dark"><style>${STILL}</style><script type="importmap">${JSON.stringify({ imports })}</script>${head}</head><body><div style="height:20px"></div>${wrapped(`<div id="stage">${inside}</div>`)}</body></html>`;
  const live = (names) => page(markup, `<script type="module" src="/wiring-${names === EVERYTHING ? 'all' : 'said'}.js"></script>`);
  const script = (names) => `${wiring(names)}${paths.map((path) => `await import('${path}');\n`).join('')}window.isReady = true;`;
  pages.set('/wiring-all.js', script(EVERYTHING));
  pages.set('/wiring-said.js', script(packages));
  if (isWithout) {
    const { html, styles } = await drawn(markup, components);
    pages.set('/said', page(html, `<style>${styles}</style>`));
  } else pages.set('/said', live(packages));
  pages.set('/all', live(EVERYTHING));

  const context = await browser.newContext({ locale: 'de-DE', timezoneId: 'Asia/Tokyo', viewport: { width: 900, height: 700 } });
  try {
    const errors = [];
    const open = async (path, isLive) => {
      const opened = await context.newPage();
      opened.on('pageerror', ({ message }) => errors.push(`${path.slice(1)}: ${message}`));
      await opened.clock.install({ time: Date.now() + 26 * 36e5 });
      if (isLive) await opened.addInitScript(hear);
      await opened.goto(at + path);
      if (isLive) await opened.waitForFunction(() => window.isReady === true, null, { polling: 50, timeout: 20000 }).catch(() => errors.push(`${path.slice(1)}: its script did not end`));
      await opened.clock.runFor(1500);
      await opened.evaluate(() => addEventListener('submit', (event) => event.preventDefault()));
      return opened;
    };
    const two = [await open('/said', !isWithout), await open('/all', true)];
    const after = async (what, act = async () => {}) => {
      const [said, full] = await Promise.all(
        two.map(async (each) => {
          await act(each);
          await each.clock.runFor(300);
          return each.evaluate(read, false);
        }),
      );
      if (said === full) return null;
      /** A scroll and what watches it go by the browser's own frames, which the page's clock doesn't hold: what the packages or the script are missed for stays apart. */
      for (let i = 0; i < SETTLES; i++) {
        await new Promise((done) => setTimeout(done, 100));
        const [one, other] = await Promise.all(two.map((each) => each.clock.runFor(20).then(() => each.evaluate(read, false))));
        if (one === other) return null;
      }
      const whole = await Promise.all(two.map((each) => each.evaluate(read, true)));
      return `${what}: ${apart(...whole) ?? 'they do not come to rest'}`;
    };
    const aloud = await Promise.all(two.map((each) => each.locator('#stage').ariaSnapshot()));
    const size = (width) => (each) => each.setViewportSize({ width, height: 700 });
    const scheme = (colorScheme) => (each) => each.emulateMedia({ colorScheme });
    const steps = [['at rest'], ['narrow', size(340)], ['wide', size(1300)], ['dark', scheme('dark')], ['light again', scheme('light')], ['two minutes later', (each) => each.clock.runFor(120000)]];
    for (const step of steps) {
      const why = await after(...step);
      if (why !== null) return why;
      if (errors.length > 0) return `an error: ${errors[0].slice(0, 160)}`;
      if (step[0] === 'at rest' && aloud[0] !== aloud[1]) return `read aloud: with everything ${JSON.stringify(aloud[1].slice(0, 120))}; as said ${JSON.stringify(aloud[0].slice(0, 120))}`;
    }
    if (isWithout) {
      const heard = await two[1].evaluate(() => [...window.heard]);
      if (heard.length > 0) return `its script listens for ${heard.slice(0, 4).join(', ')}`;
    }
    const controls = await two[1].locator(CONTROLS).count();
    if (isWithout && controls > PRESSED) return `${controls} controls, and ${PRESSED} are pressed: give it a state with fewer`;
    for (let i = 0; i < Math.min(controls, PRESSED); i++) {
      /** One that can't be pressed can't be in either. */
      const on = (act) => async (each) => act(each.locator(CONTROLS).nth(i)).catch(() => {});
      const key = (name) => (each) => each.keyboard.press(name);
      const presses = [['hover', on((one) => one.hover({ timeout: 500, force: true }))], ['focus', on((one) => one.focus({ timeout: 500 }))], ['click', on((one) => one.click({ timeout: 500, force: true }))], ['ArrowDown', key('ArrowDown')], ['Escape', key('Escape')]];
      for (const [what, act] of presses) {
        const why = await after(`${what} on control ${i + 1}`, act);
        if (why !== null) return why;
      }
    }
    return errors.length > 0 ? `an error: ${errors[0].slice(0, 160)}` : null;
  } finally {
    await context.close();
  }
};

/** The states, and each with an image once more with the image missing. */
const withMissing = (states) => [...states, ...states.filter((each) => /<img\b/.test(each)).map((each) => each.replace(/(<img\b[^>]*?\ssrc=)(?:"[^"]*"|'[^']*')/g, '$1"/missing.png"'))];
const seenIn = (states, tag) => new Set(states.flatMap((state) => [...state.matchAll(new RegExp(`<${tag}((?:\\s+[^\\s=>/]+(?:=(?:"[^"]*"|'[^']*'|[^\\s"'>]+))?)*)`, 'g'))].flatMap(([, attributes]) => [...attributes.matchAll(/([^\s=]+)(?:=(?:"[^"]*"|'[^']*'|[^\s"'>]+))?/g)].map(([, name]) => name))));

/** Why `packages` isn't enough for a component, in any state and engine; null where it is. None of them is the other question: drawn by a server, with no script at all. */
const short = async (component, packages, browsers) => {
  const { file, tag, states } = component;
  if (states.length === 0) return 'no state with its tag was given';
  /** Said last: a tag that needs its script in what was seen needs it, whatever nobody wrote a state for. */
  const open = [];
  if (packages.length === 0) {
    const text = readFileSync(file, 'utf8');
    const declared = /attributes: \[([^\]]*)\]/.exec(text)?.[1].match(/[\w-]+/g) ?? [];
    const unseen = [...new Set([...declared, ...manifestAttributes(file, tag)])].filter((name) => !seenIn(states, tag).has(name));
    if (unseen.length > 0) open.push(`in no state: ${unseen.join(', ')}`);
    const callers = callersOf(tag);
    if (callers.length > 0) open.push(`named by the script of ${callers.join(', ')}`);
  }
  for (const [engine, browser] of browsers)
    for (const [i, markup] of withMissing(states).entries()) {
      const why = await shortIn(browser, component, packages, markup).catch((error) => String(error.message).slice(0, 200));
      if (why !== null) return `${engine}, state ${i + 1}, ${why}`;
    }
  return open.length === 0 ? null : `the same with no script in every state, but ${open.join('; ')}`;
};

/** Three files that lie, and one whose attribute nobody wrote: each has to be seen, for its own reason. With no package the file claims hydrationOptional, over a list as any file has one. */
const PLANTS = [
  ['planted-click', [], "host.addEventListener('click', () => host.toggleAttribute('hidden'));", /listens for click/],
  ['planted-late', [], "if (!isServer()) effect(() => { host.firstElementChild.textContent = 'later'; });", /at rest: .*later/],
  ['planted-short', ['@verajs/core'], 'return () => html`<b>drawn</b>`;', /at rest: /],
  ['planted-unseen', [], '', /in no state: tone/, "attributes: ['tone'], "],
].map(([tag, packages, setup, reason, options = '']) => {
  const file = join(DIR, `${tag}.mjs`);
  writeFileSync(file, `import { define, effect, html, isServer } from '@verajs/core';
class Planted extends define({ tag: '${tag}', ${options}foreignNodes: 'preserve', shadow: false, register: false }, (host) => { void [effect, html, isServer]; ${setup} }) {
  static dependencies = [${(packages.length === 0 ? ['@verajs/core'] : packages).map((name) => `'${name}'`)}];${packages.length === 0 ? '\n  static hydrationOptional = true;' : ''}
}
if (!customElements.get('${tag}')) customElements.define('${tag}', Planted);
`);
  return { component: { file, tag, states: [`<${tag}><p>a</p></${tag}>`] }, packages, reason };
});

const statesOf = async () => {
  const tags = { ...LOOK_STATES, ...MARKED_STATES };
  const demos = new Map((await demoMarkups(ROOT)).map(({ name, states }) => [name, states]));
  return (tag) => {
    const name = tag.replace(/^vera-/, '');
    const states = name in tags ? tags[name].map(([, own]) => own) : (demos.get(name) ?? []);
    return states.filter((state) => state.includes(`<${tag}`) && !state.includes('data-vera-look="none"'));
  };
};

const began = Date.now();
const seconds = (from) => `${((Date.now() - from) / 1000).toFixed(0)} s`;
let failed = 0;
/** What WITHOUT_SCRIPT holds for the tags that read the same with no script. */
const without = [];
const browsers = [];
try {
  for (const engine of ENGINES) browsers.push([engine, await playwright[engine].launch()]);
  /** In each engine: what is heard goes by the text of a stack, which each writes its own way. */
  for (const browser of browsers) for (const { component, packages, reason } of PLANTS) {
    const why = await short(component, packages, [browser]);
    if (why === null || !reason.test(why)) throw new Error(`CONTROL, ${browser[0]}: ${component.tag} says ${JSON.stringify(packages)}, which is not enough, and it read ${why ?? 'enough'}`);
  }
  const given = arg('states');
  const states = given === undefined ? await statesOf() : () => readFileSync(given, 'utf8').split('<!-- state -->').map((each) => each.trim());
  const components = (files.length > 0 ? files : [...kits.values()]).map((file) => {
    const text = readFileSync(file, 'utf8');
    const tag = tagOf(text);
    if (tag === undefined) throw new Error(`${basename(file)}: no customElements.define with a tag`);
    return { file, tag, said: saidOf(text), claims: claimsOf(text), states: states(tag) };
  });
  for (const component of components) {
    const { tag, said, claims } = component;
    const whole = all || files.length > 0;
    if (!claims && !whole) continue;
    const from = Date.now();
    /** A list of none would be read as the other question. It is never ours, and somebody's own is told so. */
    const why = said === null ? 'it says nothing' : said.length === 0 ? 'its list is empty: name what the file imports of the page, and say hydrationOptional where no script is needed' : await short(component, said, browsers);
    const none = await short(component, [], browsers);
    if (why !== null || (claims && none !== null)) failed++;
    if (none === null) without.push(`  ['${tag}', '${await codeHash(readFileSync(component.file, 'utf8'), dirname(component.file))}'],`);
    const list = why === null ? 'enough' : 'SHORT ';
    const optional = claims ? (none === null ? 'hydrationOptional holds' : `hydrationOptional DOES NOT HOLD: ${none}`) : none === null ? 'NO SCRIPT WOULD DO' : `no script would not: ${none}`;
    console.log(`${list} ${tag} ${JSON.stringify(said)}${why === null ? '' : `: ${why}`}; ${optional} (${component.states.length} states, ${seconds(from)})`);
  }
} finally {
  for (const [, browser] of browsers) await browser.close();
  server.close();
  rmSync(DIR, { recursive: true, force: true });
}
if (without.length > 0) console.log(`WITHOUT_SCRIPT, of component-dependencies.mjs:\n${without.join('\n')}`);
console.log(`${failed} short, ${PLANTS.length} planted ones seen, ${ENGINES.join(', ')}, ${seconds(began)}`);
process.exitCode = failed > 0 ? 1 : 0;
