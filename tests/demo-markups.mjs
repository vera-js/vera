/**
 * **Every component package's demo markup, read from the package**, so a test over all of them covers a new one by itself:
 * the states of its `demo.ts` (`componentDemos`, what the components page is generated from), or, for an attribute package,
 * which has none, the markup in its README's examples: an `html` block, or a template literal a script block writes to
 * `innerHTML`. `modules` are the development bundles the markup needs, as paths from the repo root, and `wires` those of the
 * modules a state wires for itself, with the name of the export. `kit` is the file of a component's `./kit`, where it has a tag of its own.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { componentDemos } from '../examples/components/page.mjs';

/** The markup in a README's examples. */
export const readmeMarkups = (readme) =>
  [...readme.matchAll(/^```(html|js)\r?\n([\s\S]*?)^```/gm)].flatMap(([, kind, code]) => (kind === 'html' ? [code] : [...code.matchAll(/\.innerHTML = `([^`]*)`/g)].map(([, markup]) => markup)));

/**
 * @param {string} root The repo root, with its last slash
 * @returns {Promise<{ name: string, modules: string[], wires: { from: string, name: string }[], states: string[], kit?: string }[]>} In name order
 */
export const demoMarkups = async (root) => {
  const demos = await componentDemos(root);
  const base = `${root}packages/components/`;
  /** A tag's package: a demo may use another component. A package's second tag is not its name. */
  const packageOf = new Map(demos.filter(({ surface }) => surface?.tag).map(({ name, surface }) => [surface.tag, name]));
  const names = readdirSync(base).filter((name) => existsSync(`${base}${name}/package.json`)).sort();
  const manifests = new Map(names.map((name) => [name, JSON.parse(readFileSync(`${base}${name}/package.json`, 'utf8'))]));
  /** The marks an attribute package styles are its name's. */
  const marked = names.filter((name) => manifests.get(name).vera?.kind === 'attribute');
  /** `@vera-components/x/y`, or `x`: its development bundle. */
  const bundle = (name, entry = '.') => `packages/components/${name}/${manifests.get(name).exports[entry].development.slice(2)}`;
  return names.map((name) => {
    const shown = demos.filter((demo) => demo.name === name).flatMap(({ demo }) => demo.states);
    const states = marked.includes(name) ? readmeMarkups(readFileSync(`${base}${name}/README.md`, 'utf8')) : shown.map(({ markup }) => markup);
    const text = states.join('\n');
    const used = new Set([name]);
    for (const [, tag] of text.matchAll(/<(vera-[a-z-]+)/g)) if (packageOf.has(tag)) used.add(packageOf.get(tag));
    for (const each of marked) if (new RegExp(`\\sdata-vera-${each}(?![\\w-])`).test(text)) used.add(each);
    const wires = shown.flatMap((state) => state.wires ?? []).map((wire) => {
      const [, component, entry] = wire.from.split('/');
      return { from: bundle(component, `./${entry}`), name: wire.name };
    });
    const file = marked.includes(name) ? undefined : manifests.get(name).exports['./kit'];
    return { name, modules: [...used].sort().map((each) => bundle(each)), wires, states, ...(file === undefined ? {} : { kit: `packages/components/${name}/${file.slice(2)}` }) };
  });
};
