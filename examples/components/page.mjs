/**
 * **The components page, built from the repo as it stands**: one section per component package that has a
 * `src/<folder>/demo.ts` (its `ComponentDemo`: what to try and each state it ships with, as markup), led by the
 * description its `surface.ts` declares, and an import map to the production bundles those sections run, found by
 * following each bundle's own bare imports from the package's `exports`. A state marked `framed` (one that takes over
 * its page, a modal open at load) runs in a frame of its own, as does a state that `wires` modules of its own (wiring
 * is page-wide); its Code panel shows the wiring above the markup. `scripts/build-components-page.mjs` writes it to
 * `index.html` (and `--check`s it in the gate). A state's `script` is run once the components are defined, with `root`, its own preview, in reach.
 *
 *   import { componentsPage } from './page.mjs';
 *   const html = await componentsPage(repoRoot);   // throws naming any bundle that is not built
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const titled = (name) => name.replace(/(^|-)([a-z])/g, (_, dash, c) => (dash ? ' ' : '') + c.toUpperCase());

/**
 * A bare specifier in a bundle of ours: imported, exported from, or loaded later (the editors' `./live`). Scoped
 * (`@codemirror/state`) or not (`prosemirror-model`, which the rich-text editor imports); `from` takes no parenthesis,
 * so a minified `Array.from("…")` is not read as one.
 */
const IMPORTED = /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](@[a-z][\w-]*\/[^"']+|[a-z][\w.-]*(?:\/[^"']+)?)["']/g;

/** Every package directory, by its npm name, relative to the repo root. */
const packageDirs = (root) => {
  const dirs = new Map();
  for (const group of ['', 'components/']) {
    const base = join(root, 'packages', group);
    for (const name of readdirSync(base)) {
      const file = join(base, name, 'package.json');
      if (existsSync(file)) dirs.set(JSON.parse(readFileSync(file, 'utf8')).name, `packages/${group}${name}`);
    }
  }
  return dirs;
};

/** A package of someone else's that a bundle imports (CodeMirror, for the editors): its module as `npm install` left it, and what it depends on. */
const installed = (root, name) => {
  const dir = `node_modules/${name}`;
  if (name.startsWith('@ver') || !existsSync(join(root, dir, 'package.json'))) throw new Error(`no package ${name} in this repo, or installed`);
  const { exports, dependencies = {} } = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
  /** `{ import }`, or under subpaths (`{ '.': { import }, './style/…': … }`, as prosemirror-view has it). */
  const entry = exports?.['.'] ?? exports;
  if (typeof entry?.import !== 'string') throw new Error(`${name}: its exports name no one \`import\` module to map`);
  return { path: `${dir}/${entry.import.replace(/^\.\//, '')}`, needs: Object.keys(dependencies) };
};

/** A bare specifier's production file, `exports[…].default`, as a repo-relative path; null when it is not exported. */
const resolver = (root, dirs) => (specifier) => {
  const [scope, name, ...rest] = specifier.split('/');
  const dir = dirs.get(`${scope}/${name}`);
  if (dir === undefined) throw new Error(`no package ${scope}/${name} in this repo`);
  const entry = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')).exports[rest.length ? `./${rest.join('/')}` : '.'];
  if (entry === undefined) return null;
  const path = `${dir}/${(typeof entry === 'string' ? entry : entry.default).replace(/^\.\//, '')}`;
  if (!existsSync(join(root, path))) throw new Error(`${specifier} → ${path} is not built: run npm run build first`);
  return path;
};

/**
 * **Every module that loading `specifiers` leads to**, by name, each with its production file as a path from the repo root:
 * what an import map has to hold. It follows each bundle's own bare imports. The docs site builds its map with it too.
 */
export const modulesOf = (root, specifiers) => {
  const dirs = packageDirs(root);
  const resolve = resolver(root, dirs);
  const modules = {};
  const queue = [...specifiers];
  while (queue.length > 0) {
    const specifier = queue.shift();
    if (modules[specifier]) continue;
    if (!dirs.has(specifier.split('/', 2).join('/'))) {
      const { path, needs } = installed(root, specifier);
      modules[specifier] = path;
      queue.push(...needs);
      continue;
    }
    const path = resolve(specifier);
    if (path === null) throw new Error(`${specifier} is imported and not exported`);
    modules[specifier] = path;
    for (const [, next] of readFileSync(join(root, path), 'utf8').matchAll(IMPORTED)) queue.push(next);
  }
  return modules;
};

/** A component's source module that exports one value (`demo.ts`, `surface.ts`), read by Node with its types stripped. */
const sourceValue = async (dir, file) =>
  existsSync(join(dir, file)) ? Object.values(await import(pathToFileURL(join(dir, file)).href))[0] : null;

/**
 * Every component with a demo, in name order, with its surface (for the description the page leads with): one per
 * `src/<folder>/demo.ts`, so a package of two tags would show both (none has two today: the switch, once checkbox's
 * second tag, is its own package).
 * `name` is the package, `id` the section (the package's name, or its folder where it has several).
 */
export const componentDemos = async (root) => {
  const demos = [];
  const base = join(root, 'packages', 'components');
  for (const name of readdirSync(base).sort()) {
    const src = join(base, name, 'src');
    if (!existsSync(src)) continue;
    /** Sorted: readdir's order is the filesystem's (alphabetical on NTFS, not on ext4), and the page is checked in. */
    const folders = readdirSync(src)
      .filter((entry) => existsSync(join(src, entry, 'demo.ts')))
      .sort();
    for (const folder of folders) {
      const dir = join(src, folder);
      demos.push({ name, id: folders.length > 1 ? folder : name, demo: await sourceValue(dir, 'demo.ts'), surface: await sourceValue(dir, 'surface.ts') });
    }
  }
  return demos;
};

/** The page's own wiring, the same in the page and in every frame: what a page using every component wires. */
const WIRING =
  "const{wire}=await import('@verajs/core');const{renderer}=await import('@verajs/renderer');" +
  "const{lists}=await import('@verajs/renderer/keyed');const{slots}=await import('@verajs/renderer/slots');" +
  "const{styles}=await import('@verajs/styles');wire([renderer,lists,slots,styles]);";

/** The packages a piece of markup uses, each tag found through `packageOf` (a package's second tag is not its name). */
const usedIn = (markup, packageOf) => [...new Set([...markup.matchAll(/<(vera-[a-z-]+)/g)].map((match) => packageOf[match[1]] ?? match[1].slice(5)))];

/** A state's own modules, wired after the page's and before its components load (a module wired later misses them). */
const wiresOf = (wires = []) =>
  wires.map(({ from, name }, i) => `const{${name}:w${i}}=await import(${JSON.stringify(from)});wire([w${i}]);`).join('');

/** A state's script as text in the page, which `RUN` makes a module: written as one, it would run, and its imports register, before the page's wiring. */
const scriptOf = (id, script) => {
  if (script === undefined) return '';
  if (/<\/script|\bdocument\.querySelector/i.test(script)) throw new Error(`${id}: a demo's script asks \`root\`, never the document, and holds no closing script tag`);
  return `<script type="text/plain" data-example="${escape(id)}">${script}</script>`;
};
const RUN =
  "for(const each of document.querySelectorAll('script[data-example]')){const made=document.createElement('script');made.type='module';" +
  "made.textContent='const root=document.querySelector(\\'[data-root=\"'+each.dataset.example+'\"]\\');\\n'+each.textContent;document.head.append(made);}";

/** What an author writes to wire a state's modules, shown above its markup in the Code panel. */
const wiringCode = (wires = []) =>
  wires.map(({ from, name }) => `import { ${name} } from '${from}';\nwire([${name}]);`).join('\n');

/**
 * A framed state's document: the page's import map and wiring, the state's own modules, the state's markup, and only
 * the components it uses. The page's script hands it the theme (color scheme, accent, radius) when it loads and on
 * every change. `own` is the package of a component with no element, which no tag in the markup names.
 */
const frameDoc = (imports, packageOf, { markup, wires, script }, own) =>
  '<!DOCTYPE html><html><head><meta charset="utf-8">' +
  '<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.5 system-ui,sans-serif}</style>' +
  `<script type="importmap">${JSON.stringify({ imports })}</script></head><body data-root="frame">${markup}${scriptOf('frame', script)}` +
  `<script type="module">${WIRING}${wiresOf(wires)}${[...own, ...usedIn(markup, packageOf)].map((name) => `await import('@vera-components/${name}');`).join('')}${script === undefined ? '' : RUN}</script></body></html>`;

const card = (imports, packageOf, id, own) => (state, index) => {
  /** Wiring is page-wide: a state that wires its own modules is framed, so the rest of the page keeps its wiring. */
  const framed = state.framed || (state.wires?.length ?? 0) > 0;
  const preview = framed ? `<iframe class="frame" title="${escape(state.title)}" srcdoc="${escape(frameDoc(imports, packageOf, state, own))}"></iframe>` : state.markup;
  const wide = framed || state.markup.length > 220 ? ' wide' : '';
  const scripted = !framed && state.script !== undefined ? `${id}-${index + 1}` : null;
  const code = [state.wires?.length ? wiringCode(state.wires) : '', state.markup, state.script ?? ''].filter(Boolean).join('\n\n');
  return [
    `      <article class="card${wide}">`,
    `        <div class="preview"${scripted === null ? '' : ` data-root="${scripted}"`}>${preview}</div>${scripted === null ? '' : scriptOf(scripted, state.script)}`,
    `        <footer>`,
    `          <h3>${escape(state.title)}</h3>${state.note ? `<p>${escape(state.note)}</p>` : ''}`,
    `          <details class="code"><summary>Code</summary><button type="button" class="copy" data-copy>Copy</button><pre><code>${escape(code)}</code></pre></details>`,
    `        </footer>`,
    `      </article>`,
  ].join('\n');
};

const plate = (imports, packageOf) => ({ name, id, demo, surface }) => {
  /** A component with no element has no tag to wait for, and its plate says so to whoever does. */
  const attribute = surface !== null && surface.tag === undefined;
  const reach = demo.interactive?.length
    ? `\n      <p class="try"><strong>Reached by doing</strong> ${demo.interactive.map((i) => `${escape(i.part)} (${escape(i.how)})`).join('; ')}.</p>`
    : '';
  return [
    `  <section class="plate" id="${id}"${attribute ? ' data-kind="attribute"' : ''}>`,
    `    <header class="plate-head">`,
    `      <div class="title-row"><h2>${escape(titled(id))}</h2><span class="pill" data-size="@vera-components/${name}">gzip …</span></div>`,
    `      <p class="lede">${escape(surface?.description ?? '')}</p>`,
    `      <p class="try"><strong>Try it</strong> ${escape(demo.ask)}</p>${reach}`,
    `      <code class="install">npm i @vera-components/${name}</code>`,
    `    </header>`,
    `    <div class="grid">`,
    demo.states.map(card(imports, packageOf, id, attribute ? [name] : [])).join('\n'),
    `    </div>`,
    `  </section>`,
  ].join('\n');
};

const navItem = ({ id }) => `<a href="#${id}">${escape(titled(id))}</a>`;

/** The page's HTML, its import map and sheets addressed from the repo root (`/packages/…`), as the server serves it. */
export const componentsPage = async (root) => {
  const demos = await componentDemos(root);
  if (demos.length === 0) throw new Error('no component has a demo.ts: nothing to show');
  const dirs = packageDirs(root);
  const resolve = resolver(root, dirs);
  /** Each tag's package, from the surfaces: the page and every frame import packages, not tags. */
  const packageOf = Object.fromEntries(demos.filter(({ surface }) => surface?.tag).map(({ name, surface }) => [surface.tag, name]));
  const packages = [...new Set(demos.map(({ name }) => name))];
  /** Every module a state wires is mapped too: no import of a component's main entry leads to it. */
  const wired = demos.flatMap(({ demo }) => demo.states.flatMap((state) => (state.wires ?? []).map(({ from }) => from)));
  /** And what a state's script imports. */
  const scripted = demos.flatMap(({ demo }) => demo.states.flatMap((state) => [...(state.script ?? '').matchAll(IMPORTED)].map(([, from]) => from)));
  const modules = modulesOf(root, ['@verajs/core', '@verajs/renderer', '@verajs/renderer/keyed', '@verajs/renderer/slots', '@verajs/styles', ...packages.map((name) => `@vera-components/${name}`), ...wired, ...scripted]);
  const imports = Object.fromEntries(Object.entries(modules).map(([name, path]) => [name, `/${path}`]));
  /** A component's pre-upgrade sheet, where it ships one, so a state looks right before its script runs. */
  const sheets = packages
    .map((name) => resolve(`@vera-components/${name}/preupgrade.css`))
    .filter((path) => path !== null)
    .map((path) => `<link rel="stylesheet" href="/${path}">`);
  const template = readFileSync(join(import.meta.dirname, 'template.html'), 'utf8');
  return template
    .replace('<!--GENERATED-->', () => "<!-- Generated from template.html and each package's demo.ts by scripts/build-components-page.mjs: edit those, then run it. -->")
    .replace('<!--IMPORTMAP-->', () => `${sheets.join('\n')}\n<script type="importmap">${JSON.stringify({ imports }, null, 1)}</script>`)
    .replace('<!--NAV-->', () => demos.map(navItem).join(''))
    .replace('<!--COUNT-->', () => String(demos.length))
    .replace('<!--FIRST-->', () => demos[0].id)
    .replace('<!--PLATES-->', () => demos.map(plate(imports, packageOf)).join('\n\n'))
    .replace('/*WIRING*/', () => WIRING)
    .replace('/*SCRIPTS*/', () => RUN)
    .replace('/*COMPONENTS*/[]', () => JSON.stringify(packages));
};
