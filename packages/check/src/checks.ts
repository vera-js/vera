import type { Problem } from './report.js';
import type { Source } from './source.js';

/** A module as the checks read it. `at` places found in it are turned into lines by the run. */
export type Module = { file: string; source: Source };
/** A problem before its sentence and its place are written: what the code's sentence takes, and where in the module it is. */
export type Found = { code: string; level: Problem['level']; module: Module; at: number; subject: string; args: string[] };

const imports = (modules: Module[], from: string): boolean => modules.some(({ source }) => source.imports.some((each) => each.from === from));

/** `wire` of `@verajs/inserts` in an app that also uses core. Alone it is right: the package's own registry. */
export const wireFromInserts = (modules: Module[]): Found[] =>
  !imports(modules, '@verajs/core') ? [] : modules.flatMap((module) =>
    module.source.imports
      .filter(({ from, names }) => from === '@verajs/inserts' && names.some(({ imported }) => imported === 'wire'))
      .map(({ at }) => ({ code: 'check-wire-from-inserts', level: 'error', module, at, subject: 'wire', args: [] })));
