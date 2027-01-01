/**
 * **What a page must load for a component's tag once it is published**, as the component's own file says it: `static dependencies`, beside `static styles`.
 *
 *   static dependencies = ['@verajs/core', '@verajs/styles'];      what the page loads and wires for the file when it runs
 *   static hydrationOptional = true;                               drawn by a server, the tag looks, reads and works the same with no script at all
 *
 * The list says what the file needs whenever it runs. The second line is another claim, and only a measurement gives it: a page that a server drew may leave the
 * tag's file out, and the renderer and its hydration with it. A spinner that a script makes in the browser still needs all its list names.
 *
 * The page's packages alone: what the file imports itself (a hook, `./behavior`) is said by the import. Read it as the class's own field
 * (`Object.hasOwn(Class, 'dependencies')`): a class that extends another may do more, and none said is not known, not none.
 *
 * It bundles the file and lists what stays outside. The repository's own packages are read from their sources (the paths of `tsconfig.json`), so
 * nothing has to be built first.
 *
 *   node scripts/component-dependencies.mjs <file.js>…      → the list of each file, made from what it imports and the directives in its markup.
 *
 * `[]` it never says: a file that imports nothing of the page's gets no line, since a list of none can't be told from a file that was never read. That a drawn tag
 * needs no script is measured (component-dependencies-measure.mjs), and said by the second line alone.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { build, transform } from 'esbuild';
import { ROOT } from './packages.mjs';

/**
 * The tags that need no script once a server drew them, as `component-dependencies-measure.mjs` read them in three engines, each with `codeHash` of what was read:
 * another code by the same tag, ours after a change or somebody's copy with a listener more, is not measured. A tag goes in or out with its reading, which prints the line.
 */
export const WITHOUT_SCRIPT = new Map([
  ['vera-avatar-group', 'bb0d9c27958cb2f2'],
  ['vera-badge', '65dbc6bbfa1717f7'],
  ['vera-breadcrumb', '9ec31ca389b2e2f7'],
  ['vera-card', '30aea8335007e273'],
  ['vera-code', '0deabb1953ba7d67'],
  ['vera-color-swatch', '4b01dacc89f63bd2'],
  ['vera-disclosure', 'de1b57f07ce33644'],
  ['vera-empty-state', 'e4354af3525d9e0b'],
  ['vera-icon', '9854952be427fda5'],
  ['vera-meter', '901131e5382070c6'],
  ['vera-nav', '977af8c62e37c9b8'],
  ['vera-pagination', 'd4acf2887b95575d'],
  ['vera-separator', 'ab63792605056a59'],
  ['vera-skeleton', '00f205255df9a244'],
  ['vera-spinner', '2421347470fb4a95'],
  ['vera-stat', '96cb3a64c8ecbe58'],
  ['vera-steps', '194af998f96e4a2e'],
  ['vera-textarea', 'd1d1e1d7435e1002'],
  ['vera-timeline', '36e89411a74d7606'],
]);

/** The claim that only a measurement gives, as a class has it. */
export const OPTIONAL = '  static hydrationOptional = true;';

const TIERS = ['@verajs/core', '@verajs/lite', '@verajs/static'];
/** What a page has once, whoever asks for it. */
const PAGE = /^@verajs\/(?:core|lite|static|renderer|styles|directives|motion|store|router)(?:\/|$)/;
const DRAWS = /^(?:html|svg|mathml)$/;

/** Directives that what a component imports may name in its code, each with why the page loads nothing for it. In a file's own markup they count as any other does. */
const READ_ONLY = new Map([
  ['data-vd-untrusted', 'the rich text editor reads whether the page marked its content so, to hold the directives in it; it writes none'],
]);
/**
 * Each directive that `code` writes, with its value; `undefined` where the value is not beside the name. `[data-vd-show]`, a selector, writes none.
 */
const directivesIn = (code) =>
  [...code.matchAll(/(?<!\[)\b(data-vd-[a-z][\w:.-]*)(?:=(?:"([^"]*)"|'([^']*)')|(?=([\s/>]))|)/g)].map(([, name, double, single, end]) => [name, double ?? single ?? (end === undefined ? undefined : null)]);

/**
 * The entry of `@verajs/directives` that runs each name, asked of the packs themselves: each is wired alone after the one before, and what the registry then
 * lists anew is its own. Two names are no directive of a pack's: the engine takes `cloak` off, and `untrusted` is a wall that its entry puts up.
 */
const PACKS = ['interactions', 'query', 'sensors', 'remote', 'each'];
let packs;
const readPacks = async () => {
  const from = `export { describeDirectives, wireDirectives, parseValue, ${PACKS.filter((name) => name !== 'each').join(', ')} } from './index.ts';\nexport { each } from './each.ts';`;
  const { outputFiles } = await build({ stdin: { contents: from, resolveDir: resolve(ROOT, 'packages/directives/src') }, bundle: true, write: false, format: 'esm', define: { __DEV__: 'false' }, logLevel: 'silent' });
  const module = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  const names = () => module.describeDirectives().map(({ name }) => name);
  const entries = new Map([...names(), 'cloak'].map((name) => [name, 'reactivity']));
  entries.set('untrusted', 'untrusted');
  for (const pack of PACKS) {
    module.wireDirectives([module[pack]]);
    for (const name of names()) if (!entries.has(name)) entries.set(name, pack);
  }
  return { entries, parseValue: module.parseValue };
};
const entryOf = (entries, name) => entries.get(name) ?? [...entries].find(([pattern]) => pattern.endsWith('*') && name.startsWith(pattern.slice(0, -1)))?.[1];

/** The entries of directives that `directives`, names with their values, need. The engine is in it: each of them is run by it. */
export const directivePackages = async (directives) => {
  packs ??= readPacks();
  const { entries, parseValue } = await packs;
  /** Without the expression tier a value is a literal or a path. One that is not all there may be anything. */
  const isExpression = (value) => {
    if (value === undefined || value?.includes('${')) return true;
    if (value === null || value.trim() === '') return false;
    try {
      parseValue(value);
      return false;
    } catch {
      return true;
    }
  };
  const found = new Set(directives.length > 0 ? ['reactivity'] : []);
  for (const [attribute, value] of directives) {
    const name = attribute.slice('data-vd-'.length);
    const entry = entryOf(entries, name);
    if (entry === undefined) throw new Error(`its markup has ${attribute}, which no entry of @verajs/directives runs: what a page loads for it is not known here`);
    found.add(entry);
    if (entry !== 'untrusted' && isExpression(value)) found.add('expressions');
    if (name === 'fetch' && (value === undefined || /^\s*\$\{|\bevery\s*:/.test(value ?? ''))) found.add('poll');
  }
  return [...found].map((entry) => `@verajs/directives/${entry}`);
};

/** Whether `code`, one module, takes a name that draws out of core; a namespace may use any of them, so it does. */
const drawsWith = (code, core) =>
  [...code.matchAll(/^(?:import|export)\s+([^'"]*?)\s+from\s+["']([^"']+)["'];?$/gm)].some(
    ([, names, from]) => from === core && (names.includes('*') || [...names.matchAll(/([\w$]+)(?:\s+as\s+[\w$]+)?\s*(?=[,}])/g)].some(([, name]) => DRAWS.test(name))),
  );

/** `text` with all it imports but the page's packages. */
const bundled = (text, dir, options = {}) => build({
  absWorkingDir: ROOT, stdin: { contents: text, resolveDir: dir }, bundle: true, write: false, metafile: true, format: 'esm', legalComments: 'none', define: { __DEV__: 'false' }, logLevel: 'silent',
  plugins: [{ name: 'page', setup: ({ onResolve }) => onResolve({ filter: PAGE }, ({ path }) => ({ path, external: true })) }], ...options,
});

/**
 * What a measurement holds for: the code of the file and of all it imports, without its two lines and without the text of its `static styles`, so an edit of the
 * look keeps it. A look with something filled in is code and stays in. Another esbuild or an edited hook gives another hash, and the tag is measured again.
 */
export const codeHash = async (text, dir) => {
  const code = text.replace(/^\s*static dependencies = \[[^\]]*\];$/m, '').replace(/^\s*static hydrationOptional = true;$/m, '').replace(/(\bstatic styles = css)`(?:\\[^]|\$(?!\{)|[^\\`$])*`/, '$1``');
  const { outputFiles } = await bundled(code, dir, { minifyWhitespace: true });
  return createHash('sha256').update(outputFiles[0].text).digest('hex').slice(0, 16);
};

/** The page's packages that the component written in `text` needs; `dir` is where its own imports are found from. */
export const dependenciesOf = async (text, dir) => {
  const { outputFiles, metafile } = await bundled(text, dir);
  const code = outputFiles[0].text;
  /** Without its comments, which may name any. */
  const own = directivesIn((await transform(text, { legalComments: 'none' })).code);
  /** Each with its value, so one that an import writes with another value than the file's own is seen. */
  const written = new Set(own.map(String));
  const brought = [...new Set(directivesIn(code).filter((each) => !READ_ONLY.has(each[0]) && !written.has(String(each))).map(([name]) => name))];
  if (brought.length > 0) throw new Error(`what it imports names ${brought.join(', ')}: say in READ_ONLY why the page loads nothing for it, or in the list what it loads`);
  /** As the bundler lists them: a static import, `import()` and a re-export alike. */
  const imports = Object.values(metafile.outputs)[0].imports.filter(({ external }) => external);
  const packages = new Set(imports.map(({ path }) => path).filter((name) => PAGE.test(name)));
  /**
   * The store of `./reactivity` is core's. So a file on lite or static with a directive is refused below, and that is a gap here, not in the packages:
   * `@verajs/directives/standalone` brings a store of its own and works beside either.
   */
  if (own.length > 0) for (const name of ['@verajs/core', ...(await directivePackages(own))]) packages.add(name);
  const tiers = TIERS.filter((name) => packages.has(name));
  if (tiers.length > 1) throw new Error(`it needs ${tiers.join(' and ')}: a page has one of them`);
  const whole = imports.some(({ path, kind }) => path === '@verajs/core' && kind !== 'import-statement');
  if (tiers[0] === '@verajs/core' && (whole || drawsWith(code, '@verajs/core'))) packages.add('@verajs/renderer');
  return [...tiers, ...[...packages].filter((name) => !tiers.includes(name)).sort()];
};

const tagOf = (text) => /customElements\.define\(\s*['"]([^'"]+)['"]/.exec(text)?.[1];
/**
 * The lines for the file whose text is `text`, as the class has them; or why there is none. The list is always what the file imports. The second line stands only
 * where this code was measured. `lost`: the tag was measured to need no script, with other code than this, so it has its list alone.
 */
export const dependenciesLine = async (text, dir, measured = WITHOUT_SCRIPT) => {
  const hash = measured.get(tagOf(text));
  const lost = hash !== undefined && hash !== (await codeHash(text, dir));
  const list = await dependenciesOf(text, dir);
  if (list.length === 0) return { lost, why: 'it imports nothing that a page loads, and a list of none can not be told from a file that was never read' };
  return { lost, line: `  static dependencies = [${list.map((name) => `'${name}'`).join(', ')}];${hash !== undefined && !lost ? `\n${OPTIONAL}` : ''}` };
};
const LOOK = '  static styles = css`';
/** A kit file's text with its lines, over the look. Ours have to say them. */
export const withDependencies = async (text, dir, measured) => {
  if (text.split(LOOK).length !== 2) throw new Error(`${tagOf(text)}: no one place for its dependencies`);
  const { line, lost, why } = await dependenciesLine(text, dir, measured);
  if (lost) throw new Error(`${tagOf(text)}: it was measured to need no script, with other code than this. Measure it again (component-dependencies-measure.mjs), or take it out of WITHOUT_SCRIPT`);
  if (line === undefined) throw new Error(`${tagOf(text)}: ${why}`);
  return text.replace(LOOK, () => `${line}\n\n${LOOK}`);
};

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const files = process.argv.slice(2);
  if (files.length === 0) throw new Error('name the files: node scripts/component-dependencies.mjs <file.js>…');
  for (const file of files.map((each) => resolve(each))) {
    if (!existsSync(file)) throw new Error(`no file ${file}`);
    const text = readFileSync(file, 'utf8');
    const { line, why } = await dependenciesLine(text, dirname(file));
    console.log(`${tagOf(text) ?? relative(ROOT, file)}:\n${line ?? `  no line: ${why}`}`);
  }
}
