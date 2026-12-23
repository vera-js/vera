---
title: Notification center
entry-id: vercnotifi
entry-type: component
status: published
summary: A button with a count that opens a list of what is new, with buttons to mark it as read.
package: notification-center
---
## Write it

Write a button, a popover and a list inside `<vera-notification-center>`. Each `<li>` is one notification.

```html
<vera-notification-center>
  <button type="button" popovertarget="inbox" data-vera-part="trigger">Notifications <span data-vera-part="count">1</span></button>
  <div id="inbox" popover data-vera-part="popup" aria-label="Notifications">
    <button type="button" data-vera-part="read-all">Mark all as read</button>
    <ul role="list">
      <li data-unread><a id="pr-7" href="/pr/7">Ada approved your change</a>
        <button type="button" data-vera-part="read" aria-describedby="pr-7">Mark as read</button></li>
    </ul>
    <p data-vera-part="empty" hidden>Nothing new.</p>
  </div>
</vera-notification-center>
```

- `data-unread` is all that makes a row unread. Add or remove it, and the count follows.
- The element writes the count in the `count` part. Yours shows until the script runs. Above 99 it is "99+", and `max` changes that limit.
- Point each "Mark as read" at its row with `aria-describedby`, or they all sound the same.

## Save what was read

Listen for `notificationread`. `detail.items` holds the rows, and `detail.reason` is `button`, `all`, `link` or `open`.

```js
center.addEventListener('notificationread', ({ detail }) => {
  fetch('/notifications/read', { method: 'POST', keepalive: true, body: JSON.stringify(detail.items.map((row) => row.id)) });
});
```

- Give each `<li>` an `id` for this.
- Following a link in a row marks it as read. `keepalive` lets the request finish while the page changes.
- `beforenotificationread` comes first, and you can cancel it.

Opening the list marks nothing. To mark every row when it opens, add `read-on="open"`.

## Add a new one

Put a new `<li data-unread>` in the list. A screen reader hears "New notification" and its text. When several come within a second, it hears only how many.

For a first load or older rows, set `aria-busy="true"` on the list while you add them, and nothing is said.

Keep the rows on the page while the popover is closed. Without them the count is 0.
