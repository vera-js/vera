/**
 * **The `./element` entry: <vera-date-picker> under a tag of your own, with no side effect at import.** `defineAs` is its
 * whole surface (a tag in, the registered class out), so the options and the setup stay private and can change freely. It
 * opens the page's `<vera-calendar>`, so import `@vera-components/calendar` as well.
 */
import { define } from '@verajs/core';
import { options, setup } from './element.js';

/** Registers the element under `tag` and returns the class that serves it. */
export const defineAs = (tag: string) => define({ ...options, tag }, setup);
