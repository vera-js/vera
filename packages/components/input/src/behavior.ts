/**
 * **The `./behavior` entry: the options and the setup for a class built elsewhere**, as the `./kit` file and a page's copy of it do. `register.ts` puts
 * `value` on the class it registers; a class made by `define` alone has none, so the first element of it that is set up puts it there. In the setup, so
 * a copy of the kit file made before this needs no edit.
 */
import { setup as own } from './element.js';
import { giveValue } from './input/value.js';
import type { InputHost } from './types.js';

export { options } from './element.js';

export const setup = (host: InputHost) => {
  /** Both kept calls: with its one caller here each would be a new function for every input made. */
  /*@__NOINLINE__*/ giveValue(host);
  return /*@__NOINLINE__*/ own(host);
};
