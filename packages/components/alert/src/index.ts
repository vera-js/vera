/**
 * **The `./element` entry: <vera-alert> under a tag of your own, with no side effect at import.** `defineAs` is its whole
 * surface (a tag in, the registered class out), so the options and the setup stay private and can change freely. The
 * unregistered class joins it once core's `define` can build a class without registering it.
 */
import { define } from '@verajs/core';
import { upgrading } from './alert/served.js';
import { options, setup } from './element.js';

/** Registers the element under `tag` and returns the class that serves it. */
export const defineAs = (tag: string) => {
  const first = upgrading(setup);
  const Class = define({ ...options, tag }, first.setup);
  first.done();
  return Class;
};
