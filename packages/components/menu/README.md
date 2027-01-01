# @vera-components/menu

An action menu over your own button and items, by a mark on your own popover: the arrows, typing, checkbox and radio items, submenus and context menus. The tag, `<vera-menu>`, does the
same around them.

<!-- recipe -->
```js
import '@vera-components/menu/plain';

document.body.innerHTML = `
  <button type="button" popovertarget="actions" aria-haspopup="menu">Actions</button>
  <div id="actions" popover data-vera-menu>
    <button type="button" value="rename">Rename <kbd>F2</kbd></button>
    <a href="/export">Export…</a>
    <hr>
    <button type="button" role="menuitemcheckbox" aria-checked="true" value="wrap">Word wrap</button>
    <button type="button" value="delete" aria-disabled="true">Delete</button>
  </div>`;

document.addEventListener('menuaction', (event) => console.log(event.detail.value));
```

## On your own elements

The look and the place are a file: `<link rel="stylesheet" href="/node_modules/@vera-components/menu/dist/vera-menu.css" />`, or import `@vera-components/menu/menu.css` with a bundler. The
platform opens and closes the menu, with no script too: what `aria-haspopup="menu"` promises is then a list of buttons that Tab goes through. The import does the rest, with no core. Nothing
is written on a menu, and nothing listens to it, until it first opens.

| `<vera-menu>` | On your own elements |
| --- | --- |
| `slot="trigger"` | `<button type="button" popovertarget="its-id" aria-haspopup="menu">`, anywhere in the same root. More than one may open it |
| `slot="menu"` | `<div id="its-id" popover data-vera-menu>` around the items |
| `opener="context"` with `slot="target"` | `data-vera-context-menu="its-id"` on each element that has it, any number of them. Give the menu an `aria-label` |
| a `<vera-menu>` among the items | a button and a `<div popover data-vera-menu>` right after it, among the items |
| `data-keep-open` on an item, `data-placement` on a submenu's menu | `data-vera-keep-open`, `data-vera-placement` |
| `menuaction` and `beforemenuopen` at the element | at the menu |
| `menu.show(focus)` | `show(menu, focus, at)` from the same import. `at`, which may be left out, is the button or the target to open it for |
| `data-vera-look="none"` | the same, on the menu |
| what is missing named in development | the same, and a button with no `aria-haspopup`, a menu with no `popover`, and an id that nothing has |
| works in any shadow root | link `menu.css` in it, and call `adopt(root)` from the same import, once for each root. A button or a target finds its menu in its own root |

**One context menu for many.** `beforemenuopen` comes before the menu shows, and `event.detail.target` is the element that was pressed: set the items for it there, or cancel it to show
none. `menuaction` has it too. Pressed on another target while it is open, the menu closes, asks again and opens there.

<!-- recipe -->
```js
import '@vera-components/menu/plain';

document.body.innerHTML = `
  <ul>
    <li tabindex="0" data-vera-context-menu="file-menu">notes.txt</li>
    <li tabindex="0" data-vera-context-menu="file-menu">photo.jpg</li>
  </ul>
  <div id="file-menu" popover data-vera-menu aria-label="File">
    <button type="button" value="open">Open</button>
    <button type="button" value="edit">Edit the text</button>
  </div>`;

const menu = document.getElementById('file-menu');
menu.addEventListener('beforemenuopen', (event) => {
  menu.querySelector('[value="edit"]').hidden = !event.detail.target.textContent.endsWith('.txt');
});
menu.addEventListener('menuaction', (event) => console.log(event.detail.value, event.detail.target.textContent));
```

Of a target inside a target, the nearest one's menu opens. `data-vera-context-menu=""` or `="false"` on the inner one leaves the browser's own menu there, as a text field inside a target
always has it. Selected text in a target gets your menu, not the browser's. **iOS sends no `contextmenu`**, so there a held finger opens nothing: have a button that opens the same menu.

What follows is written with the tag, and holds for both: the keys, choosing, shortcuts, placement and submenus.

## The tag, `<vera-menu>`

**Write a button and a list of buttons.** A direct child `<button slot="trigger">` opens it; a direct child marked
`slot="menu"` holds the items: `<button>`s, `<a href>`s, `<hr>` separators, and groups (`<div role="group"
aria-label>` or `<fieldset>`). The element makes the container the platform's `popover="auto"` (top layer, light
dismiss, Escape) with `role="menu"`, the trigger its opener (`popovertarget`, `aria-haspopup`, `aria-controls`), and
each item a `menuitem` unless you wrote `menuitemcheckbox` or `menuitemradio`. It renders nothing of its own and never
moves your nodes.

```js
import '@vera-components/menu';

document.body.innerHTML = `
  <vera-menu>
    <button slot="trigger" popovertarget="actions">Actions</button>
    <div slot="menu" id="actions" popover="auto">
      <button value="rename">Rename <kbd>F2</kbd></button>
      <a href="/export">Export…</a>
      <hr>
      <button role="menuitemcheckbox" aria-checked="true" value="wrap">Word wrap</button>
      <button value="delete" aria-disabled="true">Delete</button>
    </div>
  </vera-menu>`;
```

**Before the script runs.** Serve the container with `popover="auto"` and an id, and the trigger with
`popovertarget` naming it, as above: the menu then opens, closes and light-dismisses with no script (placed where the
platform puts a popover), and its items are real buttons and links.

**Focus follows how it opened.** A key (Enter, Space, ArrowDown) or a screen reader's click focuses the first item,
ArrowUp the last; a pointer focuses the menu itself, so no item shows a focus ring until the first arrow moves to one.
The arrows, Home and End move one tab stop, and typing jumps to the next item starting with the letters (an item's own words: a shown `<kbd>` shortcut is left out). Tab closes
the menu and moves on from the trigger; Escape closes it and returns focus to the trigger. After a choice focus goes back to
the trigger too, unless your handler moved it elsewhere.

**Your markup, lent.** A trigger or menu your framework appends after the element connects is served when it comes.
What the element writes (roles, ids, `popover`, `popovertarget`, labels, the anchor) goes only where it differs, and is
given back when the element is removed: the trigger and menu are as you wrote them.

**Open state is the platform's.** A menu's being open is a moment, not app state, so the host reflects nothing. The button that opened it has
`data-vera-expanded` while the menu is open: style it with `[data-vera-expanded]`, the menu itself with `:popover-open`, and
listen to the container's `toggle` event. Keep `:popover-open` out of a `:has()`: with a `body:has(…)` rule on the page too, Chrome can restyle the whole page for each popover.

**From a script,** `menu.show(focus)` opens it as its trigger does, in context mode at the target. `focus` is `'first'` (the
default), `'last'`, `'menu'` (the menu itself) or `'none'` (focus stays where it is). On an open menu it moves focus only.

**Disabled and hidden items.** A natively `disabled` item is skipped, and so is a `hidden` one or one in a `hidden` group. An `aria-disabled="true"` item stays reachable, so a reader
hears that it exists, and does nothing: prefer it for a command whose absence needs explaining.

An `aria-disabled="true"` trigger takes focus and opens nothing; `show()` still opens it, since your script asked.

**Choosing.** The item's own `click` is the action, so your handler on the button runs as it would anywhere. Then the
host fires `menuaction`, bubbling and cancelable, with `detail: { item, value, checked, reason }` (`value` is the item's
`value` attribute, else its text; `checked` is a checkbox or radio item's state after the choice; `reason` is
`'pointer'` or `'keyboard'`). Canceling it keeps the menu open; it cannot undo the click, which has already run. Enter
and a pointer close the menu; Space on a checkbox or radio item toggles it and keeps the menu open; an item marked
`data-keep-open` always stays. The element toggles `aria-checked` (a radio item within its group).

**Shortcuts are shown, not bound.** A `<kbd>` or `<vera-kbd>` inside an item is hidden from the item's name and, when it
reads as words (`Ctrl+Shift+K`, `F2`, or a `<vera-kbd keys="Mod+K">`), said as `aria-keyshortcuts`; a glyph such as ⌘
is not guessed. Pressing the shortcut does nothing unless your page binds it.

**Placement** is CSS anchor positioning: under the trigger at its inline start, flipping to the other side when it does
not fit, its height clamped to the viewport and scrolling. Where an engine lacks anchor positioning the menu shows where
the platform puts a popover. `data-vera-look="none"` on the host drops the look and keeps the placement.

**Colors of your own on an item.** Put your own hover and chosen colors in `@media (forced-colors: none)`: in a high contrast theme a background of yours takes the place of ours, and our text on it stays in the system's color for text on a highlight, which may not be seen there.

**With no look of ours.** `import '@vera-components/menu/structure'` in place of `@vera-components/menu` registers the same element with the keys, the roles, the submenus and the placement, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/menu/menu.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Three things are then yours to show, since nothing else does: a checked item is `[aria-checked="true"]`, an item that opens a submenu is `[data-vera-menu] > [slot="trigger"]`, and one that is not to be used is `:is(:disabled, [aria-disabled="true"])`. The items are your own buttons and links, side by side until your CSS puts each on its own line. Give the menu a `display` of your own with `:popover-open` only, or it shows while it is closed. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

**Context menu.** `opener="context"` opens the menu from the `contextmenu` of the direct child marked `slot="target"`
(required: the menu never takes the native menu of an element it was not given), at the pointer, with the menu focused.
A `contextmenu` that comes while a press is still down (a right press on some systems, Ctrl with a press on macOS, a held
touch) opens it when the press ends, released or canceled, so the release does not choose an item. From the keyboard,
Shift+F10 and the ContextMenu key on the focused target open it at the target's block end, at the line's start (its right
edge right to left), with the first item focused, on every engine. A text field inside the target keeps its native menu (paste, spelling), and a `contextmenu` your
page prevented opens nothing. Give the container an `aria-label`, since no trigger names it.

**Submenus.** A `<vera-menu>` among the items is one: its trigger is an item of the menu it is in.

```html
<div slot="menu">
  <button value="copy">Copy</button>
  <vera-menu>
    <button slot="trigger">Share</button>
    <div slot="menu">
      <button value="mail">By mail</button>
      <button value="link">Copy a link</button>
    </div>
  </vera-menu>
</div>
```

ArrowRight on its item goes in, to the first item, and ArrowLeft or Escape comes back to it (the arrows swap right to left); a press goes
in too. A mouse that rests on the item opens it, and closes it once it has rested on another item. It opens beside its item, on the
other side where there is no room, and under it where there is none on either; `data-placement="block-end"` on its `slot="menu"` always opens it under. A choice in
a submenu fires `menuaction` on the submenu's host, which bubbles, so one listener on the outer menu hears every choice; then
every menu closes and focus goes back to the first trigger. Submenus nest to any depth. On a server the markup is as you wrote it.

Every name is in `custom-elements.json`.

**Theming.** `<vera-menu>`'s look reads the same `--vera-*` tokens every Vera component reads (`--vera-accent`,
`--vera-radius`, `--vera-surface`, `--vera-fg` and the rest its `custom-elements.json` lists), so one `:root` block
restyles every component on the page. Dark mode follows the page: with `color-scheme: light dark` on `:root` the
defaults switch with the system, and with no `color-scheme` they are the light ones. The look's floor is the engines
with CSS `light-dark()` (Chromium 123, Firefox 120, Safari 17.5); the behavior works below it.

## As one file you can edit

`@vera-components/menu/kit` is `<vera-menu>` as one readable file, `kit/vera-menu.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/menu/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/menu/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-menu>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/hooks/typeahead`, `@verajs/styles`, `@vera-components/menu/behavior` and `@vera-components/menu/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/menu` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
