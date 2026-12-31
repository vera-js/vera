/**
 * **The `./behavior` entry: the options and the setup for a class built elsewhere**, as the `./kit` file and a page's copy of it do. Whether an alert came
 * with the page is known by `register.ts` from its own `define`; here by the platform's word that the tag is defined, which comes after all that was
 * there has been set up. Under another tag's name nothing says so, and an alert counts as added once the page is parsed.
 *
 * Limit: that word comes a microtask after `define` returns, so an alert added by the script that imports this, with no `await` before it, counts as served and
 * says nothing; `announce="polite"` says it.
 */
import { isServer } from '@verajs/core';
import { options, setup as own } from './element.js';
import { upgrading } from './alert/served.js';
import type { AlertHost } from './types.js';

export { options };

const first = upgrading(own);
if (!isServer()) void customElements.whenDefined(options.tag).then(first.done);

export const setup = (host: AlertHost): undefined =>
  host.localName === options.tag ? first.setup(host) : own(host, host.ownerDocument.readyState === 'loading');
