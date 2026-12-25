/** The types that more than one file of the package uses, or that it gives out. */

/** `onlyCalled`: the file does nothing with it but call it, so its calls are all there is. */
export type Name = { imported: string; local: string; onlyCalled: boolean };

/** One `import`, `import()` or re-export of a module. */
export type Import = {
  from: string;
  /** Where the statement or the `import()` starts. */
  at: number;
  /** `import('…')`: run when the line is, where a static one runs before the module. */
  dynamic: boolean;
  /** `*` for a whole namespace, `default` for the default. None for a re-export, or an import for its effect alone. */
  names: Name[];
};

/** An object literal passed to a call. `open`: it also holds a spread or a computed key, which cannot be read. */
export type Options = { at: number; open: boolean; keys: { name: string; at: number }[] };

/** `init(this, { mode: 'open' })`, by what it was imported as and from where. `list`: where the first argument is an array of imported names alone, each as it is or called with nothing but objects written there, what each is. */
export type Call = { from: string; name: string; at: number; args: (Options | undefined)[]; list: { from: string; name: string }[] | undefined };

/** A module's own imports, and the calls it makes to what it imported. `open`: an `import()` of a computed name, which may load anything. `tags`: the elements it defines, by a name written out. */
export type Source = { imports: Import[]; calls: Call[]; open: boolean; tags: string[] };

/** A module as the checks read it. `jsx`: a block the JSX loader compiles in the page. */
export type Module = { file: string; source: Source; jsx: boolean };

/** One mistake found. `code` names it for good; `level` decides the exit code. */
export type Problem = { code: string; level: 'error' | 'warning'; file: string; line: number; column: number; subject: string; message: string; fix: string };

/** A problem before its sentence and its place are written: what the code's sentence takes, and where in the file it is. */
export type Found = { code: string; level: Problem['level']; file: string; at: number; subject: string; args: string[] };

/** Which version of a package an app uses, against the one in `known.json`: that one, another, or nothing here says. */
export type Standing = 'known' | 'other' | 'unsaid';

/** Specifier → address, `null` where the map blocks it. */
export type Names = Map<string, URL | null>;

/** A page's import maps, joined as the browser joins them. Scopes are kept longest first, the order they are asked in. */
export type ImportMap = { imports: Names; scopes: [prefix: string, names: Names][] };

/**
 * Per package: the version read; for each of its bundles by file name, the names it still imports; and for each call that takes
 * options, which argument they are and their names (`schema.json`). `draws`: the tag its main bundle defines, where that
 * component puts nothing on a page without a renderer. `known.json`.
 */
export type Known = Record<string, { version: string; files: Record<string, string[]>; draws?: { tag: string; files: string[] }; calls?: Record<string, { argument: number; options: string[] }> }>;

/** A file of a package's `dist`, as the release has it: what it needs, and the element it draws, if any. */
export type Bundle = { package: string; version: string; needs: string[]; draws?: string | undefined };

/** What a page loads, one module or bundle each, with the static imports it runs after. `at` and `by`: the first import that reached it. */
export type Loaded = { module?: Module; bundle?: Bundle; needs: Loaded[]; by?: Loaded; at?: number; isUnread?: boolean };

/** A page as the import-map check reads it. */
export type Page = {
  file: string;
  /** Each import map's text, and where it starts. */
  maps: { text: string; at: number }[];
  /** `<base href>`, as written. */
  base: string | undefined;
  /** Its module scripts in order: the address one loads, as written, or the module written in the page itself. */
  scripts: (string | Module)[];
  /** The custom tags written in it, outside a `<template>`. */
  tags: Set<string>;
  /** It holds what does not run in the page's order (an `async` module, a JSX block), or a shadow root the server drew. */
  unordered: boolean;
  /** It also holds what this did not follow: a script that is no module and may load one, or a module that could not be read. */
  open: boolean;
};

/** What a run read, and what it could not, so a silence is never taken for an answer. */
export type Report = {
  version: string;
  problems: Problem[];
  /** Vera's packages met in the pages, the modules or the lockfile. */
  packages: string[];
  read: { pages: number; modules: number; lockfile: string | null };
  notRead: { file: string; line: number; why: string }[];
};

/** Reads one module's text, or throws what the parser throws. */
export type Read = (text: string, file: string) => Source;
