---
title: Avatar group
entry-id: verbavatgr
entry-type: component
status: published
summary: A row of overlapped faces, for the people on a page or a team.
package: avatar-group
---
## Write it

Add `data-vera-avatar-group` to your own list, with one face in each item. There is no element to wrap around it.

```html
<ul data-vera-avatar-group role="list" aria-label="People on this page">
  <li><vera-avatar name="Ana"></vera-avatar></li>
  <li><vera-avatar name="Ben"></vera-avatar></li>
  <li><button type="button" popovertarget="rest" aria-label="4 more people">+4</button></li>
</ul>
<div id="rest" popover aria-label="4 more people">Cleo, Dev, Eli, Fay</div>
```

- `aria-label` on the list says who these people are.
- Keep `role="list"`. A list without bullets may not be announced as a list in Safari.
- Each face needs its person's name, unless the name is written beside it.

A face is an [avatar](/docs/components/avatar), or your own `<img>` that you cut to a circle in your CSS.

## Show how many more

The "+4" is your own button. It opens your own popover or menu, so people can reach it from the keyboard.

- Give it `type="button"`, and an `aria-label` that says what the number means.
- Nothing is counted for you. Write the number yourself, or on your server.

## Change the size

Set `--vera-avatar-size` on the list. The faces, the button and the overlap all follow it. It is 2.5em without it, and never less than 24px.

```css
[data-vera-avatar-group] { --vera-avatar-size: 3rem; }
```

All faces in a group are one size, so leave `scale` off the avatars.

## Use faces that are not circles

Put `data-vera-shape="rounded"` on the list. The overlap is then cut straight. Give each avatar `shape="rounded"` as well.

## Know what it can't do

- Leave the status dot off. The next face covers it.
- In a shadow root, call `adopt(root)` from the package, or the look is missing.
