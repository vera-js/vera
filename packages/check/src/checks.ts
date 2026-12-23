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
