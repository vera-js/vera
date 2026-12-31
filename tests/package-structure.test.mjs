/**
 * **Every component package, and every hook entry, is complete: present everywhere it must be, and shaped as the design says.**
 *
 * A package that is missing from one place does not fail loudly: a build edge nobody declared, a recipe nothing runs, a
 * specifier nothing resolves. CLAUDE.md lists six reference forms a RENAME must reach; a NEW package must reach the same
 * places, the other way round. `scripts/new-package.mjs` writes all of them, and this suite holds every package under
 * `packages/components/*` to them, plus the package rules below:
 * - scope and name from the directory; public unless HELD says why not, and 0.x; a LICENSE;
 * - closed `^` peers on core, renderer and styles (D7), and on another component (D8); the one runtime dependency is
 *   `@verajs/hooks`, at a closed `^` range; and the peers and dependencies are exactly what `src/` imports, both
 *   ways (the inlined `shared-*` aside);
 * - its own suite, `tests/<name>-package.test.mjs`, and a README `<!-- recipe -->`; a component renders no `<slot>`
 *   (light DOM, where one does nothing);
 * - a component's `.` entry (built from `src/register.ts`) is the registering one and its only side effect
 *   (`sideEffects` lists exactly its two builds); its `./element` entry (built from `src/index.ts`) exports the options
 *   and setup with no side effect, so a user can define it under their own tag today (the unregistered CLASS waits for
 *   F1); every entry's three conditions resolve into `dist`,
 *   `files` ships `dist`, a component names its `customElements` manifest;
 * - only `src/register.ts` registers, behind the `customElements.get` guard (R3), through core's `define` (Brian,
 *   2026-11-20), and warns `defined-twice` in development when it stands down; importing any entry except `.`
 *   registers nothing;
 * - no entry re-exports another package's API, directly or in two steps (R5);
 * - an attribute (`"vera": { "kind": "attribute" }`, under `packages/components`) is a component with no element: one `.`
 *   entry, its side effect adopting the sheet, `adopt(root)` exported, its surface (`AttributeSurface`) and the `components.json` made of it, and no tag, manifest or register.ts. Another
 *   entry that installs itself the same way (table's `./resize`) is declared: `"installs": ["./resize"]` beside the kind.
 *
 * The rules are one pure function, so the suite proves itself on synthetic packages, each missing exactly one thing
 * (d7's attack, 2026-11-20, added nine): a structure check that finds nothing reports perfect structure.
 *
 * The hooks are one package, `@verajs/hooks` (Brian, 2026-12-12), an entry per hook: each `packages/hooks/src/<name>`
 * has its export, its bundle, its `tests/dist.mjs` and docs-imports rows, its size row and its own suite, and no file of
 * it registers at import (`hookEntryProblems`, below).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { ROOT, packageDirs } from '../scripts/packages.mjs';
import { pathsFor } from '../scripts/tsconfig-paths.mjs';
import { posix } from '../scripts/fs-path.mjs';
import ts from 'typescript';
import { withoutComments } from './source-comments.mjs';
import { scaffold } from '../scripts/new-package.mjs';

/** What a scaffold is made for. */
const VERSIONS = { core: '0.4.1', renderer: '0.3.6' };

/** The `.mjs` registries a new package must appear in, read as code with comments stripped. */
const REGISTRIES = { dist: 'tests/dist.mjs', docsImports: 'tests/docs-imports.test.mjs', docsRecipes: 'tests/docs-recipes.test.mjs', sizes: 'scripts/size-modules.mjs' };

/** Comments that begin a line, block or line (a glob's slash-star inside a string is not one). */
const code = (text) => withoutComments(text);

const FRAMEWORK_PEER = /^@verajs\/(?:core|renderer|styles)$/;
const COMPONENT_PEER = /^@vera-components\/[a-z0-9-]+$|^@(?:codemirror|lezer)\/[a-z0-9-]+$|^prosemirror-[a-z-]+$/;
const PACKAGE = /['"](@(?:verajs|vera-components)\/[^'"]+)['"]/;
/** The one runtime dependency a component may have. */
const HOOKS = '@verajs/hooks';

const CONTROL_FLOW = new Set(['if', 'for', 'while', 'switch', 'catch', 'with']);

/**
 * The module with every function body removed: a brace block opened right after `=>`, or after `name(…)` where `name`
 * is not a control-flow keyword (a function, a method, `function name(…)`), and a one-line arrow's expression body.
 * What is left runs at import (d7's sturdier rule, 2026-11-20: an indented `define(` inside a top-level `if` block is
 * still import-time).
 */
const withoutFunctionBodies = (text) => {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') {
      const head = out.trimEnd();
      let opensFunction = head.endsWith('=>');
      if (!opensFunction && head.endsWith(')')) {
        let depth = 0, j = head.length - 1;
        for (; j >= 0; j--) { if (head[j] === ')') depth++; else if (head[j] === '(' && --depth === 0) break; }
        const name = /([A-Za-z_$][\w$]*)\s*$/.exec(head.slice(0, j))?.[1];
        opensFunction = name !== undefined && !CONTROL_FLOW.has(name);
      }
      if (opensFunction) {
        let depth = 0;
        for (; i < text.length; i++) { if (text[i] === '{') depth++; else if (text[i] === '}' && --depth === 0) break; }
        out += '{}';
        continue;
      }
    }
    out += ch;
  }
  /** A one-line arrow's expression body (`(tag) => define(…)`) runs when called, not at import. */
  return out.replace(/=>\s*(?!\{)[^;\n]*/g, '=> 0');
};

/** Whether a module registers when it is IMPORTED: a `define(` or `customElements.define(` outside every function body. */
const registersAtImport = (body) => /\bcustomElements\.define\(|(?<![.\w])define\(/.test(withoutFunctionBodies(body));

/**
 * **The one exemption mechanism, and it expires itself** (d7, 2026-11-21). Select moved into this layout in Phase 0
 * with its code unchanged (a pure move, proven by its suites passing unchanged), so it breaks the rules its Phase 1
 * rewrite exists to meet. Each row names a rule by its stable code, the reason, and the rewrite step that removes it;
 * the suite asserts every exempted rule STILL fires, so the day a step fixes one, the gate is red until its row goes.
 * The table reads as the rewrite's to-do list.
 */
const UNTIL_REWRITE = {
  '@vera-components/select': {
    'registers-without-define': "form-associated, and core's define gains formAssociated only with F3 — Phase 1: select moves onto define",
    'no-element-entry': 'it ships ./elements (the VeraSelect class) — Phase 1: ./element with defineAs replaces it',
    'side-effects': 'sideEffects lists ./src/index.ts, and . is built from index.ts (which imports register.ts) — Phase 1: . from register.ts',
    slot: 'shadow DOM by default, so it renders <slot>s — Phase 1: the light-only rewrite',
    'r5-reexport': "elements.ts re-exports listbox's SelectOption type — Phase 1: select declares its own option type",
    'no-package-suite': 'the generated suite assumes defineAs and ./element, which select does not have yet; its select-* suites hold it meanwhile — Phase 1: the package suite',
  },
};

/**
 * **0.0.x is an exact pin** (d7, 2026-11-21): a caret on 0.0.x allows only that patch (`^0.0.0` is `>=0.0.0 <0.0.1`), so
 * every patch of a hook would force a bump of everything depending on it, the cascade D7 and D8 exist to prevent.
 * Packages are born at 0.1.0, where `^0.1.0` takes every patch and only a minor (the breaking boundary) cascades.
 */
const versionProblem = (version) =>
  !/^0\./.test(String(version))
    ? ['version', `version ${version} is not 0.x (1.0.0 is the launch)`]
    : /^0\.0\./.test(String(version))
      ? ['version-pinned', `version ${version} is 0.0.x, where every caret range is an exact pin: start at 0.1.0`]
      : undefined;

/** What is wrong with the range a peer or a dependency is named at: it is closed (`^`), and no pin. */
const rangeProblem = (kind, name, range) =>
  !/^\^\d/.test(range)
    ? [`${kind}-range`, `${kind} ${name} has range ${range}, not a closed ^ range (D7)`]
    : /^\^0\.0\./.test(range)
      ? ['range-pinned', `${kind} ${name} has range ${range}: a caret on 0.0.x is an exact pin`]
      : undefined;

/**
 * What a module re-exports from another package, given its code. Types are API too: `export type { X } from` and
 * `export type * from` are re-exports (the type-only form went unseen until select's exemption, which expects this rule
 * to fire, said it did not; 2026-11-21). `@verajs/field-editor` is private and inlined into the two editors, so what they export of it is their own.
 */
const reexports = (body) => {
  const found = [];
  if (/export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+['"]@(?:verajs\/(?!field-editor[/'"])|vera-components\/)/.test(body)) found.push('re-exports another package (R5)');
  /** The two-step form: a binding imported from another package, then exported (a `type` modifier changes nothing). */
  const bare = (binding) => binding.trim().replace(/^type\s+/, '');
  const foreign = new Set();
  for (const match of body.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+(['"][^'"]+['"])/g))
    if (PACKAGE.test(match[2])) for (const binding of match[1].split(',')) foreign.add(bare(binding).split(/\s+as\s+/).pop());
  for (const match of body.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}(?!\s*from)/g))
    for (const binding of match[1].split(',')) if (foreign.has(bare(binding).split(/\s+as\s+/)[0])) found.push(`re-exports ${binding.trim()} from another package in two steps (R5)`);
  return found;
};

/**
 * **The components held back from npm**, by directory, each with its reason. Every other one is public, so a package that is
 * private and not here is an accident: nobody could install it, and nothing else would say so. One listed here that is
 * public is an accident too, or its row has outlived its reason.
 */
const HELD = {
};

/**
 * Every problem with one package, as text.
 *
 * @param {{ dir: string, manifest: Record<string, any>, files: Record<string, string | true> }} pkg
 *   Its directory (`packages/components/select`), its parsed `package.json`, and a map from a path inside it to its text
 *   (`true` for presence only): `LICENSE`, `README.md` and every `src/**` file.
 * @param {{ build: string[], paths: Record<string, string[]>, dist: string, docsImports: string, docsRecipes: string, sizes: string, held: string[] }} regs
 *   The root manifest's build dependencies, tsconfig's `paths`, the `.mjs` registries' code, and the held packages' directories.
 * @returns {string[]}
 */
export const problemsOf = ({ dir, manifest, files }, regs) => {
  const problems = [];
  /** Each problem carries its rule's stable code first (`[slot] …`), which an exemption names (d7, 2026-11-21). */
  const say = (code, message) => problems.push(`[${code}] ${message}`);
  const name = dir.split('/')[2];
  /**
   * **An attribute is a component with no element** (`"vera": { "kind": "attribute" }`): a `data-vera-*` attribute on
   * markup the author writes, with a look and, where it needs one, delegated behavior. It lives with the components and
   * joins their registries, recipe included, and has a surface; it has no tag, manifest, `./element` entry or register.ts, and its
   * `.` entry's side effect is installing itself in the document (its sheet, its listeners), with `adopt` exported for
   * a shadow root. The mark is the only way to be one: a component missing its register.ts is a broken component.
   */
  const attribute = manifest.vera?.kind === 'attribute';
  const element = !attribute;
  /**
   * **An attribute's other installing entries, declared** (`"installs": ["./resize"]` beside the kind): an opt-in part of it,
   * which a page that does not import it carries nothing of. Built from `src/<name>.ts`, each installs itself in the document at
   * import and exports its own `adopt`, as `.` does, so its builds are side effects too; an undeclared one is still red. An element
   * declares its plain form the same way (`"installs": ["./plain"]`): what its tag does, on an element the author writes.
   */
  const installs = Array.isArray(manifest.vera?.installs) ? manifest.vera.installs : [];
  if (new Set(installs).size !== installs.length) say('installs-entry', `vera.installs names an entry twice: ${JSON.stringify(installs)}`);
  for (const entry of new Set(installs))
    if (!/^\.\/[a-z][a-z-]*$/.test(String(entry)) || !/export\s+const\s+adopt\b/.test(code(String(files[`src/${String(entry).slice(2)}.ts`] ?? ''))))
      say('installs-entry', `vera.installs names ${JSON.stringify(entry)}, which is not a ./name entry built from a src/<name>.ts that exports adopt(root)`);
  /**
   * **An element's other registering entries, declared** (`"vera": { "registers": ["./form"] }`): an opt-in entry that
   * defines the same tag another way (tree's `./form`, a form field), built from `src/register-<name>.ts`. Declared,
   * each must resolve into dist, have that source, and be a side effect; an entry that registers and is not declared is
   * still red (registers-at-import), so a second way to define a tag is always a choice written down.
   */
  const registers = element && Array.isArray(manifest.vera?.registers) && Object.keys(manifest.vera).every((key) => key === 'registers' || key === 'installs' || key === 'kit') ? manifest.vera.registers : [];
  /** The components a tag draws or needs beside its own, whose kit files its own imports (`"kit": ["tree"]`). */
  const nests = Array.isArray(manifest.vera?.kit) ? manifest.vera.kit : [];
  if (manifest.vera !== undefined && !attribute && registers.length + installs.length + nests.length === 0)
    say('kind', `package.json's vera is ${JSON.stringify(manifest.vera)}: it marks { "kind": "attribute" } on a package under packages/components, or declares an element's other registering entries ({ "registers": ["./form"] })`);
  const fileOf = (entry) => `src/register-${String(entry).replace(/^\.\//, '')}.ts`;
  const registerFiles = new Set(['src/register.ts', ...registers.map(fileOf)]);
  for (const entry of registers)
    if (!/^\.\/[a-z][a-z-]*$/.test(String(entry)) || typeof files[fileOf(entry)] !== 'string')
      say('registers-entry', `vera.registers names ${JSON.stringify(entry)}, which is not a ./name entry built from ${fileOf(entry)}`);
  if (new Set(registers).size !== registers.length) say('registers-entry', `vera.registers names an entry twice: ${JSON.stringify(registers)}`);
  const own = `@vera-components/${name}`;
  const short = dir.slice('packages/'.length);
  if (manifest.name !== own) say('name', `name is ${manifest.name}, not ${own} (the scope and name follow the directory)`);
  const published = manifest.private !== true;
  const held = regs.held.includes(dir);
  if (!published && !held) say('private', 'private, so npm does not have it: make it public, or say in HELD why it is held back');
  if (published && held) say('held', 'public, and HELD holds it back: delete its row, or make it private');
  if (published && manifest.publishConfig?.access !== 'public') say('access', "public, but publishConfig.access is not 'public' (npm makes a scoped package private by default)");
  const version = versionProblem(manifest.version);
  if (version) say(...version);
  if (!files.LICENSE) say('license', 'no LICENSE');

  for (const [peer, range] of Object.entries(manifest.peerDependencies ?? {})) {
    /* An attribute peers on the framework only: it has no element to compose another component's into. */
    if (!FRAMEWORK_PEER.test(peer) && !(element && COMPONENT_PEER.test(peer)))
      say('peer-kind', `peer ${peer} is not one a${element ? ' component' : 'n attribute'} may have (DESIGN §3.1, D8)`);
    else {
      const problem = rangeProblem('peer', peer, range);
      if (problem) say(...problem);
    }
  }
  for (const [dependency, range] of Object.entries(manifest.dependencies ?? {})) {
    if (dependency !== HOOKS) say('dependency-kind', `runtime dependency ${dependency}: only ${HOOKS} is a dependency (DESIGN §3.1)`);
    else {
      const problem = rangeProblem('dependency', dependency, range);
      if (problem) say(...problem);
    }
  }

  /** The entries: three conditions into dist; a component's `.` builds are exactly the side effects. */
  for (const entry of element ? ['.', './element', ...registers, ...new Set(installs)] : ['.', ...new Set(installs)]) {
    const target = manifest.exports?.[entry];
    if (!target || !['types', 'development', 'default'].every((condition) => String(target[condition] ?? '').startsWith('./dist/')))
      say(entry === './element' ? 'no-element-entry' : 'exports', `exports['${entry}'] does not resolve types, development and default into ./dist`);
  }
  const dot = manifest.exports?.['.'];
  /**
   * An attribute also ships its look as a file (`./<name>.css` → `./dist/<filename>.css`, written from the built bundle
   * by `scripts/attribute-css.mjs`), for a `<link>` that styles the first paint; a bundler drops a CSS import that
   * `sideEffects` does not list, so the file is a side effect too.
   */
  /** An element with `./<name>.css` ships its sheet the same way, written by `scripts/component-css.mjs` from its `src/css.ts`. */
  const linked = element && manifest.exports?.[`./${name}.css`] !== undefined;
  const sheetFile = (attribute || linked) && typeof dot === 'object' && typeof dot?.default === 'string' ? dot.default.replace(/\.min\.js$/, '.css') : undefined;
  /** The component as one readable file, which defines the tag: `scripts/component-kit.mjs` and `component-kit-look.mjs` write it. */
  const kit = manifest.exports?.['./kit'];
  if (kit !== undefined && (kit !== `./kit/${manifest.filename}.js` || !(manifest.files ?? []).includes('kit') || !manifest.peerDependencies?.['@verajs/styles']))
    say('kit', `exports['./kit'] is ${JSON.stringify(kit)}: it is ./kit/${manifest.filename}.js, with kit in files and @verajs/styles a peer`);
  const builds =
    dot && typeof dot === 'object'
      ? [dot.development, dot.default, ...(sheetFile ? [sheetFile] : []), ...(kit === undefined ? [] : [kit]), ...[...new Set([...registers, ...installs])].flatMap((entry) => [manifest.exports?.[entry]?.development, manifest.exports?.[entry]?.default])]
      : [];
  if (!Array.isArray(manifest.sideEffects) || JSON.stringify([...manifest.sideEffects].sort()) !== JSON.stringify([...builds].sort()))
    say('side-effects', `sideEffects is ${JSON.stringify(manifest.sideEffects)}, not exactly ${attribute || linked ? "each installing entry's two builds and the sheet file" : "each registering entry's two builds"} ${JSON.stringify(builds)} (false drops the ${attribute ? 'look' : 'registration'} in production)`);
  if (linked && (manifest.exports[`./${name}.css`] !== sheetFile || typeof files['src/css.ts'] !== 'string'))
    say('element-css', `exports['./${name}.css'] is ${JSON.stringify(manifest.exports[`./${name}.css`])}, not ${JSON.stringify(sheetFile)} written from a src/css.ts`);
  /** With no look a page has to be able to get ours. A plain form may have a sheet, and one that draws nothing has none. */
  if (element && (linked ? !registers.includes('./structure') && !installs.includes('./plain') : registers.includes('./structure'))) say('structure-css', `./structure and ./${name}.css come together: one is there without the other`);
  if (!(manifest.files ?? []).includes('dist')) say('files', "files does not ship dist");
  if (element && typeof manifest.customElements !== 'string') say('custom-elements', 'no customElements manifest named');
  if (attribute) {
    const cssEntry = `./${name}.css`;
    const extra = Object.keys(manifest.exports ?? {}).filter((entry) => entry !== '.' && entry !== cssEntry && entry !== './kit' && !installs.includes(entry));
    if (manifest.exports?.[cssEntry] !== sheetFile)
      say('attribute-css', `exports['${cssEntry}'] is ${JSON.stringify(manifest.exports?.[cssEntry])}, not ${JSON.stringify(sheetFile)}: the look as a file, for a <link> that styles the first paint`);
    const surfaces = Object.keys(files).filter((file) => typeof files[file] === 'string' && /^src\/(?:.+\/)?surface\.ts$/.test(file));
    /** A surface with a tag is an element's: the manifest and the demo check would take it for one. */
    const elementFiles = Object.keys(files).filter((file) => file === 'src/register.ts' || (surfaces.includes(file) && /^\s*tag:|[{,]\s*tag:/m.test(code(files[file]))));
    if (manifest.vera.surface !== 'components.json' || !(manifest.files ?? []).includes('components.json'))
      say('attribute-names', 'vera.surface does not name components.json, or files does not ship it: the names scripts/generate-cem.mjs writes for a tool to read');
    if (surfaces.length === 0) say('attribute-surface', 'no src/<name>/surface.ts declares the names a page can depend on (AttributeSurface)');
    if (extra.length > 0 || manifest.customElements !== undefined || elementFiles.length > 0)
      say('attribute-element', `an attribute has no element, yet it has ${[...extra.map((entry) => `exports['${entry}']`), ...(manifest.customElements !== undefined ? ['customElements'] : []), ...elementFiles].join(', ')}`);
    /** The document gets the look at import; a shadow root only through this call, so it is the attribute's one API. */
    if (!/export\s+const\s+adopt\b/.test(code(String(files['src/index.ts'] ?? '')))) say('attribute-adopt', 'src/index.ts does not export adopt(root), the one way a shadow root gets the look');
  }
  /** A manifest is generated from the surfaces (`scripts/generate-cem.mjs`), so naming one with no surface declares a file nothing writes. */
  if (typeof manifest.customElements === 'string' && !Object.keys(files).some((file) => typeof files[file] === 'string' && /^src\/(?:.+\/)?surface\.ts$/.test(file)))
    say('no-surface', `customElements names ${manifest.customElements}, but no src/**/surface.ts declares a surface for scripts/generate-cem.mjs to generate it from`);

  /** The registries, parsed where they are data. */
  if (manifest.scripts?.build !== undefined && !regs.build.includes(`./${dir}:build`)) say('build-edge', `root package.json's build does not depend on ./${dir}:build`);
  if (!pathsFor(regs.paths, own).some((target) => target.startsWith(`./${dir}/src/`))) say('tsconfig-path', `tsconfig.json paths do not map ${own} into ./${dir}/src`);
  if (!regs.dist.includes(`['${short}',`)) say('dist-entry', `tests/dist.mjs ENTRY has no ['${short}', …] entry`);
  /** The components are read there from their manifests (`tests/component-exports.mjs`), so what is held is that it reads them. */
  if (!regs.docsImports.includes(`'${own}'`) && !regs.docsImports.includes('...Object.fromEntries(COMPONENT_MODULES')) say('docs-imports', `tests/docs-imports.test.mjs does not resolve '${own}'`);
  if (typeof files['README.md'] === 'string' && files['README.md'].includes('<!-- recipe -->') && !regs.docsRecipes.includes(`'${own}'`))
    say('docs-recipes', `README has a recipe, and tests/docs-recipes.test.mjs PACKAGES does not map '${own}'`);

  /** Sources: only register.ts registers; nothing re-exports another package. */
  const sources = Object.entries(files).filter(([file, text]) => file.startsWith('src/') && typeof text === 'string');
  if (!sources.some(([file]) => file === 'src/index.ts')) say('no-index', 'no src/index.ts');
  for (const [file, text] of sources) {
    const body = code(text);
    if (!registerFiles.has(file) && registersAtImport(body))
      say('registers-at-import', `${file} registers at import: only src/register.ts and a declared entry's src/register-<name>.ts may (a define inside an exported function, like defineAs, runs only when called)`);
    for (const what of reexports(body)) say('r5-reexport', `${file} ${what}`);
  }
  /**
   * **Peers and dependencies are exactly what `src/` imports, both ways** (d7, 2026-11-20): a peer nothing imports makes
   * every app install it, and an import with no peer resolves by luck. The private workspace packages (shared-*, components-utils, field-editor) are
   * inlined, so they are neither; what field-editor leaves external is then imported by the package that inlines it. In a
   * published package (no `"private": true`) so is any private workspace package: npm has no such package, so naming one
   * would make it uninstallable. One that takes `html` from core draws, and what it draws is on the page only with a renderer, which
   * the page wires: so its source needs one, though none of it imports it.
   */
  const imported = new Set();
  if (sources.some(([, text]) => /\bimport\s*\{[^}]*\bhtml\b[^}]*\}\s*from\s*['"]@verajs\/core['"]/.test(code(text)))) imported.add('@verajs/renderer');
  /** Its kit file's imports count: they are what a page that takes `./kit` installs. */
  const kitFiles = Object.entries(files).filter(([file]) => file.startsWith('kit/'));
  for (const [, text] of [...sources, ...kitFiles])
    for (const match of code(text).matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](@(?:verajs|vera-components|codemirror|lezer)\/[a-z0-9-]+|prosemirror-[a-z-]+)/g))
      /** Its own lazy entry, by the name an app's bundler reads. */
      if (match[1] === own) continue;
      else if (match[1] === '@verajs/field-editor') for (const peer of regs.fieldEditor ?? []) imported.add(peer);
      else if (!/^@verajs\/(?:shared-|components-utils$)/.test(match[1]) && !(published && regs.private?.has(match[1]))) imported.add(match[1]);
  const peers = Object.keys(manifest.peerDependencies ?? {});
  const dependencies = Object.keys(manifest.dependencies ?? {});
  for (const peer of peers)
    if ((FRAMEWORK_PEER.test(peer) || COMPONENT_PEER.test(peer)) && !imported.has(peer)) say('unimported-peer', `peer ${peer} is not imported by src/ or kit/${peer === '@verajs/renderer' ? ', which takes no html from core' : ''}`);
  for (const dependency of dependencies)
    if (dependency === HOOKS && !imported.has(dependency)) say('unimported-dependency', `dependency ${dependency} is not imported by src/`);
  /**
   * A published package that names a private one does not install (npm has none): it inlines it, or the private package
   * is published first.
   */
  if (published)
    for (const dependency of [...dependencies, ...peers])
      if (regs.private?.has(dependency)) say('private-dependency', `${dependency} is private (not on npm), so a published package cannot name it as a dependency or a peer: inline it, or publish it first`);
  for (const specifier of imported)
    if (!peers.includes(specifier) && !dependencies.includes(specifier)) say('undeclared-import', `src/ ${specifier === '@verajs/renderer' ? 'draws, or imports' : 'imports'} ${specifier}, which is neither a peer nor a dependency`);

  /** Its own suite, and the README recipe the docs suite runs (d7, 2026-11-20). */
  const suite = `${name}-package.test.mjs`;
  if (!regs.tests.includes(suite)) say('no-package-suite', `no tests/${suite}`);
  if (!(typeof files['README.md'] === 'string' && files['README.md'].includes('<!-- recipe -->'))) say('no-recipe', 'README has no recipe');

  if (element) {
    /** Light DOM: a `<slot>` does nothing without a shadow root, so a component that renders one teaches the wrong thing. */
    for (const [file, text] of sources) if (/<slot\b/.test(code(text))) say('slot', `${file} renders a <slot>: components render in light DOM`);
    const register = files['src/register.ts'];
    if (typeof register !== 'string') say('no-register', 'no src/register.ts');
    else {
      const body = code(register);
      if (!/customElements\.get\(/.test(body)) say('r3-guard', 'src/register.ts registers without guarding a taken tag (R3)');
      else if (!/['"]defined-twice['"]/.test(body)) say('r3-silent', 'src/register.ts stands down silently: development warns defined-twice (R3)');
      const viaDefine = /import\s+\{[^}]*\bdefine\b[^}]*\}\s+from\s+['"]@verajs\/core['"]/.test(body) && /(?<![.\w])define\(/.test(body);
      if (!viaDefine) say('registers-without-define', "src/register.ts does not register through core's define (Brian, 2026-11-20)");
    }
  }
  return problems;
};

/**
 * **Every problem with one hook entry, as text** (the hooks are one package, Brian 2026-12-12): its source directory
 * has an index; the package exports it with its three conditions into `./dist/vera-hooks-<name>`; its rollup config
 * builds it; `tests/dist.mjs`, the docs-imports map and (the package being public) the size list name it; it has its
 * own suite; and no file of it registers at import or re-exports another package.
 *
 * @param {string} name The hook (`selectable`)
 * @param {{ manifest: Record<string, any>, rollup: string, files: Record<string, string> }} pkg The package's manifest,
 *   its rollup config's code, and the hook's sources by path under `packages/hooks/src/<name>`
 * @param {{ dist: string, docsImports: string, sizes: string, tests: string[] }} regs
 * @returns {string[]}
 */
export const hookEntryProblems = (name, { manifest, rollup, files }, regs) => {
  const problems = [];
  const say = (code, message) => problems.push(`[${code}] ${name}: ${message}`);
  const file = `vera-hooks-${name}`;
  const target = manifest.exports?.[`./${name}`];
  const want = { types: `./dist/development/${file}.d.ts`, development: `./dist/development/${file}.js`, default: `./dist/${file}.min.js` };
  if (JSON.stringify(target) !== JSON.stringify(want)) say('hook-export', `exports['./${name}'] is ${JSON.stringify(target)}, not ${JSON.stringify(want)}`);
  if (!rollup.includes(`hook('${name}'`)) say('hook-build', `packages/hooks/rollup.config.js builds no hook('${name}')`);
  if (!regs.dist.includes(`'hooks/${name}': ['hooks', '${file}']`)) say('dist-entry', `tests/dist.mjs ENTRY has no 'hooks/${name}' row`);
  if (!regs.docsImports.includes(`'@verajs/hooks/${name}'`)) say('docs-imports', `tests/docs-imports.test.mjs does not resolve '@verajs/hooks/${name}'`);
  if (manifest.private !== true && !regs.sizes.includes(`dist: 'packages/hooks/dist/${file}.min.js'`)) say('size-entry', `scripts/size-modules.mjs has no entry for ${file}.min.js`);
  if (!regs.tests.includes(`hook-${name}-package.test.mjs`)) say('no-package-suite', `no tests/hook-${name}-package.test.mjs`);
  if (typeof files['index.ts'] !== 'string') say('no-index', `no packages/hooks/src/${name}/index.ts`);
  for (const [path, text] of Object.entries(files)) {
    if (registersAtImport(code(text))) say('registers-at-import', `${path} registers at import: a hook registers nothing`);
    for (const what of reexports(code(text))) say('r5-reexport', `${path} ${what}`);
  }
  return problems;
};

/** What is wrong with the hooks' manifest by the version and range rules every component is held to, as text. */
const hooksManifestProblems = (manifest) =>
  [
    versionProblem(manifest.version),
    ...['peer', 'dependency'].flatMap((kind) =>
      Object.entries(manifest[kind === 'peer' ? 'peerDependencies' : 'dependencies'] ?? {}).map(([name, range]) => rangeProblem(kind, name, range))
    ),
  ]
    .filter(Boolean)
    .map(([code, message]) => `[${code}] ${HOOKS}: ${message}`);

const read = (file) => readFileSync(ROOT + file, 'utf8');
/** tsconfig.json carries comments; strip whole-line ones before parsing (its strings hold no comment markers). */
const tsconfig = ts.parseConfigFileTextToJson('tsconfig.json', read('tsconfig.json')).config;
const rootManifest = JSON.parse(read('package.json'));
const regs = {
  held: Object.keys(HELD),
  build: rootManifest.wireit?.['build:packages']?.dependencies ?? [],
  paths: tsconfig.compilerOptions?.paths ?? {},
  tests: readdirSync(ROOT + 'tests'),
  fieldEditor: Object.keys(JSON.parse(read('packages/field-editor/package.json')).peerDependencies),
  /** The workspace's private packages, by name: inlined where they are imported, never installed. */
  private: new Set(packageDirs().map((dir) => JSON.parse(read(`${dir}/package.json`))).filter((manifest) => manifest.private === true).map((manifest) => manifest.name)),
  ...Object.fromEntries(Object.entries(REGISTRIES).map(([key, file]) => [key, code(read(file))])),
};
const nested = packageDirs().filter((dir) => /^packages\/components\/[^/]+$/.test(dir));

/** A package's files the rules read, from the tree. */
const filesOf = (dir) => {
  const files = {};
  if (existsSync(`${ROOT}${dir}/LICENSE`)) files.LICENSE = true;
  if (existsSync(`${ROOT}${dir}/README.md`)) files['README.md'] = read(`${dir}/README.md`);
  for (const file of globSync(['src/**/*.ts', 'kit/*.js'], { cwd: `${ROOT}${dir}` })) files[posix(file)] = read(`${dir}/${file}`);
  return files;
};

/** The code a problem leads with. */
const codeOf = (problem) => /^\[([a-z0-9-]+)\]/.exec(problem)?.[1];

for (const dir of nested)
  test(`${dir} is complete and shaped as the design says`, () => {
    const manifest = JSON.parse(read(`${dir}/package.json`));
    const exempt = UNTIL_REWRITE[manifest.name] ?? {};
    const problems = problemsOf({ dir, manifest, files: filesOf(dir) }, regs);
    assert.deepEqual(problems.filter((problem) => !(codeOf(problem) in exempt)), []);
    /** An exemption whose rule no longer fires has outlived its reason: delete its row. */
    const fired = new Set(problems.map(codeOf));
    assert.deepEqual(Object.keys(exempt).filter((code) => !fired.has(code)), [], `${manifest.name}: these rules pass now, so their UNTIL_REWRITE rows go`);
  });

/** The hooks, by their source directories: what the package's exports, build and registries are held to. */
const hookNames = readdirSync(`${ROOT}packages/hooks/src`, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
const hooksManifest = JSON.parse(read('packages/hooks/package.json'));
const hooksRollup = code(read('packages/hooks/rollup.config.js'));
const hookFiles = (name) =>
  Object.fromEntries(globSync('**/*.ts', { cwd: `${ROOT}packages/hooks/src/${name}` }).map((file) => [posix(file), read(`packages/hooks/src/${name}/${posix(file)}`)]));

test('the hooks are one package of entries that registers nothing, built by the root build', () => {
  assert.ok(hookNames.length >= 9, `CONTROL: only ${hookNames.length} hooks found under packages/hooks/src`);
  assert.equal(hooksManifest.name, HOOKS);
  assert.deepEqual(hooksManifestProblems(hooksManifest), []);
  assert.equal(hooksManifest.sideEffects, false, 'a hook registers nothing, so sideEffects is false');
  assert.ok((hooksManifest.files ?? []).includes('dist'), 'files ships dist');
  assert.ok(regs.build.includes('./packages/hooks:build'), 'the root build depends on ./packages/hooks:build');
  /** Every export is one hook's, by its name alone: a hook's inner modules are its own (roving-focus's pure move is tested from its source). */
  const stray = Object.keys(hooksManifest.exports ?? {}).filter((entry) => !hookNames.includes(entry.slice(2)));
  assert.deepEqual(stray, [], "an export that is no hook's");
});

for (const name of hookNames)
  test(`@verajs/hooks/${name} is a complete entry`, () => {
    assert.deepEqual(hookEntryProblems(name, { manifest: hooksManifest, rollup: hooksRollup, files: hookFiles(name) }, regs), []);
  });

test('the hooks\' rules find each missing thing (planted, on typeahead\'s entry as it stands)', () => {
  const hook = 'typeahead';
  const good = { manifest: { ...hooksManifest, private: undefined }, rollup: hooksRollup, files: hookFiles(hook) };
  const without = (text, gone) => {
    assert.ok(text.includes(gone), `CONTROL: ${gone} is there to remove`);
    return text.replaceAll(gone, '');
  };
  const { [`./${hook}`]: own, ...others } = hooksManifest.exports;
  const { 'index.ts': index, ...inner } = good.files;
  const withIndex = (line) => ({ files: { ...good.files, 'index.ts': `${index}\n${line}\n` } });
  assert.deepEqual(hookEntryProblems(hook, good, regs), [], 'CONTROL: whole, and public');
  const plants = [
    ['hook-export', { manifest: { ...good.manifest, exports: others } }],
    ['hook-export', { manifest: { ...good.manifest, exports: { ...others, [`./${hook}`]: { ...own, types: undefined } } } }],
    ['hook-build', { rollup: without(hooksRollup, `hook('${hook}'`) }],
    ['dist-entry', {}, { dist: without(regs.dist, `'hooks/${hook}': [`) }],
    ['docs-imports', {}, { docsImports: without(regs.docsImports, `'@verajs/hooks/${hook}'`) }],
    /** Asked only of a public package, so the manifest here is one. */
    ['size-entry', {}, { sizes: without(regs.sizes, `packages/hooks/dist/vera-hooks-${hook}.min.js`) }],
    ['no-package-suite', {}, { tests: regs.tests.filter((file) => file !== `hook-${hook}-package.test.mjs`) }],
    ['no-index', { files: inner }],
    ['registers-at-import', withIndex("define({ tag: 'vera-zz-plant' }, () => {});")],
    ['r5-reexport', withIndex("export type { Hook } from '@verajs/core';")],
    ['r5-reexport', withIndex("import { effect } from '@verajs/core';\nexport { effect };")],
  ];
  for (const [rule, pkg, r] of plants) assert.deepEqual(hookEntryProblems(hook, { ...good, ...pkg }, { ...regs, ...r }).map(codeOf), [rule], `PLANT: ${rule}`);

  for (const [rule, change] of [
    ['version', { version: '1.0.0' }],
    ['version-pinned', { version: '0.0.1' }],
    ['peer-range', { peerDependencies: { '@verajs/core': '>=0.5.2' } }],
    ['range-pinned', { peerDependencies: { '@verajs/core': '^0.0.5' } }],
    ['dependency-range', { dependencies: { '@verajs/core': '*' } }],
    ['range-pinned', { dependencies: { '@verajs/core': '^0.0.5' } }],
  ])
    assert.deepEqual(hooksManifestProblems({ ...hooksManifest, ...change }).map(codeOf), [rule], `PLANT: ${rule}`);
});

test('every UNTIL_REWRITE row names a package that exists and a code a rule uses (CONTROL)', () => {
  const names = new Set(nested.map((dir) => JSON.parse(read(`${dir}/package.json`)).name));
  const source = read('tests/package-structure.test.mjs');
  for (const [name, rows] of Object.entries(UNTIL_REWRITE)) {
    assert.ok(names.has(name), `${name} is not a package`);
    for (const code of Object.keys(rows)) assert.ok(source.includes(`say('${code}'`) || source.includes(`'${code}' :`) || source.includes(`? '${code}'`), `${code} is no rule's code`);
  }
});

test('the rules find each missing thing (planted, on synthetic packages)', () => {
  const dir = 'packages/components/zz-plant';
  const own = '@vera-components/zz-plant';
  const dev = './dist/development/vera-zz-plant.js';
  const min = './dist/vera-zz-plant.min.js';
  const good = {
    dir,
    manifest: {
      name: own, version: '0.1.0', private: true, scripts: { build: 'wireit' },
      exports: {
        '.': { types: './dist/development/vera-zz-plant.d.ts', development: dev, default: min },
        './element': { types: './dist/development/vera-zz-plant-element.d.ts', development: './dist/development/vera-zz-plant-element.js', default: './dist/vera-zz-plant-element.min.js' },
      },
      sideEffects: [dev, min], files: ['dist', 'custom-elements.json'], customElements: 'custom-elements.json',
      peerDependencies: { '@verajs/core': '^0.4.1' }, dependencies: { '@verajs/hooks': '^0.2.0' },
    },
    files: {
      LICENSE: true, 'README.md': '<!-- recipe -->',
      'src/index.ts': "import { define } from '@verajs/core';\nimport { options, setup } from './element.js';\nexport const defineAs = (tag) => define({ ...options, tag }, setup);",
      'src/element.ts': "import { selectable } from '@verajs/hooks/selectable';\nexport const options = { tag: 'vera-zz-plant' };\nexport const setup = () => selectable;",
      'src/register.ts': "import { define } from '@verajs/core';\nimport { options, setup } from './element.js';\nif (!customElements.get(options.tag)) define(options, setup);\nelse if (__DEV__) warn('defined-twice');",
      'src/zz-plant/surface.ts': "export const zzPlantSurface = { tag: 'vera-zz-plant', description: 'A plant.' } as const;",
    },
  };
  const registered = {
    build: [`./${dir}:build`], paths: { [own]: [`./${dir}/src/register.ts`] }, dist: "['components/zz-plant', 'vera-zz-plant']",
    held: [dir], docsImports: `'${own}'`, docsRecipes: `'${own}'`, sizes: `dist: '${dir}/dist/vera-zz-plant.min.js'`,
    tests: ['zz-plant-package.test.mjs'],
  };
  assert.deepEqual(problemsOf(good, registered), [], 'CONTROL: the complete plant passes');
  const sheetAttribute = {
    dir,
    manifest: { name: own, version: '0.1.0', private: true, scripts: { build: 'wireit' }, vera: { kind: 'attribute', surface: 'components.json' }, exports: { '.': good.manifest.exports['.'], './zz-plant.css': './dist/vera-zz-plant.css' }, sideEffects: [dev, min, './dist/vera-zz-plant.css'], files: ['dist', 'components.json'] },
    files: {
      LICENSE: true, 'README.md': '<!-- recipe -->',
      'src/index.ts': "import { adoptOwnSheet } from '@verajs/components-utils';\nimport { LOOK, SHEET } from './sheet.js';\nexport const adopt = (root) => adoptOwnSheet(root, SHEET, LOOK);\nif (typeof document !== 'undefined') adopt(document);",
      'src/sheet.ts': "export const SHEET = '_$veraZzPlantLook$';\nexport const LOOK = ':where([data-vera-zz-plant]){}';",
      'src/zz-plant/surface.ts': "export const zzPlantSurface = { description: 'A plant.' } as const;",
    },
  };
  assert.deepEqual(problemsOf(sheetAttribute, registered), [], 'CONTROL: the complete attribute passes');
  const withAttribute = (manifest, files = {}) => ({ ...sheetAttribute, manifest: { ...sheetAttribute.manifest, ...manifest }, files: { ...sheetAttribute.files, ...files } });
  /** A declared second installing entry (table's ./resize): the control passes, and each way to get it wrong is red. */
  const partDev = './dist/development/vera-zz-plant-part.js';
  const partMin = './dist/vera-zz-plant-part.min.js';
  const withPart = (manifest = {}, files = {}) =>
    withAttribute(
      {
        vera: { kind: 'attribute', surface: 'components.json', installs: ['./part'] },
        exports: { ...sheetAttribute.manifest.exports, './part': { types: './dist/development/vera-zz-plant-part.d.ts', development: partDev, default: partMin } },
        sideEffects: [...sheetAttribute.manifest.sideEffects, partDev, partMin],
        ...manifest,
      },
      { 'src/part.ts': 'export const adopt = (root) => listen(root);', ...files },
    );
  assert.deepEqual(problemsOf(withPart(), registered), [], 'CONTROL: a declared second installing entry passes');
  const withManifest = (change) => ({ ...good, manifest: { ...good.manifest, ...change } });
  const withFiles = (change) => ({ ...good, files: { ...good.files, ...change } });
  /** A declared second registering entry (tree's ./form): the control passes, and each way to get it wrong is red. */
  const formDev = './dist/development/vera-zz-plant-form.js';
  const formMin = './dist/vera-zz-plant-form.min.js';
  const formRegister = "import { define } from '@verajs/core';\nimport { options, setup } from './element.js';\nif (!customElements.get(options.tag)) define({ ...options, formAssociated: true }, setup);\nelse if (__DEV__) warn('too-late');";
  const withForm = (manifest = {}, files = {}) => ({
    ...good,
    manifest: {
      ...good.manifest,
      vera: { registers: ['./form'] },
      exports: { ...good.manifest.exports, './form': { types: './dist/development/vera-zz-plant-form.d.ts', development: formDev, default: formMin } },
      sideEffects: [dev, min, formDev, formMin],
      ...manifest,
    },
    files: { ...good.files, 'src/register-form.ts': formRegister, ...files },
  });
  assert.deepEqual(problemsOf(withForm(), registered), [], 'CONTROL: a declared second registering entry passes');
  /** An element's plain form, declared beside its other registering entry. */
  const plainDev = './dist/development/vera-zz-plant-plain.js';
  const plainMin = './dist/vera-zz-plant-plain.min.js';
  const withPlain = (vera, source = 'export const adopt = (root) => listen(root);') => {
    const { manifest, files } = withForm();
    const exports = { ...manifest.exports, './plain': { types: './dist/development/vera-zz-plant-plain.d.ts', development: plainDev, default: plainMin } };
    return { ...good, manifest: { ...manifest, vera, exports, sideEffects: [...manifest.sideEffects, plainDev, plainMin] }, files: { ...files, 'src/plain.ts': source } };
  };
  assert.deepEqual(problemsOf(withPlain({ registers: ['./form'], installs: ['./plain'] }), registered), [], 'CONTROL: a declared plain form passes');
  /** Its kit file: the control passes, and each way to get it wrong is red. */
  const withKit = (manifest = {}, text = "import { css } from '@verajs/styles';") => ({
    ...good,
    manifest: { ...good.manifest, filename: 'vera-zz-plant', exports: { ...good.manifest.exports, './kit': './kit/vera-zz-plant.js' }, sideEffects: [dev, min, './kit/vera-zz-plant.js'], files: [...good.manifest.files, 'kit'], peerDependencies: { ...good.manifest.peerDependencies, '@verajs/styles': '^0.2.3' }, ...manifest },
    files: { ...good.files, 'kit/vera-zz-plant.js': text },
  });
  assert.deepEqual(problemsOf(withKit(), registered), [], 'CONTROL: a kit file passes');
  const plants = [
    ['a kit file npm does not get', withKit({ files: good.manifest.files }), registered],
    ['a kit file a bundler drops', withKit({ sideEffects: [dev, min] }), registered],
    ['a kit file that takes nothing from the peer it names', withKit({}, ''), registered],
    ['a plain form, undeclared', withPlain({ registers: ['./form'] }), registered],
    ['a plain form with no adopt', withPlain({ registers: ['./form'], installs: ['./plain'] }, 'export const other = 1;'), registered],
    ['a second registering entry, undeclared', withForm({ vera: undefined, sideEffects: [dev, min] }), registered],
    ['a declared entry, and a third that registers undeclared', withForm({}, { 'src/register-other.ts': formRegister }), registered],
    ['a declared entry whose builds are not side effects', withForm({ sideEffects: [dev, min] }), registered],
    ['a declared entry with no source', withForm({}, { 'src/register-form.ts': undefined }), registered],
    /** No export: the entry does not resolve, and its builds are not side effects: two. */
    ['a declared entry with no export', withForm({ exports: good.manifest.exports, sideEffects: [dev, min] }), registered, 2],
    ['a vera field that declares nothing', withManifest({ vera: { registers: [] } }), registered],
    ['a declared entry named twice', withForm({ vera: { registers: ['./form', './form'] } }), registered],
    ['a wrong name', withManifest({ name: '@verajs/zz-plant' }), registered],
    ['version 1.x', withManifest({ version: '1.0.0' }), registered],
    /** The 0.0.x pin (d7, 2026-11-21). */
    ['a 0.0.x version', withManifest({ version: '0.0.0' }), registered],
    ['a caret dependency on 0.0.x', withManifest({ dependencies: { '@verajs/hooks': '^0.0.3' } }), registered],
    ['a caret peer on 0.0.x', withManifest({ peerDependencies: { '@verajs/core': '^0.0.9' } }), registered],
    ['an open peer', withManifest({ peerDependencies: { '@verajs/core': '>=0.4.1' } }), registered],
    ['a foreign peer', withManifest({ peerDependencies: { '@verajs/core': '^0.4.1', react: '^19.0.0' } }), registered],
    ['a non-hook dependency', withManifest({ dependencies: { '@verajs/hooks': '^0.2.0', 'left-pad': '^1.3.0' } }), registered],
    ['an open dependency range', withManifest({ dependencies: { '@verajs/hooks': '*' } }), registered],
    ['no LICENSE', withFiles({ LICENSE: undefined }), registered],
    ['exports outside dist', withManifest({ exports: { ...good.manifest.exports, '.': { types: './src/index.ts', development: dev, default: min } } }), registered],
    ['no ./element entry', withManifest({ exports: { '.': good.manifest.exports['.'] } }), registered],
    ['a silent stand-down', withFiles({ 'src/register.ts': "import { define } from '@verajs/core';\nif (!customElements.get('vera-zz-plant')) define(options, setup);" }), registered],
    ['sideEffects false', withManifest({ sideEffects: false }), registered],
    ['sideEffects missing a build', withManifest({ sideEffects: [min] }), registered],
    ['files without dist', withManifest({ files: ['src'] }), registered],
    ['no customElements', withManifest({ customElements: undefined }), registered],
    ['a customElements manifest with no surface to generate it from', withFiles({ 'src/zz-plant/surface.ts': undefined }), registered],
    ['no build edge', good, { ...registered, build: [] }],
    ['a tsconfig path into another dir', good, { ...registered, paths: { [own]: ['./packages/components/other/src/index.ts'] } }],
    ['no dist entry', good, { ...registered, dist: '' }],
    ['no docs-imports entry', good, { ...registered, docsImports: '' }],
    ['no recipes entry', good, { ...registered, docsRecipes: '' }],
    /** A package is public, with access, or it is held back; the good one above is held. */
    ['a public package', withManifest({ private: undefined, publishConfig: { access: 'public' } }), { ...registered, held: [] }, 0],
    ['a private package nothing holds back', good, { ...registered, held: [] }],
    ['a private package, with another held back', good, { ...registered, held: ['packages/components/other'] }],
    ['a package held back that is public', withManifest({ private: undefined, publishConfig: { access: 'public' } }), registered],
    ['a public package without public access', withManifest({ private: undefined }), { ...registered, held: [] }],
    /** The size table is the framework's; a component is not in it (`tests/entry-point-enrollment.test.mjs` says why). */
    ['a public package with no size entry', withManifest({ private: undefined, publishConfig: { access: 'public' } }), { ...registered, sizes: '', held: [] }, 0],
    /** The type-only forms (select's own shape, 2026-11-21). */
    ['a type re-export', withFiles({ 'src/index.ts': "export type { SelectOption } from '@verajs/hooks/selectable';" }), registered],
    ['a type-star re-export', withFiles({ 'src/index.ts': "export type * from '@verajs/hooks/selectable';" }), registered],
    ['a two-step type re-export', withFiles({ 'src/index.ts': "import type { SelectOption } from '@verajs/hooks/selectable';\nexport type { SelectOption };" }), registered],
    ['a two-step re-export through an inline type modifier', withFiles({ 'src/index.ts': "import { type SelectOption } from '@verajs/hooks/selectable';\nexport { type SelectOption };" }), registered],
    ['an index re-exporting a hook',withFiles({ 'src/index.ts': "export { selectable } from '@verajs/hooks/selectable';" }), registered],
    ['a two-step re-export', withFiles({ 'src/index.ts': "import { selectable } from '@verajs/hooks/selectable';\nexport { selectable };" }), registered],
    ['an index that registers', withFiles({ 'src/index.ts': "customElements.define('zz-plant', X);" }), registered],
    ['an index that defines at import', withFiles({ 'src/index.ts': "import { define } from '@verajs/core';\nexport const Plant = define({ tag: 'vera-zz-plant' }, () => () => null);" }), registered],
    /** register.ts's own shape copied into an index, and two more top-level forms (d7). */
    ['an index with a guarded top-level define', withFiles({ 'src/index.ts': "if (!customElements.get(t)) define(options, setup);" }), registered],
    ['an index with x && define', withFiles({ 'src/index.ts': "ready && define(options, setup);" }), registered],
    ['an index with void define', withFiles({ 'src/index.ts': "void define(options, setup);" }), registered],
    ['an index with define indented in a top-level if block', withFiles({ 'src/index.ts': "if (!customElements.get(t)) {\n  define(options, setup);\n}" }), registered],
    /** And the shapes that define only when CALLED pass: a function block, and a method. */
    ['a define inside a function block', withFiles({ 'src/index.ts': "export function defineAs(tag) {\n  if (tag) {\n    return define({ ...options, tag }, setup);\n  }\n}" }), registered, 0],
    ['a define inside a method', withFiles({ 'src/index.ts': "export const api = {\n  defineAs(tag) { return define({ ...options, tag }, setup); },\n};" }), registered, 0],
    ['an element that calls define', withFiles({ 'src/element.ts': "import { define } from '@verajs/core';\nimport { selectable } from '@verajs/hooks/selectable';\nexport const Plant = define({ tag: 'vera-zz-plant' }, selectable);" }), registered],
    ['no register.ts', withFiles({ 'src/register.ts': undefined }), registered],
    ['an unguarded register.ts', withFiles({ 'src/register.ts': "import { define } from '@verajs/core';\ndefine(options, setup);" }), registered],
    ['a register.ts on customElements.define', withFiles({ 'src/register.ts': "if (!customElements.get('vera-zz-plant')) customElements.define('vera-zz-plant', X);\nelse warn('defined-twice');" }), registered],
    /** d7's attack on the scaffold (2026-11-20). */
    ['a <slot> in the element', withFiles({ 'src/element.ts': "import { selectable } from '@verajs/hooks/selectable';\nexport const setup = () => () => html`<slot></slot>`;" }), registered],
    ['a peer src/ never imports', withManifest({ peerDependencies: { '@verajs/core': '^0.4.1', '@verajs/styles': '^0.4.0' } }), registered],
    ['one that draws, with no renderer as a peer', withFiles({ 'src/element.ts': "import { selectable } from '@verajs/hooks/selectable';\nimport { effect, html } from '@verajs/core';\nexport const setup = () => selectable;" }), registered],
    ['one that draws nothing, with one', withManifest({ peerDependencies: { '@verajs/core': '^0.4.1', '@verajs/renderer': '^0.3.6' } }), registered],
    ['an import with no peer', withFiles({ 'src/element.ts': "import { selectable } from '@verajs/hooks/selectable';\nimport { css } from '@verajs/styles';\nexport const setup = () => selectable;" }), registered],
    ['a type-only import with no peer', withFiles({ 'src/element.ts': "import { selectable } from '@verajs/hooks/selectable';\nimport type { Css } from '@verajs/styles';\nexport const setup = () => selectable;" }), registered],
    ['a hook import with no dependency', withManifest({ dependencies: undefined }), registered],
    ['a dependency src/ never imports', withFiles({ 'src/element.ts': "export const options = { tag: 'vera-zz-plant' };\nexport const setup = () => null;" }), registered],
    ['no suite', good, { ...registered, tests: [] }],
    ['a component with no recipe', withFiles({ 'README.md': '# no recipe here' }), { ...registered }],
    /** What the import rule must NOT count: shared-* is inlined, and a comment is not an import. */
    ['a shared-utils import', withFiles({ 'src/diagnostics.ts': "import { diagnostic } from '@verajs/shared-utils';" }), registered, 0],
    ['a field-editor import without its peers', withFiles({ 'src/live.ts': "import { createFieldEditor } from '@verajs/field-editor';" }), { ...registered, fieldEditor: ['@codemirror/state'] }, 1],
    ['a components-utils import', withFiles({ 'src/diagnostics.ts': "import { messageOf } from '@verajs/components-utils';" }), registered, 0],
    ['an import inside a comment', withFiles({ 'src/diagnostics.ts': "// import { css } from '@verajs/styles';" }), registered, 0],
    /** An attribute: the mark is the only way to be one, and it has no element. */
    ['an attribute with a ./element entry', withAttribute({ exports: { ...sheetAttribute.manifest.exports, './element': good.manifest.exports['./element'] } }), registered],
    ['a second installing entry, undeclared', withPart({ vera: { kind: 'attribute', surface: 'components.json' }, sideEffects: sheetAttribute.manifest.sideEffects }), registered],
    ['an installing entry whose builds are not side effects', withPart({ sideEffects: sheetAttribute.manifest.sideEffects }), registered],
    ['an installing entry with no adopt', withPart({}, { 'src/part.ts': 'export const other = 1;' }), registered],
    ['an installing entry named twice', withPart({ vera: { kind: 'attribute', surface: 'components.json', installs: ['./part', './part'] } }), registered],
    ['an attribute with no sheet file export', withAttribute({ exports: { '.': good.manifest.exports['.'] } }), registered],
    ['an attribute whose sheet file is not a side effect', withAttribute({ sideEffects: [dev, min] }), registered],
    ['an attribute with a register.ts', withAttribute({}, { 'src/register.ts': "if (!customElements.get('vera-zz-plant')) define(options, setup);\nelse warn('defined-twice');" }), registered],
    ['an attribute that does not name its components.json', withAttribute({ vera: { kind: 'attribute' } }), registered],
    ['an attribute that does not ship it', withAttribute({ files: ['dist'] }), registered],
    ['an attribute with no surface', withAttribute({}, { 'src/zz-plant/surface.ts': undefined }), registered],
    ['an attribute whose surface has a tag', withAttribute({}, { 'src/zz-plant/surface.ts': "export const zzPlantSurface = { tag: 'vera-zz-plant' } as const;" }), registered],
    ['an attribute naming a customElements manifest', withAttribute({ customElements: 'custom-elements.json' }), registered],
    ['an attribute with no adopt', withAttribute({}, { 'src/index.ts': "import { adoptOwnSheet } from '@verajs/components-utils';\nimport { LOOK, SHEET } from './sheet.js';\nadoptOwnSheet(document, SHEET, LOOK);" }), registered],
    ['an attribute with sideEffects false', withAttribute({ sideEffects: false }), registered],
    ['an attribute with no recipe', withAttribute({}, { 'README.md': '# none' }), registered],
    /** Also a peer src/ never imports: two. */
    ['an attribute peering on a component', withAttribute({ peerDependencies: { '@vera-components/button': '^0.1.0' } }), registered, 2],
    /** Also an import of core with no peer: two. */
    ['an attribute whose index defines at import', withAttribute({}, { 'src/index.ts': "import { define } from '@verajs/core';\nexport const adopt = () => 0;\ndefine(options, setup);" }), registered, 2],
    ['an unknown kind', withManifest({ vera: { kind: 'theme' } }), registered],
  ];
  /** Each plant trips exactly one rule, but for the public package, which trips none. */
  for (const [what, pkg, r, expected = 1] of plants) {
    const found = problemsOf(pkg, r);
    assert.equal(found.length, expected, `${what}: ${found.join('; ')}`);
  }
  /** A registry entry left in a comment is not an entry. */
  assert.ok(!code("// ['components/zz-plant', 'vera-zz-plant'],").includes("['components/zz-plant',"), 'a commented-out entry is stripped');
});

/**
 * **What `scripts/new-package.mjs` writes passes every rule on the day it is made**, the claim its doc makes. The
 * scaffold is pure (`scaffold()` returns its files and registry edits as data), so its output is held to the rules
 * here with nothing written: the package's files as the tree would hold them, and the registries as the command's
 * edits would leave them. A fresh component once failed `no-surface` and nothing saw it until a component was made.
 */
test('a package new-package.mjs writes passes every rule (and a planted gap in it is found)', () => {
  for (const kind of ['component', 'attribute']) {
    const { dir, own, testFile, written, edits } = scaffold(kind, 'zz-scaffold', VERSIONS, 'A scaffolded element, for this row.');
    const files = { LICENSE: true };
    for (const [path, text] of Object.entries(written))
      if (path.startsWith(`${dir}/`) && (path === `${dir}/README.md` || /\/src\/.+\.ts$/.test(path))) files[path.slice(dir.length + 1)] = text;
    const added = (file) => edits.filter((edit) => edit.file === file).map((edit) => edit.line).join('\n');
    const registered = {
      ...regs,
      build: [...regs.build, `./${dir}:build`],
      dist: `${regs.dist}\n${added('tests/dist.mjs')}`,
      docsImports: `${regs.docsImports}\n${added('tests/docs-imports.test.mjs')}`,
      docsRecipes: `${regs.docsRecipes}\n${added('tests/docs-recipes.test.mjs')}`,
      tests: [...regs.tests, testFile.slice('tests/'.length)],
      held: [...regs.held, ...[...added('tests/package-structure.test.mjs').matchAll(/^ {2}'([^']+)': '/gm)].map(([, directory]) => directory)],
    };
    const manifest = JSON.parse(written[`${dir}/package.json`]);
    assert.ok(Object.keys(files).length >= { component: 7, attribute: 6 }[kind], `CONTROL: the ${kind} scaffold's files as read: ${Object.keys(files).join(', ')}`);
    assert.deepEqual(problemsOf({ dir, manifest, files }, registered), [], `${own} as new-package.mjs writes it`);
    const gap = Object.fromEntries(Object.entries(files).filter(([path]) => !path.endsWith('/surface.ts')));
    assert.deepEqual(problemsOf({ dir, manifest, files: gap }, registered).map(codeOf), [{ component: 'no-surface', attribute: 'attribute-surface' }[kind]], 'PLANT: the surface removed');
    if (kind === 'attribute') {
      const { vera, ...unmarked } = manifest;
      assert.deepEqual(vera, { kind: 'attribute', surface: 'components.json' }, 'CONTROL: the attribute is marked');
      assert.ok(problemsOf({ dir, manifest: unmarked, files }, registered).map(codeOf).includes('no-register'), 'PLANT: unmarked, it is held as a component, which has no register.ts');
    }
  }
  /** A hook is an entry of the one package: its index and suite written, the package's own files edited where they stand. */
  {
    const { own, testFile, written, edits } = scaffold('hook', 'zz-scaffold', VERSIONS);
    const added = (file) => edits.filter((edit) => edit.file === file).map((edit) => edit.line).join('\n');
    const edited = (file) => {
      const edit = edits.find((one) => one.file === file);
      const lines = read(file).split('\n');
      lines.splice(lines.findIndex((line) => line.includes(edit.anchor)) + 1, 0, edit.line);
      return lines.join('\n');
    };
    const manifest = JSON.parse(edited('packages/hooks/package.json'));
    const files = { 'index.ts': written['packages/hooks/src/zz-scaffold/index.ts'] };
    const registered = {
      ...regs,
      dist: `${regs.dist}\n${added('tests/dist.mjs')}`,
      docsImports: `${regs.docsImports}\n${added('tests/docs-imports.test.mjs')}`,
      sizes: `${regs.sizes}\n${added('scripts/size-modules.mjs')}`,
      tests: [...regs.tests, testFile.slice('tests/'.length)],
    };
    assert.ok(typeof files['index.ts'] === 'string' && Object.keys(written).length === 2, `CONTROL: the hook scaffold wrote ${Object.keys(written).join(', ')}`);
    assert.deepEqual(hookEntryProblems('zz-scaffold', { manifest, rollup: code(edited('packages/hooks/rollup.config.js')), files }, registered), [], `${own} as new-package.mjs writes it`);
    assert.deepEqual(hookEntryProblems('zz-scaffold', { manifest, rollup: hooksRollup, files }, registered).map(codeOf), ['hook-build'], 'PLANT: the rollup line left out');
  }
  assert.throws(() => scaffold('component', 'zz-scaffold', VERSIONS), /a component needs its description/, 'a component is refused without one');
  assert.throws(() => scaffold('attribute', 'zz-scaffold', VERSIONS), /an attribute needs its description/, 'an attribute is refused without one');
});

/**
 * **No build step starts npm** (Brian, 2026-12-01). A wireit command runs with the repository's `node_modules/.bin` on
 * its path, so `rollup -c` is the bundler itself; `npx rollup -c` started a whole npm CLI first, about a hundred of them
 * per clean build and some thirty at once, and one died reading npm's own files (ERR_INVALID_PACKAGE_CONFIG on an
 * intact file) and turned a gate red. Every package, the framework's included, and the root.
 */
export const npxSteps = (manifest) =>
  Object.entries(manifest.wireit ?? {})
    .filter(([, step]) => typeof step?.command === 'string' && /(?:^|\s)npx\s/.test(step.command))
    .map(([name, step]) => `${manifest.name}: wireit "${name}" runs "${step.command}"; write "${step.command.replace(/(^|\s)npx\s+(?:--no\s+)?/g, '$1')}" (the tool from node_modules/.bin, no npm in between)`);

test('no wireit command starts npm through npx, in any package or the root', () => {
  const manifests = ['', ...packageDirs().map((dir) => `${dir}/`)].map((dir) => JSON.parse(read(`${dir}package.json`)));
  const steps = manifests.reduce((sum, manifest) => sum + Object.values(manifest.wireit ?? {}).filter((step) => typeof step?.command === 'string').length, 0);
  assert.ok(steps >= 100, `CONTROL: ${steps} wireit commands read across ${manifests.length} manifests`);
  assert.deepEqual(manifests.flatMap(npxSteps), []);
  /** PLANTS: npx is found first in a command, after an env setter and after another command, and the message carries the fix. */
  assert.deepEqual(npxSteps({ name: 'zz', wireit: { 'build:types': { command: 'npx rollup -c' }, ok: { command: 'rollup -c' } } }), [
    'zz: wireit "build:types" runs "npx rollup -c"; write "rollup -c" (the tool from node_modules/.bin, no npm in between)',
  ]);
  for (const [command, write] of [['cross-env MODE=prod npx rollup -c', 'cross-env MODE=prod rollup -c'], ['node a.mjs && npx --no tsc -p .', 'node a.mjs && tsc -p .']]) {
    assert.deepEqual(npxSteps({ name: 'zz', wireit: { step: { command } } }), [
      `zz: wireit "step" runs "${command}"; write "${write}" (the tool from node_modules/.bin, no npm in between)`,
    ]);
  }
});

test('the suite reads the tree (CONTROL)', () => {
  assert.ok(regs.build.length >= 10, `the root build lists ${regs.build.length} packages`);
  assert.ok(Object.keys(regs.paths).length >= 10, `tsconfig maps ${Object.keys(regs.paths).length} specifiers`);
  for (const key of Object.keys(REGISTRIES)) assert.ok(regs[key].length > 100, `${REGISTRIES[key]} read as ${regs[key].length} characters`);
});
