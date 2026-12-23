import type { Known } from './known.js';
import type { Problem } from './report.js';
import type { Source } from './source.js';

/** A module as the checks read it. `jsx`: a block the JSX loader compiles in the page. */
export type Module = { file: string; source: Source; jsx: boolean };
/** A problem before its sentence and its place are written: what the code's sentence takes, and where in the file it is. */
export type Found = { code: string; level: Problem['level']; file: string; at: number; subject: string; args: string[] };

const imports = (modules: Module[], from: string): boolean => modules.some(({ source }) => source.imports.some((each) => each.from === from));

/** `wire` of `@verajs/inserts` in an app that also uses core: `modules` are one app's. Alone it is right, the package's own registry. */
export const wireFromInserts = (modules: Module[]): Found[] =>
  !imports(modules, '@verajs/core') ? [] : modules.flatMap(({ file, source }) =>
    source.imports
      .filter(({ from, names }) => from === '@verajs/inserts' && names.some(({ imported }) => imported === 'wire'))
      .map(({ at }) => ({ code: 'check-wire-from-inserts', level: 'error', file, at, subject: 'wire', args: [] })));

/** An object as `init`'s second argument, where the setup goes: how it was called before core 0.4. */
export const oldInit = (modules: Module[], level: Problem['level']): Found[] =>
  modules.flatMap(({ file, source }) =>
    source.calls
      .filter(({ from, name, args }) => from === '@verajs/core' && name === 'init' && args[1])
      .map(({ args }) => ({ code: 'check-old-init', level, file, at: args[1]!.at, subject: 'init', args: [] })));

/** `@verajs/renderer/slots` is of `@verajs/renderer`. */
const packageOf = (from: string): string => from.split('/').slice(0, 2).join('/');

/** Which version of a package an app uses, against the one in `known.json`: that one, another, or nothing here says. */
export type Standing = 'known' | 'other' | 'unsaid';

/** An option its call does not have, in an object written where the call takes its options. Another version is not judged, and an unsaid one is a warning. */
export const unknownOptions = (modules: Module[], known: Known, standing: (name: string) => Standing): Found[] =>
  modules.flatMap(({ file, source }) =>
    source.calls.flatMap(({ from, name, args }) => {
      const calls = known[packageOf(from)]?.calls;
      const call = calls && Object.hasOwn(calls, name) ? calls[name] : undefined;
      const given = call && args[call.argument];
      if (!given) return [];
      const at = standing(packageOf(from));
      if (at === 'other') return [];
      const against = at === 'known' ? '' : `${packageOf(from)}@${known[packageOf(from)]!.version}`;
      return given.keys
        .filter((key) => !call.options.includes(key.name))
        .map((key): Found => ({ code: 'check-unknown-option', level: against ? 'warning' : 'error', file, at: key.at, subject: key.name, args: [key.name, name, against, call.options.map((option) => `\`${option}\``).join(', ')] }));
    }));
