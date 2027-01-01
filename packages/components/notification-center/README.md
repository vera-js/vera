# @vera-components/notification-center

`<vera-notification-center>`: the parts of a notification inbox that HTML leaves out, over your own button, popover and list: the unread count in the button, mark as read, one or all, and a word to a screen reader when a notification arrives.

<!-- recipe -->
```js
import '@vera-components/notification-center';

document.body.innerHTML = `
  <vera-notification-center>
    <button type="button" popovertarget="inbox" data-vera-part="trigger">Notifications <span data-vera-part="count">1</span></button>
    <div id="inbox" popover data-vera-part="popup" aria-label="Notifications">
      <button type="button" data-vera-part="read-all">Mark all as read</button>
      <ul role="list">
        <li data-unread><a id="pr-7" href="/pr/7">Ada approved your change</a> <time datetime="2026-12-02T08:00Z">1 hour ago</time>
          <button type="button" data-vera-part="read" aria-describedby="pr-7">Mark as read</button></li>
      </ul>
      <p data-vera-part="empty" hidden>Nothing new.</p>
    </div>
  </vera-notification-center>`;
document.addEventListener('notificationread', (event) => console.log(event.detail.reason, event.detail.items.length));
```

With no script it is a button that opens a readable list, in a browser that has popovers.

**A row is an `<li>`, and it is unread while it has `data-unread`** (`data-unread="false"` is read, since React writes that for
`false`). There is no other state: put the attribute on and the count follows. A list inside a row, one in a `<nav>` and one
with a role other than `list` (a menu, tabs) are not rows. Groups are your own headings over several lists, all inside the element.

**The count** goes into your `data-vera-part="count"`: "3" to see, "3 unread" to hear, so the button's name is "Notifications 3
unread". Over `max` (99) it shows "99+", and the exact number is heard. At 0 it is empty. The content of that part is the element's
while it is on the page: in a framework render nothing in it, or leave the part out and write your own count.

**Marking as read** is one of four things, the `reason` in the events:

| Reason | When | Focus after |
| --- | --- | --- |
| `button` | a press on the row's `data-vera-part="read"` button | the row's first link, else the popup: the button is hidden with the state |
| `all` | a press on `data-vera-part="read-all"` | stays; the button is `aria-disabled` while nothing is unread, not `disabled` |
| `link` | a link in the row is followed; a middle click too | where the link's own click leaves it |
| `open` | the popover opens, with `read-on="open"` | the popup |

Opening marks nothing without `read-on="open"`. With it, a row that arrives while the popover is open stays unread until the next
opening. With no popup, focus for a row without a link goes to the "mark all" button, else to the trigger.

`beforenotificationread` comes first, with `{ items, reason }`, bubbles and can be canceled; then `data-unread` goes, the count is
written and `notificationread` is fired. The call to your server is yours. A link may unload the page, so send it with `keepalive`:

```js
center.addEventListener('notificationread', ({ detail }) => {
  fetch('/notifications/read', { method: 'POST', keepalive: true, body: JSON.stringify(detail.items.map((row) => row.id)) });
});
```

**In a framework that renders the rows**, cancel `beforenotificationread` and change your own state. The count, the buttons and
focus follow your render whenever it comes, also where it takes the row or its button out. Only focus that the removal left nowhere
or on the popup around it is moved. `hidden` on the `read`, `unread` and `empty` parts is the element's while it serves them. A rule of
yours that gives a button a `display` wins over `hidden`, as it does everywhere: add `[hidden] { display: none !important }`.

**Unread is said, not only seen.** Where a row has no `data-vera-part="unread"` of yours, a visually hidden "Unread" is put at its
end while it is unread. Yours is hidden while the row is read. The row's first link is described by that word (`aria-describedby`, beside
your own ids) for who goes by Tab; a render of yours that writes the attribute drops it until the rows change.

**A row that arrives** is said once, politely, up to a second later: "New notification: " and the row's text without its buttons. If
several unread rows come in that second, only "3 new notifications" is said. Nothing is said for:

- rows that were there when the element was connected;
- rows that are not unread;
- rows that come while `aria-busy="true"` is on their list, the element or anything around them, or in the change that takes it off
  the element or something in it. Use it for a first load and for "load more";
- rows of a list that was written again: a new row with the same `id`, else the same first link, else the same text, as one that left in
  the same change;
- rows that come in a hidden tab. Nothing is said on return either: the count in the button tells.

Keep the rows on the page while the popover is closed. Without them the count is 0, and each opening would bring them as new.

**Nothing is moved where the engine anchors scrolling.** Put new rows first and the engine's scroll anchoring keeps the reader's
place. Where it does not, the list jumps by the new row: in Playwright's WebKit 27 on macOS and on Windows, which report
`overflow-anchor`, the place was kept only before the list was painted (on Linux it was kept). Desktop Safari and iOS were not
measured. That is not worked around.

**Words:** `count-message`, `unread-label`, `arrival-message` and `arrivals-message`. `count-message` and `arrivals-message` take plural forms
(`count-message-few`), chosen by the closest `lang`, and say `{count}` in its numerals. A change of `lang`, or of a plural form alone, is seen at the next change of the rows.

**The popup** is placed under the trigger, its end at the button's end, where the engine has anchor positioning; elsewhere it is
centered as the platform does. It gets `role="dialog"` where it has no role and is a popover, and focus when it opens, not its first row; an
`autofocus` of yours inside is left alone. Escape, a press outside and giving focus back are the platform's. On a narrow screen use a drawer:
the element needs no popup, and without one it serves the lists where they are.

**Three things to write yourself.** `type="button"` on the buttons, or in a form they submit it. A name or a description with the row in it on each
"Mark as read" (above, `aria-describedby`), or ten buttons sound alike. And `role="list"` on the lists: the look takes
their bullets off, and Safari may then not say that it is a list (not tested).

**What is written on your nodes** is taken off when they leave or the element goes, where it is still as the element wrote it. A copy of a served
element (`cloneNode(true)`) brings the hidden words along.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element or on a part drops it, and keeps the placement.

**With no look of ours.** `import '@vera-components/notification-center/structure'` in place of `@vera-components/notification-center` registers the same element with the count, the unread state and its words, marking as read and the announcements, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/notification-center/notification-center.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** an unread row, `[data-vera-notification-center="row"][data-unread]:not([data-unread="false"])`: the words for a screen reader are there, and nothing to see. The popup's width, background and edge. The count's own look. The "Mark all as read" button while it is `[aria-disabled="true"]`. Under forced colors a background is not drawn, so show unread by an edge or weight too.

**`./element`** registers nothing: `defineAs('my-inbox')` registers it under your tag.

**Not here:** snooze and archive (your own buttons in a row), filters (tabs around the lists), settings, fetching, web push, a count in the page's
title. **Not tested:** any screen reader, Safari itself, a phone. The rows for the three engines run on Playwright's Chromium, Firefox and WebKit, on Windows.

## As one file you can edit

`@vera-components/notification-center/kit` is `<vera-notification-center>` as one readable file, `kit/vera-notification-center.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/notification-center/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/notification-center/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-notification-center>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/notification-center/behavior` and `@vera-components/notification-center/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/notification-center` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
