/** **@vera-components/toast's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/** This package's own codes; `defined-twice` is shared-utils'. The subject (the tag) is printed before each message. */
export const PROSE: Record<string, Prose> = {
  'toast-short': (ms) => [
    `has a toast that stays ${ms} ms, less than five seconds: many people cannot find and read it in that time.`,
    'Leave the duration out (it follows the length of the text), or give it at least 5000.',
  ],
};
