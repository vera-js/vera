---
title: Menubar
entry-id: vercmenuba
entry-type: component
status: published
summary: A row of menus for an application, such as File, Edit and View.
package: menubar
---
## Write it

Put your menus side by side inside `<vera-menubar>`, and give it a name with `aria-label`.

```html
<vera-menubar aria-label="Document">
  <vera-menu>
    <button type="button" slot="trigger">File</button>
    <div slot="menu" popover>
      <button type="button" value="new">New</button>
      <button type="button" value="open">Open</button>
    </div>
  </vera-menu>
  <vera-menu>
    <button type="button" slot="trigger">Edit</button>
    <div slot="menu" popover><button type="button" value="undo">Undo</button></div>
  </vera-menu>
  <button type="button">Help</button>
</vera-menubar>
```

Each child is a [menu](/docs/components/menu), or a plain button or link. Import the menu package too: the bar doesn't bring it.

Don't use it for the pages of a site. Screen reader users would lose the list of links. Use [nav](/docs/components/nav) there.

## Act on a choice

The bar has no events of its own. Each menu sends `menuaction`, which you can hear on the bar.

```js
document.querySelector('vera-menubar').addEventListener('menuaction', (event) => console.log(event.detail.value));
```

## Know the keys

- Tab goes to the bar once, and the next Tab leaves it.
- Left and Right move along the bar. Home and End go to its ends, and a letter goes to the next item that starts with it.
- Enter, Space and Down open a menu.
- In an open menu, Left and Right go to the item beside it and open its menu.
- On an item that holds a [menu of its own](/docs/components/menu), Right goes into that menu, and Left comes back out.

With a mouse, a press opens a menu. While one is open, pointing at another opens that one.

## Turn an item off

Use `aria-disabled="true"` on its button. People can still reach it and learn that it exists, but it opens nothing. A button with plain `disabled` is skipped.

## Know what it can't do

The bar can't stand upright. When it is too narrow, it wraps onto a second line.
