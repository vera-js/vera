# @vera-components/menubar

A row of menus for an application (File, Edit, View), by a mark on the element around them. The tag, `<vera-menubar>`, does the same.

**Not for a site's navigation.** A menu bar takes the arrow keys and the list of links from screen reader users. For pages, use
`<nav>` with links, or `@vera-components/nav`. Development warns when a bar holds links only.

<!-- recipe -->
```js
import '@vera-components/menu/plain';
import '@vera-components/menubar/plain';

document.body.innerHTML = `
  <div data-vera-menubar aria-label="Document">
    <button type="button" popovertarget="file" aria-haspopup="menu">File</button>
    <div id="file" popover data-vera-menu><button type="button" value="new">New</button><button type="button" value="open">Open</button></div>
    <button type="button" popovertarget="edit" aria-haspopup="menu">Edit</button>
    <div id="edit" popover data-vera-menu><button type="button" value="undo">Undo</button></div>
    <button type="button">Help</button>
  </div>`;
document.querySelector('[data-vera-menubar]').addEventListener('menuaction', (event) => console.log(event.detail.value));
```

## On your own element

The look is `menubar.css` beside `menu.css`: link both from `node_modules/@vera-components/…/dist/`, or import `@vera-components/menubar/menubar.css` with a bundler. Write each menu right
after its button, both straight in the bar.

| `<vera-menubar>` | On your own element |
| --- | --- |
| around `<vera-menu>`s | `data-vera-menubar` on an element of yours, around the plain menus of `@vera-components/menu/plain` |
| its roles, one Tab stop, the keys, a mouse that switches | the same, a frame after the bar is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds no roles until then: call `adopt(document)`, from the same import, after you add one. |
| `data-vera-look="none"` | the same |
| what is missing named in development | the same |
| works in any shadow root | link both sheets in it, and call `adopt(root)` from both imports, once for each root |

## How it works, for both

- **Each child is an item:** a menu's button, or a plain button or link. What a menu does, its `menuaction` and its own keys are
  `@vera-components/menu`'s. It is yours to import: the bar does not.
- **With no script** it is a row of buttons. Written with `popover` and `popovertarget` they open their menus, and Tab reaches each.
  The `menubar` and `menuitem` roles come with the script, so nobody is told of arrow keys that are not there.
- **Keys on the bar:** one Tab stop. Left and Right go along it and around, Home and End to its ends, a letter to the next item that
  starts with it (its own words: a shown `<kbd>` is left out). Enter, Space and Down open on the first item, Up on the last.
- **Keys in a menu:** Left and Right go to the bar's next item and open its menu, with focus on the item; Down goes in. An item with no menu, or an
  `aria-disabled` one, gets the focus and the open menu closes. Escape closes. A field inside a menu keeps its own arrows.
- **A submenu** (a `<vera-menu>` among a menu's items) takes Right on its own item to go in, and Left to come back out. Right on any other
  item, in a submenu too, goes on to the bar's next item.
- **A mouse** opens by a press. While a menu is open, going over another item switches to it; going over
  one with no menu closes it, and the next one with a menu opens, until the mouse leaves the bar. A touch does not.
- **Disabled:** a `disabled` item is passed over. An `aria-disabled="true"` one takes focus and opens nothing.
- **Right to left** swaps Left and Right.
- **Too narrow:** the bar wraps onto a second line.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look of the bar; the menus keep their own.
- **The tag with no look of ours:** `import '@vera-components/menubar/structure'` in place of `@vera-components/menubar` registers the same element with the keys and the roles, and none of the look. Give it your own CSS, or link ours: `@vera-components/menubar/menubar.css`. The menus are `@vera-components/menu`'s, or `@vera-components/menu/structure`'s. An open item is told by nothing else, so give it a look: `[slot="trigger"][data-vera-expanded]`, which the menu writes while it is open. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.
- **Not in this version:** a "More" item, a vertical bar, opening by a press that is held and let go on an item. Not tried by hand
  yet: Safari with VoiceOver, where another library's menu bar has an open fault.

## The tag, `<vera-menubar>`

```js
import '@vera-components/menu';
import '@vera-components/menubar';

document.body.innerHTML = `
  <vera-menubar aria-label="Document">
    <vera-menu>
      <button type="button" slot="trigger">File</button>
      <div slot="menu" popover><button type="button" value="new">New</button><button type="button" value="open">Open</button></div>
    </vera-menu>
    <vera-menu>
      <button type="button" slot="trigger">Edit</button>
      <div slot="menu" popover><button type="button" value="undo">Undo</button></div>
    </vera-menu>
    <button type="button">Help</button>
  </vera-menubar>`;
document.querySelector('vera-menubar').addEventListener('menuaction', (event) => console.log(event.detail.value));
```

## As one file you can edit

`@vera-components/menubar/kit` is `<vera-menubar>` as one readable file, `kit/vera-menubar.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/menubar/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/menubar/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-menubar>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/hooks/typeahead`, `@verajs/styles`, `@vera-components/menubar/behavior` and `@vera-components/menubar/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/menubar` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
