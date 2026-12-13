/**
 * **The `./element` entry: <vera-switch> under a tag of your own, with no side effect at import.** `defineAs` is its
 * whole surface (a tag in, the registered class out), so the options and the setup stay private and can change freely.
 */
import { define } from '@verajs/core';
import { switchOptions, switchSetup } from './element.js';

/** Registers the switch under `tag` and returns the class that serves it. */
export const defineAs = (tag: string) => define({ ...switchOptions, tag }, switchSetup);
