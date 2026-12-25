/** The types that more than one file of the package uses, or that it gives out. */

/** What marked the rows: their own button, "mark all", a link that was followed, or the opening (`read-on="open"`). */
export type NotificationReadReason = 'button' | 'all' | 'link' | 'open';

/** The detail of `beforenotificationread` and `notificationread`: the rows, each unread until the second. */
export type NotificationReadDetail = { items: Element[]; reason: NotificationReadReason };
