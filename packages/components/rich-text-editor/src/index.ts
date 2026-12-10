/**
 * **The `./element` entry: <vera-rich-text-editor> under a tag of your own, with no side effect at import.** `defineAs` is its whole surface (a
 * tag in, the registered class out), so the options and the setup stay private and can change freely.
 */
import { define } from '@verajs/core';
import { options, setup } from './element.js';

/** Registers the element under `tag` and returns the class that serves it. */
export const defineAs = (tag: string) => define({ ...options, tag }, setup);
