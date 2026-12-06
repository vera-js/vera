/**
 * Serves one markup through the scan page in a FRESH process and prints what the server said, as JSON. ssr says each
 * warning once per process, so a run that has already heard `ssr-markup-foreign-end` cannot hear it again: the
 * component-scan oracle asks here, once per case it would otherwise fail (see `ssr-component-scan`).
 */
import { renderToString } from '@verajs/ssr';

const said = [];
console.warn = (...args) => said.push(args.join(' '));
globalThis.__SCAN_MARKUP = process.argv[2];
const { html } = await renderToString(new URL('./scan-ssr.js', import.meta.url), {});
process.stdout.write(JSON.stringify({ said, html }));
