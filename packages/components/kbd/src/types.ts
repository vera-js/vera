/** The types that more than one file of the package uses, or that it gives out. */
import type { Platform as SharedPlatform } from '@verajs/components-utils';

/** Which spelling: Apple's symbols, Windows' words, or everyone else's words. */
export type Platform = SharedPlatform;

/** One key as shown: its visible text, and the word to speak when that text is a symbol (`null` when it is a word). */
export type SpelledKey = { readonly text: string; readonly word: string | null };
