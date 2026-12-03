import type { ComponentDemo } from '@verajs/shared-types';

/** One inbox: the host's attributes, its popover's id, and the rows. */
const inbox = (attributes: string, id: string, rows: string): string =>
  `<vera-notification-center${attributes}><button type="button" popovertarget="${id}" data-vera-part="trigger">Notifications <span data-vera-part="count"></span></button>` +
  `<div id="${id}" popover data-vera-part="popup" aria-label="Notifications"><button type="button" data-vera-part="read-all">Mark all as read</button>` +
  `<ul role="list">${rows}</ul><p data-vera-part="empty">Nothing new.</p></div></vera-notification-center>`;
const READ = '<button type="button" data-vera-part="read">Mark as read</button>';
const ROWS =
  `<li data-unread><a href="#pr-7">Ada approved your change</a> <time datetime="2026-12-02T08:00Z">1 hour ago</time> ${READ}</li>` +
  `<li data-unread><a href="#pr-9">Grace asked for your review</a> <time datetime="2026-12-02T07:00Z">2 hours ago</time> ${READ}</li>` +
  `<li><a href="#pr-3">Your build passed</a> <time datetime="2026-12-01T16:00Z">yesterday</time> ${READ}</li>`;

/**
 * **<vera-notification-center>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from
 * this, and `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is
 * shown here in the same change).
 */
export const notificationCenterDemo = {
  ask: 'Judge the count in the button, the popover under it, and how an unread row stands out. Open it, press Tab through it, mark one and then all as read, follow a link, press Escape. Where is focus after each?',
  states: [
    { title: 'Two unread', markup: inbox('', 'demo-inbox', ROWS) },
    { title: 'Empty', markup: inbox('', 'demo-inbox-empty', '') },
    {
      title: 'Over max, opening marks as read, every word its own',
      note: 'max="1", so two show as "1+".',
      markup: inbox(
        ' read-on="open" max="1" unread-label="New" arrival-message="Just in: {text}" count-message="{count} new"' +
          ' count-message-zero="{count} new" count-message-one="{count} new" count-message-two="{count} new" count-message-few="{count} new" count-message-many="{count} new" count-message-other="{count} new"' +
          ' arrivals-message="{count} just in" arrivals-message-zero="{count} just in" arrivals-message-one="{count} just in" arrivals-message-two="{count} just in" arrivals-message-few="{count} just in" arrivals-message-many="{count} just in" arrivals-message-other="{count} just in"',
        'demo-inbox-open',
        ROWS,
      ),
    },
    {
      title: 'In the page, with no popover, in two groups',
      note: 'The word "New" is the author\'s own.',
      markup:
        '<vera-notification-center><button type="button" data-vera-part="read-all">Mark all as read</button>' +
        `<h3>Today</h3><ul role="list"><li data-unread><b data-vera-part="unread">New</b> <a href="#pr-7">Ada approved your change</a> ${READ}</li></ul>` +
        `<h3>Earlier</h3><ul role="list"><li><b data-vera-part="unread">New</b> <a href="#pr-3">Your build passed</a> ${READ}</li></ul></vera-notification-center>`,
    },
    { title: 'Right to left', markup: `<div dir="rtl">${inbox('', 'demo-inbox-rtl', ROWS)}</div>` },
    { title: 'Unstyled', markup: inbox(' data-vera-look="none"', 'demo-inbox-plain', ROWS) },
  ],
  interactive: [{ part: 'point', how: 'Open the popover inside a transformed element in Firefox: the popover is placed by this node, made then.' }],
} as const satisfies ComponentDemo;
