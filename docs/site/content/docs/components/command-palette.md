---
title: Command palette
entry-id: verbpalett
entry-type: component
status: published
summary: A search box over the page that finds your links and buttons and runs them.
package: command-palette
---
## Write it

Put your own `<dialog>` inside `<vera-command-palette>`, with a search field and a list of links and buttons.

```html
<button type="button" commandfor="commands" command="show-modal">Commands</button>
<vera-command-palette shortcut="mod+k">
  <dialog id="commands" aria-label="Commands">
    <input type="search" placeholder="Type a command">
    <ul>
      <li><strong>Pages</strong><ul>
        <li><a href="/settings" data-keywords="preferences options">Settings</a></li></ul></li>
      <li><button type="button" value="new-file">New file</button></li>
    </ul>
    <p data-vera-part="empty" hidden>No results.</p>
  </dialog>
</vera-command-palette>
```

- A command is a link or a button of yours. Running it is a click on it, so your own listeners run.
- A list inside a row is a group, and the element before it is its name.
- `data-keywords` holds more words that find the command.

## Open it

`shortcut="mod+k"` is Command+K on a Mac and Ctrl+K elsewhere. That takes the key from the browser. Keep a button as well. A browser that doesn't know `commandfor` ignores the one above, so call `show()` from your code there.

## Know the keys

The first match is ready at once, so Enter runs it. Up and Down move, and Escape closes. Ctrl+Enter opens a link in a new page.

## Know what was run

`beforecommand` comes first. Call `preventDefault()` to stop the command.

```js
palette.addEventListener('beforecommand', ({ detail }) => {
  console.log(detail.value, detail.item);
});
```

`value` is the command's `value`, or its text. The dialog then closes. Put `data-stay` on a command to keep it open.

## Find with fewer letters

`filter="fuzzy"` finds "Settings" when someone types "stg", and shows the best match first. `recent="5"` puts the last five commands first until someone types. They are kept in the browser's `localStorage`.

## Search on your server

Set `filter="none"`, and write the list again at each `input`. Put `aria-busy="true"` on the list while you wait.

## Know what would surprise you

Rows that don't match get `hidden`. If your CSS sets `display` on them, add this rule:

```css
[hidden] { display: none !important; }
```
