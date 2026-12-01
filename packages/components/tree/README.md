# @vera-components/tree

`<vera-tree>`: a tree view over your own nested lists, wired in place. Private until launch.

**Write a nested list.** The direct child `<ul>` (or `<ol>`) is the tree; each `<li>` is an item, and its label is its
first child element that is not a list: a `<span>`, or an `<a href>` for a link. A nested `<ul>` inside an `<li>` makes
that item a branch. The element writes `role="tree"`, `treeitem` and `group`, `aria-expanded` on branches, and
`aria-level`, `aria-posinset` and `aria-setsize` on every item, kept current as you add, remove or move items. It
renders nothing of its own and never moves your nodes.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';

wire([renderer, styles]);
document.body.innerHTML = `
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
  </vera-tree>`;
```

**Before the script runs** the tree is a readable nested list of real links, every branch shown.

**Branches start open** unless the item is served with `aria-expanded="false"`. A closed branch's group is
`hidden="until-found"` where the engine has it, so find-in-page reaches its items and opens the branch; elsewhere it is
`hidden`. Safari's support is partial (it opens the branch but may not scroll to the match).

**Keys.** One tab stop: Up and Down move through the visible items, Home and End go to the first and last, Right opens
a branch or moves into it, Left closes it or moves to the parent (swapped in right to left), and typing jumps to the next
item starting with the letters. Enter activates: it follows a link item, and in a tree with `selection` it chooses the
item. Space chooses in a tree with `selection`. A label link takes no tab stop of its own (the item is the stop), and a
pointer click on it navigates as usual. A link cannot be opened in a new tab from the keyboard (Ctrl+Enter); use the
pointer or the link's own context menu.

**Focus is kept.** Closing a branch that holds focus moves focus to the branch. Removing the focused item moves focus to
its next sibling, else the previous one, else its parent item.

**Selection.** Without `selection`, nothing is selected and nothing says "not selected": a navigation tree marks the
item whose link is the current page `aria-current="page"`, read when the tree is wired (a page that navigates without
loading a new document sets or clears `aria-current` itself). `selection="single"` or `"multiple"` makes a press, Enter or
Space choose the item (Ctrl or Cmd with a press, or Space, adds in multiple), with `aria-selected` on each item. The host
fires `beforetreeselect`, bubbling and cancelable, with `detail: { items, reason }` (the selection it would make), then
`treeselect` after. `selection="checkbox"` is reserved for a later checkbox tree and does nothing yet.

**Opening and closing** fires `treetoggle` on the host, bubbling, with `detail: { item, expanded, reason }` (`reason` is
`'pointer'`, `'keyboard'` or `'find'`).

**Lazy branches.** Serve a branch closed with an empty `<ul data-vera-lazy>`. Opening it fires `treeload`, bubbling and
cancelable, with `detail: { item }`; the item is `aria-busy` until your items arrive in its group. Then the count is
announced (`loaded-message` on the host, default `"{count} items"`), and if the branch had focus it moves to the first
new item.

**Look.** Depth indents by nesting, a chevron turns on each branch, and `data-vera-guides` on the host draws a line down
each group; every rule is zero specificity, so your own CSS wins. `data-vera-look="none"` drops the look.

**Not in this version:** interactive content inside items (put actions in a `<vera-menu opener="context">` over the tree
or a toolbar), drag and drop, and a flat or virtualized mode for very large trees. Every name is in
`custom-elements.json`.
