---
title: Tree
entry-id: veratree01
entry-type: component
status: published
summary: A nested list whose branches open and close, for files, folders or a site's pages.
package: tree
---
## Write it

Write a nested list inside `<vera-tree>`. An item with a list inside it is a branch.

```html
<vera-tree aria-label="Files">
  <ul>
    <li><span>src</span>
      <ul>
        <li><a href="/src/index.ts">index.ts</a></li>
        <li aria-expanded="false"><span>components</span>
          <ul><li><span>tree.ts</span></li></ul>
        </li>
      </ul>
    </li>
    <li><span>README.md</span></li>
  </ul>
</vera-tree>
```

- Each item begins with its label, a `<span>` or a link.
- Branches start open. `aria-expanded="false"` starts one closed.
- Up and Down move, Right opens a branch and Left closes it. Typing jumps to a name, and Enter follows a link.

To open or close a branch from your code, call `tree.expand(item)` or `tree.expand(item, false)`.

A branch whose list is empty looks like a plain item, with no arrow. It becomes a branch again with its first item.

## Let people select items

`selection` is `single` or `multiple`. Listen for `treeselect`, and read `event.detail.items`.

```html
<vera-tree aria-label="Files" selection="multiple">…</vera-tree>
```

With `multiple`, Ctrl or Command with a press adds an item, and Shift chooses a run of them. An item with `aria-disabled="true"` can be reached but not chosen, and neither can what is inside it.

## Put a checkbox on every item

With `selection="checkbox"`, a branch is checked when everything in it is, and mixed when only a part is.

```html
<vera-tree aria-label="Back up" selection="checkbox">
  <ul>
    <li><span>Photos</span>
      <ul>
        <li aria-checked="true"><span>Summer</span></li>
        <li><span>Winter</span></li>
      </ul>
    </li>
    <li aria-checked="true"><span>Mail</span></li>
  </ul>
</vera-tree>
```

- `aria-checked="true"` starts an item checked. On a branch, it checks everything in it.
- A press or Space changes an item, and Enter does too. On a branch, it changes everything in it. On a link, press the box or Space, since the text and Enter follow the link.
- An item that is disabled, or that a filter hides, isn't changed by a press on its branch.
- `treeselect` has every checked item in `detail.items`. A branch isn't among them, only the items in it.

Your code can write `aria-checked` at any time. The branches follow, and no event is sent.

## Send the choice with a form

Import `@vera-components/tree/form` in place of the plain package, before any other tree import. Give the tree a `name`, and each item a `data-value`.

```html
<form>
  <vera-tree aria-label="Toppings" selection="multiple" name="topping" required required-message="Choose at least one topping">
    <ul>
      <li data-value="basil"><span>Basil</span></li>
      <li data-value="olives"><span>Olives</span></li>
    </ul>
  </vera-tree>
</form>
```

With checkboxes, the form sends each checked item that has no items in it. A branch that is empty or not loaded yet sends its own value.

## Add a search field

`filter(text)` hides what doesn't match and returns how many items do. An empty text brings everything back. Here `search` is your input, and `status` is an element with `role="status"`.

```js
search.addEventListener('input', () => {
  const found = tree.filter(search.value);
  status.textContent = search.value === '' ? '' : `${found} found`;
});
```

## Load a branch when it opens

Write the branch closed, with an empty list marked `data-vera-lazy`.

```html
<li aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li>
```

Opening it sends `treeload` with the branch in `detail.item`. Add your items to its list. If there are none, remove `data-vera-lazy`.

## Let people rename and move items

- `renamable` lets F2 rename an item. `tree.rename(item)` does it from a button. Save the new name when you hear `treerename`.
- `movable` lets people drag items into a branch, or use Ctrl+X and Ctrl+V. `tree.moveInto(items, branch)` does it from a menu, which also works on a phone. Save when you hear `treemove`.

## Let people put an item between two others

Write `movable="between"`. Use it when the order is people's own, such as a site's pages.

```html
<vera-tree aria-label="Pages" movable="between">…</vera-tree>
```

- A drag to the edge of a label goes before or after that item, and a line shows the place. A drag to the middle of a branch goes into it.
- Alt with Up or Down moves an item one place. Alt with Right puts it into the branch above it, and Alt with Left takes it out of its branch.
- While a filter is on, items can only be dragged into a branch.

From your code, `tree.moveInto(items, branch, before)` puts items in front of `before`, an item of that branch. Use `null` as the branch for the top level, and `null` as `before` for the end.

```js
tree.addEventListener('treemove', ({ detail }) => {
  save(detail.items, detail.to, detail.before);
});
```

`detail.to` and `detail.before` have the same meaning. To refuse a move, cancel `beforetreemove`.

## Put a button in an item

A small button in a label, such as three dots that open a menu, works for the pointer only. Hide it from the keyboard and from screen readers.

```html
<li><span>Guides <button type="button" tabindex="-1" aria-hidden="true">…</button></span></li>
```

A press on it doesn't choose, open or drag the item. Offer the same actions in another way too, such as a [menu](/docs/components/menu) that opens with a right click on the tree.
