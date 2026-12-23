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

## Let people select items

`selection` is `single` or `multiple`. Listen for `treeselect`, and read `event.detail.items`.

```html
<vera-tree aria-label="Files" selection="multiple">…</vera-tree>
```

With `multiple`, Ctrl or Command with a press adds an item, and Shift chooses a run of them.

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
