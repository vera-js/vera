/** **@vera-components/color-picker's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'color-picker-no-field': () => ['has no text field, so there is nothing to pick for.', 'Write one in it: <label>Color <input name="color" value="#3366ff"></label>.'],
};
