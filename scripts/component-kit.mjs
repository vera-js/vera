/**
 * **A component as one file a person edits** (`@vera-components/<name>/kit`): its tag, its look as readable `static styles`, and what it does from the
 * package's `./behavior`, which is the tag's own code. Written from the sheet the tag adopts, so the two have one source.
 *
 *   node scripts/component-kit.mjs            → kit/vera-<name>.js, and its .d.ts, of every package that has the entry and a tag of its own (a look alone: component-kit-look.mjs)
 *   node scripts/component-kit.mjs --check    → fails, naming each file that is not what its source gives
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, posix } from 'node:path';
import { buildSync } from 'esbuild';
import { ROOT, packageDirs } from './packages.mjs';
import { withDependencies } from './component-dependencies.mjs';
import { lastValues, parse, write } from './component-kit-css.mjs';
import { typesOf } from './component-kit-types.mjs';

/** A line of the top comment that a page builder reads as a field of its own: no description of ours may make one. */
export const FIELD = /^ \*\s*(?:label|icon|group|categories|tags|order|blocks):/m;
const manifestOf = (dir) => JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'));

/** The packages with a `./kit` entry whose tag has a source here: a look alone (`vera.kind: attribute`) has its file from `component-kit-look.mjs`. */
export const kits = () => packageDirs().filter((dir) => dir.startsWith('packages/components/') && manifestOf(dir).exports?.['./kit'] && manifestOf(dir).vera?.kind !== 'attribute');

const CALL = /adoptOwnSheet\(host, SHEET, (\w+)(?:, (\w+))?\)/;

/** The text a module of `dir` exports under `name`, as `element.ts` imports it. */
const textOf = async (dir, source, name) => {
  const from = [...source.matchAll(/import \{([^}]*)\} from '(\.[^']*)'/g)].find(([, names]) => names.split(',').some((each) => each.trim() === name));
  if (!from) throw new Error(`${dir}: ${name} is not imported by element.ts`);
  const { outputFiles } = buildSync({
    absWorkingDir: ROOT, stdin: { contents: `export { ${name} } from './${posix.join(dir, 'src', from[2]).replace(/\.js$/, '.ts')}';`, resolveDir: ROOT },
    bundle: true, write: false, format: 'esm', define: { __DEV__: 'false' }, external: ['@verajs/core'], logLevel: 'silent',
  });
  const text = (await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text.replace(/^import\b[^;]*;/gm, '')).toString('base64')}`))[name];
  if (typeof text !== 'string') throw new Error(`${dir}: ${name} is no text`);
  return text;
};

/** Where `data-vera-<name>` stands on a node in the tag and not on the tag, or on both (`BOTH`): there the mark is written as it is. Read from their demos in a browser. */
const INSIDE = new Set(['avatar', 'button', 'checkbox', 'command-palette', 'data-grid', 'inline-edit', 'input', 'kbd', 'menu', 'notification-center', 'otp-input', 'progress', 'range', 'spinner', 'switch']);
const BOTH = new Map([['vera-menu', 'data-vera-menu'], ['vera-alert', 'data-vera-alert-word?']]);
/** Those whose sheet is empty for another reason than that nothing of theirs has a look: the live editor brings it. */
const LOOKED_BY_BEHAVIOR = new Set(['vera-code-editor', 'vera-markdown-editor', 'vera-rich-text-editor']);
/** What else a component writes on its tag to say which look it has. */
const MORE = new Map([['vera-range', ['data-vera-range-pair?']], ['vera-input', ['data-vera-input-stepper?']], ['vera-toolbar', ['data-vera-toolbar-row?']]]);
/** The marks that stand on the tag itself, each written as `:host`. */
const marksOf = (tag) => [`data-${tag}-host`, ...(INSIDE.has(tag.replace(/^vera-/, '')) ? [] : [`data-${tag}`]), ...(MORE.get(tag) ?? [])];

/** Text with a look of the page's own, and three editors whose parts bring theirs: the file has an empty rule to begin with. */
const SHEETLESS = new Set(['vera-code-editor', 'vera-markdown-editor', 'vera-rich-text-editor', 'vera-icon', 'vera-format-number', 'vera-local-time', 'vera-relative-time']);

/** `<vera-select>` is a class of its own, which draws in a shadow root or, with `light`, in the page: its sheet serves both, so it is written as it stands. */
const selectOf = async (dir) => {
  const { name, version, description } = manifestOf(dir);
  /**
   * The sheet says a few rules for `:host` and for `:scope`. `@verajs/styles` writes `:host` as the scope's root in the page, so the second says it again, and with
   * no `@scope` it is the page's own `<html>`. The file has the first alone.
   */
  const said = await textOf(dir, "import { SELECT_STYLES } from './select/styles.js'", 'SELECT_STYLES');
  const text = said.replace(/^ *:where\(:scope[^{]*\{[^}]*\}\n/gm, (rule, at) => (/,\s*$/.test(said.slice(0, at)) ? rule.slice(rule.indexOf('{')) : '')).replace(/,\s*\{/g, ' {');
  if (!said.includes(':scope') || text.includes(':scope')) throw new Error(`${dir}: its sheet says :scope otherwise than this script reads it`);
  if (/[\\`]|\$\{/.test(text)) throw new Error(`${dir}: its sheet holds what a css text can't carry`);
  return `/**
 * ${name} ${version}
 *
 * <vera-select>: ${description.split(/(?<=[.:])\s/)[0].replace(/[:.]$/, '')}.
 * How it looks is \`static styles\`, here. What it does is ${name}/behavior.
 */
import { css } from '@verajs/styles';
import { VeraSelect as Behavior } from '${name}/behavior';

export class VeraSelect extends Behavior {
  static styles = css\`
${lastValues(text).replace(/^\n|\s+$/g, '').replace(/^(?=.)/gm, '  ')}
  \`;
}

if (!customElements.get('vera-select')) customElements.define('vera-select', VeraSelect);
`;
};

/**
 * Rules of a sheet that the behavior brings beside the look (`[module, name, which]`) and that say again what the look says. There the later sheet wins; in the page the
 * kit file's rules stand in `@scope`, which wins over a rule without at the same weight, so they are said here too.
 */
const BESIDE = new Map([['vera-tree', ['./tree/checks-styles.js', 'CHECKS_LOOK', '[data-vera-part="rename"]']]]);
const besideOf = async (dir, tag) => {
  if (!BESIDE.has(tag)) return '';
  const [from, name, which] = BESIDE.get(tag);
  const found = parse(await textOf(dir, `import { ${name} } from '${from}'`, name)).filter(({ head }) => head.includes(which));
  if (found.length === 0) throw new Error(`${dir}: ${name} says nothing of ${which}`);
  return found.map(({ head, body }) => `${head}{${body.join(';')}}`).join('');
};

/** The kit file of the package at `dir`; `said` is given a line for each rule that couldn't be joined with another of its selectors. */
export const kitOf = async (dir, said = undefined) => {
  const { name, version, description } = manifestOf(dir);
  if (name === '@vera-components/select') return selectOf(dir);
  const source = readFileSync(join(ROOT, dir, 'src/element.ts'), 'utf8');
  const tag = /tag: '([^']+)'/.exec(source)?.[1];
  const call = CALL.exec(source);
  if (!tag || (!call && !SHEETLESS.has(tag))) throw new Error(`${dir}: no ${tag ? 'host sheet' : 'tag'} in element.ts`);
  const sheet = !call ? ':host{}' : (await textOf(dir, source, call[1])) + (call[2] ? await textOf(dir, source, call[2]) : '') + (await besideOf(dir, tag));
  /** A sign written by its number is written as itself, so the file has no backslash and reads the same whatever `css` does with one. */
  let css = write(parse(sheet), marksOf(tag), BOTH.get(tag), '    ', (selectors) => said?.(`${name}: two rules stay for ${selectors}, a rule between them competes with both`)).replace(/\\([\da-f]{1,6}) ?/gi, (all, code) => {
    const sign = String.fromCodePoint(parseInt(code, 16));
    if (/[\p{Cc}"'\\`]/u.test(sign)) throw new Error(`${dir}: ${all} written as itself would end the string it stands in`);
    return sign;
  });
  /** `css` reads what stands between the backticks as JavaScript does. */
  /** An empty rule to begin with has one line of its own. */
  css = css.replace(/\{\n\s*\n/g, '{\n');
  if (/[\\`]|\$\{/.test(css)) throw new Error(`${dir}: its sheet holds a backslash, a backtick or \${, which a css\`\` text can't carry`);
  const [options, setup] = [/export const (\w*options)\b/i, /export const (\w*setup)\b/i].map((name) => name.exec(source)?.[1]);
  if (!options || !setup) throw new Error(`${dir}: element.ts exports no options or no setup`);
  const Class = tag.replace(/(?:^|-)([a-z])/g, (_, letter) => letter.toUpperCase());
  /** Every one of these draws in the page. Said in the file, for whoever reads it there, and whatever an app's own default is. */
  if (/^\s*shadow:/m.test(source)) throw new Error(`${dir}: its options name a root of its own, which its kit file has to say`);
  const nests = manifestOf(dir).vera?.kit ?? [];
  const isEmpty = css.trim() === ':host {\n    }';
  const look = !isEmpty ? 'How it looks is `static styles`, here.' : LOOKED_BY_BEHAVIOR.has(tag) ? 'Its look comes with its behavior; `static styles`, here, begins empty.' : 'It has no look of its own; `static styles`, here, begins empty.';
  return `/**
 * ${name} ${version}
 *
 * <${tag}>: ${description.split(/(?<=[.:])\s/)[0].replace(/[:.]$/, '')}.
 * ${look} What it does is ${name}/behavior.
 */
import { define } from '@verajs/core';
import { css } from '@verajs/styles';
${nests.map((each) => `import '${each}/kit';\n`).join('')}import { ${options}, ${setup} } from '${name}/behavior';

export class ${Class} extends define({ ...${options}, shadow: false, register: false }, ${setup}) {
  static styles = css\`
${lastValues(css)}
  \`;
}

if (!customElements.get('${tag}')) customElements.define('${tag}', ${Class});
`;
};

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const check = process.argv.includes('--check');
  const stale = [];
  const dirs = kits();
  if (dirs.length === 0) throw new Error('no package has a ./kit entry');
  for (const dir of dirs) {
    const file = join(ROOT, dir, manifestOf(dir).exports['./kit']);
    const text = await withDependencies(await kitOf(dir, check ? undefined : console.log), dirname(file));
    if (FIELD.test(text)) throw new Error(`${dir}: a line of its top comment reads as a field: ${FIELD.exec(text)[0]}`);
    for (const [as, said] of [[file, text], [file.replace(/\.js$/, '.d.ts'), typesOf(text, manifestOf(dir).name, true)]]) {
      if (existsSync(as) && readFileSync(as, 'utf8') === said) continue;
      if (check) stale.push(basename(as));
      else {
        mkdirSync(dirname(as), { recursive: true });
        writeFileSync(as, said);
        console.log(`wrote ${basename(as)}`);
      }
    }
  }
  if (stale.length > 0) {
    console.error(`stale, run node scripts/component-kit.mjs: ${stale.join(', ')}`);
    process.exit(1);
  }
  console.log(`${dirs.length} kit files and their types${check ? ' are what their sources give' : ''}`);
}
