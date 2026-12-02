/**
 * **An attribute package's look as a CSS file, taken from the bytes that ship.**
 *
 *   node scripts/attribute-css.mjs packages/components/<name>   → dist/<filename>.css
 *   … --print                                                   → the text, nothing written
 *
 * An attribute package adopts its sheet into the document when its module runs, and a module runs after the first
 * paint, so a server-rendered page paints once without the look and then jumps (a served autosize textarea read 37px
 * at the first frame and 210px once adopted, on Chromium, Firefox and WebKit). A `<link>` in the head styles the first
 * paint, so the package also ships its sheet as a file. There is one source: the built `.min.js` is imported against
 * a stand-in document that records the text the package hands `replaceSync`, and that text is the file. The file can
 * therefore never say anything the module does not. `capture` is exported so a package suite can hold the written file
 * to it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ROOT } from './packages.mjs';

/**
 * The sheet text a built bundle adopts into a document, recorded from a stand-in document.
 *
 * @param {string} bundle Absolute path of the built `.min.js`
 * @returns {Promise<string>}
 */
export const capture = async (bundle) => {
  const said = [];
  class Sheet {
    replaceSync(text) {
      said.push(text);
    }
  }
  /** An attribute package may also listen (a tooltip): on the document and its root element, which hear nothing here; or read what is there already (an image), which is nothing. */
  const addEventListener = () => {};
  const stand = { nodeType: 9, adoptedStyleSheets: [], defaultView: { CSSStyleSheet: Sheet }, documentElement: { addEventListener }, addEventListener, querySelectorAll: () => [] };
  stand.getRootNode = () => stand;
  const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { value: stand, configurable: true, writable: true });
  try {
    /** A query of its own, so a second capture in one process runs the module again. */
    await import(`${pathToFileURL(bundle).href}?capture=${Date.now()}-${Math.random()}`);
  } finally {
    if (had) Object.defineProperty(globalThis, 'document', had);
    else delete globalThis.document;
  }
  if (said.length !== 1) throw new Error(`${bundle} adopted ${said.length} sheets at import, not one`);
  return said[0];
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, flag] = process.argv.slice(2);
  if (!dir) throw new Error('usage: node scripts/attribute-css.mjs packages/components/<name> [--print]');
  const manifest = JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8'));
  if (manifest.vera?.kind !== 'attribute') throw new Error(`${dir} is not an attribute package`);
  const text = await capture(`${ROOT}${dir}/dist/${manifest.filename}.min.js`);
  if (flag === '--print') process.stdout.write(text + '\n');
  else writeFileSync(`${ROOT}${dir}/dist/${manifest.filename}.css`, text + '\n');
}
