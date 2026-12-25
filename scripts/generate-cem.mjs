/**
 * **Every component's names as a file beside it, generated from its declared surfaces.** For one with an element it is
 * `custom-elements.json`, the ecosystem-standard Custom Elements Manifest, which editors and docs tooling read. One with no
 * element (`"vera": { "kind": "attribute" }`) has `components.json`, in a shape of our own (`namesOf`): each entry of the
 * standard's is read as a tag. One script for every package, so a second component cannot drift from the first.
 *
 *   node scripts/generate-cem.mjs                       → every package whose package.json names one: `customElements`, or `vera.surface`
 *   node scripts/generate-cem.mjs packages/components/x → that package only
 *   … --check                                           → refuse, naming the package, when a committed file is stale
 *
 * A package's surfaces are the objects exported by its `src/**\/surface.ts` files (`as const satisfies ComponentSurface`
 * or, with no `tag`, `AttributeSurface`, from `@verajs/shared-types`). A package that names a manifest and has no surface of
 * its kind, or a surface with an empty description, is refused rather than skipped: skipping is a manifest declared and never
 * generated. With `--check` it refuses when the committed file disagrees with the declarations, so any surface change
 * is a visible diff in review and a silent one fails the gate.
 *
 * One with an element and a plain form, a mark on the page's own element (`src/**\/surface.plain.ts`, an `AttributeSurface`), has that beside `modules`, as
 * `vera-plain`, in `components.json`'s shape: no reader takes a mark for an attribute of the tag, and the day the tag goes it is that file as it stands.
 *
 * Slots, CSS parts and CSS custom properties are first-class CEM fields; our `states` vocabulary rides along as a
 * `vera-states` extension field, because a `data-state` value is API too, and so does `markup`, as `vera-markup`: what the
 * page writes on its own nodes inside the element.
 */
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ROOT, packageDirs } from './packages.mjs';
import { posix } from './fs-path.mjs';

/** `vera-select` → `VeraSelect`. */
const className = (tag) =>
  tag
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('');

/** One declared surface as a CEM module. */
const moduleOf = (path, surface) => ({
  kind: 'javascript-module',
  path,
  declarations: [
    {
      kind: 'class',
      customElement: true,
      tagName: surface.tag,
      name: className(surface.tag),
      description: surface.description,
      attributes: surface.attributes.map(({ name, description }) => ({ name, description })),
      members: [
        ...surface.properties.map(({ name, type, description }) => ({ kind: 'field', name, type: { text: type }, description })),
        ...(surface.methods ?? []).map(({ name, description }) => ({ kind: 'method', name, description })),
      ],
      events: surface.events.map(({ name, detail, description }) => ({
        name,
        type: { text: `CustomEvent<${detail}>` },
        description,
      })),
      slots: surface.slots.map(({ name, description }) => ({ name, description })),
      cssParts: surface.parts.map(({ name, description }) => ({ name, description })),
      cssProperties: surface.tokens.map((name) => ({ name })),
      'vera-states': surface.states,
      ...(surface.markup && { 'vera-markup': surface.markup }),
      'vera-custom-states': surface.customStates ?? [],
    },
  ],
});

/**
 * The names of a package with no element, to be read by a tool. `schemaVersion` rises when a field changes or goes; a new one does not raise it.
 * `entries` is what can be imported, `components` the surfaces as they are written (`AttributeSurface`), each with its `name`: the attribute
 * that marks it.
 */
const namesOf = (pkg, surfaces) => ({ schemaVersion: 1, package: pkg.name, ...marksOf(Object.keys(pkg.exports), surfaces) });

const marksOf = (entries, surfaces) => ({ entries, components: surfaces.map((surface) => ({ name: surface.attributes[0].name, ...surface })) });

/** What a page imports for a plain form: its entries and the sheet it links. */
const isPlain = (entry) => entry.startsWith('./plain') || entry.endsWith('.css');

/**
 * A package's manifest text and where it goes, from its package.json and its surface files.
 *
 * @param {string} dir The package's directory, relative to the root with `/` (`packages/components/select`)
 * @return {Promise<{ target: string, text: string, count: number }>} The manifest's path, its text, and how many
 *   components it declares
 */
const manifestOf = async (dir) => {
  const pkg = JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
  const file = fileOf(pkg);
  const declares = pkg.customElements === undefined ? 'vera.surface' : 'customElements';
  /** With `/` on every platform (`globSync` answers `\` on Windows), so a message names the file the same way everywhere. */
  const files = globSync('src/**/surface.ts', { cwd: `${ROOT}${dir}` })
    .map(posix)
    .sort();
  /**
   * By identity, across every file: one surface exported under two names (`export default xSurface` beside its named
   * export) or re-exported by another surface.ts is one element, and would otherwise be two modules that generate and
   * --check agree on.
   */
  const read = async (sources, tagged) => {
    const found = new Set();
    for (const source of sources)
      for (const value of Object.values(await import(pathToFileURL(`${ROOT}${dir}/${source}`).href)))
        if (value && typeof value === 'object' && (tagged ? typeof value.tag === 'string' : value.tag === undefined && value.attributes?.length > 0)) {
          if (typeof value.description !== 'string' || value.description.trim() === '')
            throw new Error(`${dir}/${source}: ${value.tag === undefined ? value.attributes[0].name : `<${value.tag}>`} has an empty description; write what it is before its manifest is generated`);
          found.add(value);
        }
    return [...found];
  };
  const surfaces = await read(files, declares === 'customElements');
  if (surfaces.length === 0)
    throw new Error(`${dir} declares ${declares} but exports no surface from src/**/surface.ts; declare one, or stop declaring the manifest`);
  const marked = await read(globSync('src/**/surface.plain.ts', { cwd: `${ROOT}${dir}` }).map(posix).sort(), false);
  if (marked.length === 0 && declares === 'customElements' && pkg.exports?.['./plain'] !== undefined) throw new Error(`${dir} has a ./plain entry and no src/**/surface.plain.ts that says its names`);
  const manifest =
    declares === 'vera.surface'
      ? namesOf(pkg, surfaces)
      : {
          schemaVersion: '1.0.0',
          readme: '',
          modules: surfaces.map((surface) => moduleOf(`dist/development/${pkg.filename}.js`, surface)),
          ...(marked.length > 0 && { 'vera-plain': marksOf(Object.keys(pkg.exports).filter(isPlain), marked) }),
        };
  return { target: `${dir}/${file}`, text: `${JSON.stringify(manifest, null, 2)}\n`, count: surfaces.length };
};

/** The file a package.json names, or undefined. */
const fileOf = ({ customElements, vera }) => customElements ?? vera?.surface;

const check = process.argv.includes('--check');
const given = process.argv.slice(2).filter((arg) => arg !== '--check');
const dirs = given.length
  ? given
  : packageDirs().filter((dir) => fileOf(JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'))));
/** The floor: a walk that found no component would check nothing and say so cleanly. */
if (dirs.length === 0) throw new Error('no package names a manifest: the walk is broken, not the manifests');
process.stdout.write(`manifests for: ${dirs.join(', ')}\n`);

const stale = [];
for (const dir of dirs) {
  const { target, text, count } = await manifestOf(dir);
  if (check) {
    let current = null;
    try {
      current = readFileSync(ROOT + target, 'utf8');
    } catch {
      /* missing is drift too */
    }
    if (current !== text) stale.push(dir);
  } else {
    writeFileSync(ROOT + target, text);
    process.stdout.write(`wrote ${target} (${count} component${count === 1 ? '' : 's'}).\n`);
  }
}
if (stale.length) {
  process.stderr.write(
    `A manifest is out of date with the declared surfaces in: ${stale.join(', ')}. A surface changed without ` +
      `it; run \`node scripts/generate-cem.mjs ${stale.join(' ')}\` and commit the diff (which is the review ` +
      'artifact for the API change).\n'
  );
  process.exit(1);
}
if (check) process.stdout.write('every manifest matches its declared surfaces.\n');
