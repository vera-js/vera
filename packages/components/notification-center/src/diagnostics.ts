/** **@vera-components/notification-center's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'notification-center-no-name': () => [
    'has a popup with no name, so a screen reader says only that a dialog opened.',
    'Give the data-vera-part="popup" an aria-label, such as aria-label="Notifications", or an aria-labelledby.',
  ],
  'notification-center-not-a-row': () => [
    'holds a data-unread on something that is not a row, so it is not counted and cannot be marked as read.',
    'Write each notification as an <li> inside the element, and put data-unread on that <li>. A list in a <nav>, and a list inside a row, are not rows.',
  ],
};
