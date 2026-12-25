/**
 * **The rules for types hold in every package** (CODE-PRINCIPLES §1 Types). The reader is `types-rules.mjs`; each rule has
 * a planted fault here, so one that stopped finding would say so.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { posix } from '../scripts/fs-path.mjs';
import { typeFaults } from './types-rules.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const textOf = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const files = globSync('packages/{*,components/*}/src/**/*.ts', { cwd: root }).map(posix).sort();

/** What each package's build and types are made from, as one text. */
const manifests = new Map();
for (const file of globSync('packages/{*,components/*}/{rollup.config.js,package.json,tsconfig.json}', { cwd: root }).map(posix)) {
  const dir = file.slice(0, file.lastIndexOf('/'));
  manifests.set(dir, `${manifests.get(dir) ?? ''}\n${textOf(file)}`);
}
/** Built on its own, so what it exports is given out. */
const isEntry = (file) => {
  const [dir, path] = file.split('/src/');
  return /(?:^|\/)index\.ts$/.test(path) || (manifests.get(dir)?.includes(`src/${path}`) ?? false);
};

/** `&` where an interface would say something else: a part is a union, is mapped, has an index signature, or has a member the other has too. */
const NOT_EXTENDED = [
  'packages/components-utils/src/plain-wait.ts Marked',
  'packages/components/code-editor/src/live/live.ts LiveOptions',
  'packages/components/dialog/src/dialog/hear.ts Realm',
  'packages/components/field/src/element.ts Form',
  'packages/components/field/src/field/choose.ts Validity',
  'packages/components/inline-edit/src/element.ts Served',
  'packages/components/inline-edit/src/plain.ts Served',
  'packages/components/markdown-editor/src/live/live.ts LiveOptions',
  'packages/components/markdown-editor/src/markdown-editor/serve.ts Controls',
  'packages/components/markdown-editor/src/markdown-editor/swap.ts Given',
  'packages/components/relative-time/src/plain.ts Kept',
  'packages/components/rich-text-editor/src/rich-text-editor/swap.ts Given',
  'packages/core/src/modules/init.ts Moving',
  'packages/core/src/types.ts DefineOptions',
  'packages/directives/src/types.ts AnyDirective',
  'packages/field-editor/src/suggestions.ts Held',
  'packages/shared-utils/src/after-move.ts Prototype',
  'packages/ssr/src/vera/shim.ts Linked',
];

/** Types nothing uses, and one without its comment. An entry goes when its type does; none is added. */
const KNOWN = {
  unused: [
    'packages/components/kanban/src/types.ts KanbanPlace',
    'packages/components/kanban/src/types.ts KanbanReason',
    'packages/renderer/src/types.ts LightRun',
    'packages/renderer/src/types.ts Part',
  ],
  undocumented: ['packages/core/src/store/store.ts Mine'],
};

const NONE = { undocumented: [], outside: [], alone: [], hidden: [], unused: [], and: [], enums: [], declarations: [], any: [], bare: [], inside: [], open: [] };

test('every package keeps the rules for types', () => {
  const { faults, types } = typeFaults(new Map(files.map((file) => [file, textOf(file)])), isEntry);
  assert.ok(files.length >= 1400 && types >= 1100, `read ${files.length} files and ${types} types; the walk is broken`);
  for (const list of Object.values(faults)) list.sort();
  assert.deepEqual(faults, { ...NONE, ...KNOWN, and: NOT_EXTENDED });
});

const DOC = '/** Said. */\n';
/** A package that keeps every rule, and one change for each fault. */
const kept = new Map([
  ['packages/x/src/index.ts', "export { run } from './run.js';\nexport type { Given } from './types.js';\n"],
  ['packages/x/src/run.ts', "import type { Given, Held } from './types.js';\nconst KEY = '_$key$';\n/** Said. */\nexport type Marked = { [KEY]?: Held };\ntype Own = { a: 1 };\ninterface More extends Own { b: 2 }\nexport const run = (given: Given): More & Marked => given as never;\n"],
  ['packages/x/src/use.ts', "import type { Marked } from './run.js';\nimport { run } from './run.js';\nexport const use = (it: Marked) => run(it as never);\n"],
  ['packages/x/src/types.ts', `import type { Far } from 'far';\n${DOC}export type Given = { far: Far };\n${DOC}export type Held = { a: 1 };\n`],
]);
const isIndex = (file) => file.endsWith('/index.ts');
const found = (file, change) => typeFaults(new Map([...kept, [file, change(kept.get(file) ?? '')]]), isIndex).faults;
const [RUN, TYPES] = ['packages/x/src/run.ts', 'packages/x/src/types.ts'];

test('a package that keeps them has no fault, and a type written with a value stays beside it', () => {
  assert.deepEqual(typeFaults(kept, isIndex), { faults: NONE, types: 5 });
});

test('each rule finds its fault (planted)', () => {
  const plants = {
    undocumented: [TYPES, (text) => text.replace(DOC, ''), 'packages/x/src/types.ts Given'],
    outside: [RUN, (text) => text.replace('[KEY]?: Held', 'held?: Held'), 'packages/x/src/run.ts Marked'],
    alone: [RUN, (text) => text.replace('type Own', `${DOC}export type Own`), 'packages/x/src/run.ts Own'],
    hidden: [RUN, (text) => `${text}export const options = { go(this: Own) {} };\n`, 'packages/x/src/run.ts Own'],
    unused: [TYPES, (text) => `${text}${DOC}export type Left = 1;\n`, 'packages/x/src/types.ts Left'],
    and: [RUN, (text) => text.replace('interface More extends Own { b: 2 }', 'type More = Own & { b: 2 };'), 'packages/x/src/run.ts More'],
    enums: [RUN, (text) => `${text}enum Kind { A }\n`, 'packages/x/src/run.ts Kind'],
    declarations: ['packages/x/src/far.d.ts', () => "declare module 'far';\n", 'packages/x/src/far.d.ts'],
    any: [RUN, (text) => `${text}const loose: any = 1;\n`, 'packages/x/src/run.ts line 8'],
    bare: [RUN, (text) => text.replace('import type', 'import'), 'packages/x/src/run.ts Given', 'packages/x/src/run.ts Held'],
    inside: [TYPES, (text) => `export type { Marked } from './run.js';\n${text}`, 'packages/x/src/types.ts packages/x/src/run.ts'],
    open: [RUN, (text) => `${text}interface Loose { a: 1 }\n`, 'packages/x/src/run.ts Loose'],
  };
  assert.deepEqual(Object.keys(plants).sort(), Object.keys(NONE).sort(), 'every rule has its plant');
  for (const [rule, [file, change, ...at]] of Object.entries(plants)) assert.deepEqual(found(file, change), { ...NONE, [rule]: at }, rule);
});

test('a type an exported method has as its `this` is exported, though no file imports it', () => {
  assert.deepEqual(found(RUN, (text) => `${text.replace('type Own', `${DOC}export type Own`)}export const options = { go(this: Own) {} };\n`), NONE);
});

test('`any` with its line and its reason is allowed', () => {
  assert.deepEqual(found(RUN, (text) => `${text}/** What a page passes is its own. */\n// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the page's\nconst loose: any = 1;\n`), NONE);
});
