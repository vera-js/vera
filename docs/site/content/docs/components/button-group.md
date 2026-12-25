---
title: Button group
entry-id: verbbuttgr
entry-type: component
status: published
summary: Buttons that belong together, joined into one row or column.
package: button-group
---
## Write it

Add `data-vera-button-group` to your own `role="group"`, and give the group a name.

```html
<div role="group" aria-label="Formatting" data-vera-button-group data-vera-toggles>
  <button type="button" aria-pressed="false">Bold</button>
  <button type="button" aria-pressed="true">Italic</button>
</div>
```

- The buttons are direct children. A `<vera-button>` around each works too, and so does a link.
- Tab reaches each button. For one Tab stop and arrow keys, use a [toolbar](/docs/components/toolbar).
- `data-vera-orientation="vertical"` puts them in a column.

## Let a press switch a button on and off

With `data-vera-toggles`, a press changes the button's `aria-pressed`. Any number of buttons can be on. Listen for `buttongrouptoggle` to know.

```js
document.addEventListener('buttongrouptoggle', ({ target, detail }) => {
  console.log(target.textContent, detail.on);
});
```

`beforebuttongrouptoggle` comes first. Call `preventDefault()` on it to leave the button as it is.

Leave `data-vera-toggles` out if your framework writes `aria-pressed` itself. If only one choice can be on, use a [radio group](/docs/components/radio-group), which a form also sends.

## Add a menu beside the main button

Put a [menu](/docs/components/menu) in the group, after the main button.

```html
<div role="group" aria-label="Save" data-vera-button-group>
  <button type="submit">Save</button>
  <vera-menu>
    <button type="button" slot="trigger" aria-label="More ways to save">▾</button>
    <div slot="menu" popover><button type="submit" name="as" value="draft">Save as draft</button></div>
  </vera-menu>
</div>
```

Name the arrow button for what it opens, not "Menu". Keep the main button the same from visit to visit.

## Use it in a shadow root

Call `adopt(root)` from the package once. The look is missing without it.
