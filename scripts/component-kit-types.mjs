/**
 * **The types of a kit file**, `kit/vera-<name>.d.ts` beside `kit/vera-<name>.js`: TypeScript finds it there by itself, so `import { VeraDialog } from '@vera-components/dialog/kit'`
 * has a type and `exports` needs no word on it. What an element has and sends is typed by the package's own entry, and is taken from there: one source for the tag and the file.
 * Where that entry has no tag (a look, or a behavior by a mark) the props are the attributes that the file declares. Written and checked by both kit scripts.
 */
const STATIC = {
  dependencies: ['/** The packages that a page loads for the tag: what this file needs when it runs. */', 'dependencies: readonly string[]'],
  styles: ['/** The look, wired by `@verajs/styles`. A class that extends this one may have its own. */', 'styles: unknown'],
};
/** Only on a file that says it: where it is absent, nothing is known. */
const OPTIONAL = ['/** Drawn by a server, the tag needs no script at all: measured in three engines. Read it as the class\'s own field. */', 'hydrationOptional: true'];
const camel = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

/** The declaration for the kit file whose text is `text`. `own`: the entry `pack` types the tag itself. */
export const typesOf = (text, pack, own) => {
  const tag = /customElements\.define\('([^']+)'/.exec(text)?.[1];
  const Class = /^export class (\w+) /m.exec(text)?.[1];
  if (tag === undefined || Class === undefined) throw new Error(`${pack}: its kit file defines no tag, or exports no class`);
  const { dependencies, styles } = STATIC;
  const said = /^ {2}static hydrationOptional = true;$/m.test(text) ? [dependencies, OPTIONAL, styles] : [dependencies, styles];
  const statics = (indent, before) => said.flatMap(([said, field]) => [`${indent}${said}`, `${indent}${before}${field};`]).join('\n');
  if (own)
    return `/** \`<${tag}>\` as the class in \`./${tag}.js\`. Its properties and its events are typed by the package's own entry. */
import '${pack}';

type Host = HTMLElementTagNameMap['${tag}'];

export declare const ${Class}: {
  new (): Host;
  prototype: Host;
${statics('  ', '')}
};
export type ${Class} = Host;
`;
  const list = /^const options = \{.*\battributes: \[([^\]]*)\]/m.exec(text)?.[1];
  if (list === undefined) throw new Error(`${pack}: its kit file declares no attributes`);
  const props = [...list.matchAll(/'([^']+)'/g)].map(([, name]) => `  ${camel(name)}: string | null;\n`).join('');
  return `/** \`<${tag}>\` as the class in \`./${tag}.js\`. */
import '${pack}';

export declare class ${Class} extends HTMLElement {
${statics('  ', 'static ')}
${props}}

declare global {
  interface HTMLElementTagNameMap {
    '${tag}': ${Class};
  }
}
`;
};
