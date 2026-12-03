import type { ComponentSurface } from '@verajs/shared-types';

/** A message's forms, by `Intl.PluralRules` category. */
const forms = (name: string) =>
  ['zero', 'one', 'two', 'few', 'many', 'other'].map((category) => ({ name: `${name}-${category}`, description: `${name} for the plural category "${category}" of {count}, in the closest lang.` }));

/**
 * **<vera-notification-center>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json`
 * is generated from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name
 * added to the element is added here in the same change, and renaming one is a breaking change.
 */
export const notificationCenterSurface = {
  tag: 'vera-notification-center',
  description:
    'The parts of a notification inbox that HTML leaves out, over your own button, popover and list: the unread count in the button, mark as read, one or all, and a word to a screen reader when a notification arrives.',
  attributes: [
    { name: 'read-on', description: '"open": opening the popover marks every row as read. Absent: opening marks nothing, since a list that is open has not been read.' },
    { name: 'max', description: 'The largest count that is shown as it is; over it the part shows "99+". Default 99. A reader hears the exact count.' },
    { name: 'count-message', description: 'What a reader hears in the count part. {count} is the number of unread rows. Default "{count} unread".' },
    ...forms('count-message'),
    { name: 'unread-label', description: 'The hidden word in an unread row. Default "Unread".' },
    { name: 'arrival-message', description: 'Said when one unread row arrives; {text} is the row\'s text. Default "New notification: {text}".' },
    { name: 'arrivals-message', description: 'Said once when several arrive within a second. Default "{count} new notifications".' },
    ...forms('arrivals-message'),
    { name: 'data-vera-look', description: '"none" on the host, or on a part: no look. The popover\'s placement stays.' },
  ],
  properties: [],
  events: [
    {
      name: 'beforenotificationread',
      detail: "{ items: Element[], reason: 'button' | 'all' | 'link' | 'open' }",
      description: 'Bubbling and cancelable, before anything changes. items are the unread rows. Canceling leaves them unread: a framework then renders the change itself.',
    },
    {
      name: 'notificationread',
      detail: "{ items: Element[], reason: 'button' | 'all' | 'link' | 'open' }",
      description: 'Bubbling, after data-unread is off and the count is written. Not fired where the first was canceled.',
    },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'trigger', description: 'Your button that opens the popup, with popovertarget.' },
    { name: 'count', description: 'An element of yours outside the rows, in the button. Its content is written by the element: the count, and its words for a reader; nothing at 0.' },
    { name: 'popup', description: 'Your popover. It gets role="dialog" where it has none, is placed under the trigger, and takes focus when it opens.' },
    { name: 'read-all', description: 'Your button, outside the rows: marks every row. aria-disabled="true" while nothing is unread, so it keeps focus.' },
    { name: 'read', description: 'Your button in a row: marks that row. Hidden while the row is read.' },
    { name: 'unread', description: 'The word in an unread row: yours, hidden while the row is read; where a row has none, a visually hidden one is added while it is unread.' },
    { name: 'empty', description: 'What you say when there is no row. Hidden while there is one.' },
    { name: 'point', description: 'An empty aria-hidden node the popover is placed by where an ancestor is transformed, made then.' },
  ],
  states: [],
  customStates: [],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-border', '--vera-border-control', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-shadow', '--vera-surface'],
} as const satisfies ComponentSurface;
