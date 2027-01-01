# @vera-components/tree

A tree view over your own nested lists, by a mark on the first. The tag, `<vera-tree>`, does the same around it.

**Write a nested list.** The outer `<ul>` (or `<ol>`) is the tree; each `<li>` is an item, and its label is its
first child element that is not a list: a `<span>`, or an `<a href>` for a link. A nested `<ul>` inside an `<li>` makes
that item a branch. The element writes `role="tree"`, `treeitem` and `group`, `aria-expanded` on branches with something in them, and
`aria-level`, `aria-posinset` and `aria-setsize` on every item, kept current as you add, remove or move items. It
never moves your nodes, and puts one of its own among them only while an item is renamed.

<!-- recipe -->
```js
import '@vera-components/tree/plain';

document.body.innerHTML = `
  <ul data-vera-tree aria-label="Files">
    <li><span>src</span>
      <ul>
        <li><a href="/src/index.ts">index.ts</a></li>
        <li aria-expanded="false"><span>components</span>
          <ul><li><span>tree.ts</span></li></ul>
        </li>
      </ul>
    </li>
    <li><span>README.md</span></li>
  </ul>`;
```

## On your own list

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/tree/dist/vera-tree.css" />`, or import `@vera-components/tree/tree.css` with a bundler. The import adds the
rest, with no core, a frame after the list is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds no roles until then: call `adopt(document)`, from the same import, after you add one.

| `<vera-tree>` | On your own `<ul>` or `<ol>` |
| --- | --- |
| around it | `data-vera-tree` on it |
| `selection`, `movable`, `accepts-files`, `renamable` | `data-vera-selection`, `data-vera-movable`, `data-vera-accepts-files`, `data-vera-renamable`. `"false"` is none |
| `rename-label`, `loaded-message` and every other word | the same with `data-vera-` before it |
| `tree.filter(text)`, `rename`, `expand`, `moveInto`, `takeDrag` | functions of the same import, the list first: `filter(list, text)` |
| `tree.mayMove = may` | `allowMoves(list, may)` |
| `tree.isOpen` | write `aria-expanded="false"` or `"true"` on the item, in the markup |
| the events, `data-vera-guides`, `data-vera-look="none"` | the same, on the list |
| works in any shadow root | link `tree.css` in it, and call `adopt(root)` from the same import, once for each root |

**In a form:** import `@vera-components/tree/plain-form` too, beside `/plain`, in place of `/form`. `data-vera-name`, `data-vera-required` and `data-vera-required-message` are `name`, `required` and
`required-message`, and `data-vera-value` is an item's `data-value`. The values are the same and come after the form's other fields. A submit that a required one blocks shows the message in a line after the list, `data-vera-part="error"`, since the
list is no control the browser could show one at; `requestSubmit()` from a script is blocked with no word. The browser does not put a choice back after a reload, as it does for the tag.

What follows is written with the tag's names, and holds for both.

**Before the script runs** the tree is a readable nested list of real links, every branch shown.

**Branches start open** unless the item is served with `aria-expanded="false"`. A closed branch's group is
`hidden="until-found"` where the engine has it, so find-in-page reaches its items and opens the branch; elsewhere it is
`hidden`. Safari's support is partial (it opens the branch but may not scroll to the match). A server writes `until-found`
always, which an engine without it reads as `hidden`; a `hidden` you wrote on a closed branch's list stays as it is until the
branch is opened.

**Your say in how one starts:** `tree.isOpen = (item) => boolean`, such as from what was open the last time. It is asked once for each folder that has something to open and no `aria-expanded`, before it is first drawn, and never
again for one it was asked about: what a person opens or closes stays. An `aria-expanded` you wrote wins, a server render's too. `undefined` leaves the folder as it would be, and so does a function that throws, whose first error the page hears. A lazy one that starts open
fires `treeload` as one opened by hand does; no `treetoggle` is fired. Set it before the items are there, on the element you are about to put in the page or before you fill its list: a folder that is drawn already is not asked about.

```js
/** Your items carry ids of their own. */
const wasOpen = new Set(JSON.parse(localStorage.getItem('open') ?? '[]'));
const tree = document.createElement('vera-tree');
tree.isOpen = (item) => wasOpen.has(item.id);
tree.addEventListener('treetoggle', ({ detail: { item, expanded } }) => {
  wasOpen[expanded ? 'add' : 'delete'](item.id);
  localStorage.setItem('open', JSON.stringify([...wasOpen]));
});
```

**A branch with nothing in it** (`<ul></ul>`) looks and acts as an item that is no branch: no arrow, no `aria-expanded`, nothing to open. It is still a place to put items in. With its first item it
is an open branch, also where it was closed when its last one left, and with its last one gone it is a leaf again. An `aria-expanded` of yours on an empty one is taken off, at the start and at each change of
the items; written together with its first items, it counts. A lazy branch that has yet to load has its arrow.

**Keys.** One tab stop: Up and Down move through the visible items, Home and End go to the first and last, Right opens
a branch or moves into it, Left closes it or moves to the parent (swapped in right to left), `*` opens every branch beside the item, and typing jumps to the next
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
fires `beforetreeselect`, bubbling and cancelable, with `detail: { items, reason, kind, from }` (`items` is the selection it would make), then
`treeselect` after, with the same detail. `kind` says what was asked for: `'one'` in place of what was chosen, `'toggle'` for one item put in or taken out (Ctrl or Cmd with a press, or Space), `'range'` for Shift, `'all'` for Ctrl+A. `from` is the item a range began at, and `null` for the others. In multiple, **Shift** with a press, Up, Down, Home, End or Space chooses the range from the item last chosen (with an arrow,
Home or End, from where focus was), among the items that can be seen; going back shrinks it, and what was chosen before it stays. Ctrl+A (Cmd+A) chooses every item that can be seen, and an item chosen out of sight, in a closed branch or filtered away, no longer is.
The item reached is the last of `items`: with `from`, that is what a page needs to choose a range in its own way. Shift with a press on a link item chooses and opens no window. A drag may not start from a press with Shift held.
An item with `aria-disabled="true"`, or inside a branch with it, is reached by the arrows and cannot be chosen, by itself or in a range.
One you serve chosen stays chosen in multiple, whatever else is; in single, choosing another item replaces it.

**Checkboxes.** `selection="checkbox"` draws a checkbox on every item, and a branch's says what its items come to: checked where all are, unchecked where none is, else mixed.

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

- **In your markup**, `aria-checked="true"` on an item checks it, and on a branch it checks everything in it that says nothing itself. Where the two
  differ the item's own wins, and the branch then shows what its items come to. The element writes `aria-checked` (`true`, `false` or, on a branch, `mixed`) on every item, and never `aria-selected`.
- **A press on the label, Space or Enter** checks and unchecks. On a branch it checks everything in it, and unchecks when all of it that can be changed is checked already.
  The arrows only move. The chevron opens and closes.
- **On a link**, a press on the text and Enter follow it and check nothing; a press on the box, or Space, checks it. With the look off there is no box to press, and Space is the way.
- **Shift** with a press, on a link's text too, or Space checks every item that can be seen from the one pressed last to this one; an open branch between them is left to its own items. It never unchecks. Shift with the arrows checks
  nothing. **Ctrl+A** (Cmd+A) checks everything, the items of closed branches too.
- **Hidden items are not changed by a press**, those a filter hides and those you gave `hidden`: checking a branch in a filtered tree checks the items that are shown. The hidden ones still count, so a branch with
  an unchecked item out of sight is mixed. The items of a branch that is only closed are changed with it.
- **`aria-disabled="true"`** on an item keeps its state, and on a branch that of everything in it. Disabled items count too: a branch with an unchecked one is mixed at most.
- **The events** are `beforetreeselect`, to cancel, and `treeselect`. `items` is every checked item that has no items in it, in document order, hidden and disabled ones too. A branch is not among them,
  since its items are; one that is empty or not loaded yet is, when it is checked. `kind` is `'toggle'`, `'range'` or `'all'`, and `from` the item a range began at.
- **A lazy branch** can be checked before it is loaded, and the items that come are then checked, but for one that says `aria-checked="false"`. Serve it with `aria-checked="mixed"` where you know that some of its items are.
- **Items you add** say their own state, or take that of the branch they are put in. An item that moves keeps its state, and the branches it left and came to are counted again. A branch left with no items stays checked if it was.
- **A script** may write `aria-checked`: on an item, or on a branch for everything in it, hidden and disabled items too. The branches around it follow by the next microtask, and no event is fired, nor for items that come or go.
- A drag or Ctrl+X on a `movable` tree takes the one item, whatever is checked.

**In a form** (opt-in: `import '@vera-components/tree/form'` in place of `@vera-components/tree`; the plain entry carries no
form code, so its tree costs nothing for this and is in no `form.elements`). A selecting tree with a `name`, given as an attribute or a property, is then a
form field, as a `<select>` is: it submits one entry under that name
per chosen item, in document order, each the item's `data-value`, else its label's text. Values in a form tree must be unique, since the form submits values, not items (development warns, `tree-value-twice`). Give items a `data-value`: a
rename, a translation or an edited label changes the text, and development warns once (`tree-value-from-text`) when an
item is sent by its text. A chosen item in a closed or filtered branch is still sent, as a hidden `<option selected>` is.
`required` blocks an empty submission with `required-message` (default `"Choose an item"`). A form's reset chooses again
the items whose values were chosen when the tree became a field (the markup's `aria-selected="true"`), matched by value as a restore is and as `vera-select`'s reset is (so items a framework replaced are found, and every item of a chosen value comes back; under `selection="single"`, the first in document order), and fires no `treeselect`; inside a
`<fieldset disabled>` a field (a tree with `name` or `required`) is `aria-disabled` and its selection stays as it is,
while it can still be moved through and opened; a tree that is not a field selects there as it always has. Under this
entry every tree inside a `<form>` is listed in `form.elements`, as every form-associated element is, `name` or not.
A press on the words of its `<label>` goes to the item that Tab goes to.
**Import the form entry before any other tree import**: the tag is defined once per page, so a plain entry imported first
keeps every tree plain (development says `tree-form-too-late`), and one imported after the form entry stands down to it
without a warning. The form reads the tree through its own events and the items' `aria-selected`: a press is in the form within its own
task; a script that writes `aria-selected` itself, or a page that stops `treeselect`, has its choice in the form by the
next microtask.

With **checkboxes** the form sends one entry per checked item that has no items in it, a disabled or hidden one too. A branch that holds items sends nothing itself; one that is empty or
not loaded yet sends its own value while it is checked, for everything in it. `required` asks for one checked item. A reset and a restore check items by value as above, and the branches follow; a branch
that was sent before it was loaded gets all its items checked. An item that is not loaded when the page restores cannot be checked, and a branch that is not loaded and still `mixed` stays so.

**A press on a branch's chevron** (before the label's content) opens or closes it in every tree, also where a press on the label chooses or follows a link.

**Opening and closing** fires `treetoggle` on the host, bubbling, with `detail: { item, expanded, reason }` (`reason` is
`'pointer'`, `'keyboard'`, `'find'` or `'script'`). `tree.expand(item)` opens a branch and `tree.expand(item, false)` closes it, with the same event where that
changed it, and answers whether the branch is as asked: `false` for one with nothing in it. It opens that one and none around it. Writing `aria-expanded` on an item that is already in the tree shows and hides nothing by itself.

**A lazy branch that could not be loaded:** close it with `expand(item, false)`. Closing a branch ends its `aria-busy`, and opened again, while it is empty, it asks again.

**An item with `hidden`** is passed over by the keys, typing and the tab stop, and so is what is in it. It still counts in
`aria-posinset` and `aria-setsize`, unless a filter is on. Hiding the item that holds the focus moves nothing: that is yours to do.

**Filter.** `tree.filter(text)` hides the items whose label does not hold the text, in the language of the nearest `lang` and
whatever the case, and answers how many match. The branches around a match stay, open. A branch that matches by its own name shows
all its items, as open as it was unless a match is inside; the count is of the matches only. `tree.filter('')` brings back what was shown and open before, also where somebody opened or closed a
branch meanwhile.

```js
search.addEventListener('input', () => {
  const found = tree.filter(search.value);
  status.textContent = search.value === '' ? '' : `${found} found`;
});
```

- **The count is yours to announce**, in a `role="status"` of the page: only the page knows when somebody has stopped typing, and it
  usually shows the count anyway, which would then be said twice.
- Keys, typing, the tab stop and the positions go by what is shown. Focus on an item that is hidden goes to the branch shown around it,
  else to the next shown item, else to the last; with none shown, to the list itself.
- A selected item that is hidden stays selected, and is in `beforetreeselect`'s items when a choice adds to it.
- A branch that was never loaded is neither loaded nor searched. Items you add are filtered as they arrive; a label you rewrite in place,
  by its text node, waits for the next `filter` or change of items.
- An item you hid is not compared, and stays as you hid it. The filter hides by the same `hidden`, so a rule of yours that sets `display`
  on the items needs `:not([hidden])`. While a filter is on, `hidden` and `aria-expanded` are its own to give back.
- No `treetoggle` is fired for the branches a filter opens and closes again.

**Rename.** `tree.rename(item)` puts an `<input>` in the place of a shown item's label, and answers whether it is open. With `renamable` on
the host, F2 does it for the focused item. On touch there is no F2: call it from a button or a menu. If that menu gives the focus back to its
trigger as it closes, call it after that, since focus leaving the field ends the rename.

| In the field | Does |
| --- | --- |
| Enter | keeps the name; an empty one, or one a sibling has, stays with a validity message |
| Escape | puts the name back |
| leaving it | keeps a name that is valid and changed; puts an invalid one back and says so |

The name is selected up to its last extension, a branch's whole. Spaces around a typed name are dropped. Names are compared exactly, so
`readme.md` beside `README.md` is yours to refuse. After Enter and Escape the item has the focus; after leaving, it stays where the user went.

The host fires `beforetreerename`, bubbling and cancelable, with `detail: { item, name, previous }`, then writes the name into the label and fires
`treerename`. `treerename` means that the element wrote the name into the label: where the page took the item out by then, or left its label with no one
text to write in, only the first is fired. Cancel the first to render the name yourself, or to refuse it: the old label is back by then. Saving is yours, and so is a link's
`href`: a renamed link is the link it was. In a filtered tree the renamed item stays until the next `filter`.

`treerenameend` comes last, once for each rename that opened, with `detail: { item, name, reason }`. `reason` is `'written'`; `'kept'` (the old name, with Enter or by leaving);
`'undone'` (Escape); `'refused'` (left with an empty or a taken name); `'canceled'` (you canceled `beforetreerename`, so what the item is called is yours); or `'cut'` (the item, its one text or the element
went). `name` is what the item was left with in the first two, else `null`.

- **What is renamed is the label's one text.** The whole label is out of sight meanwhile, an icon in it too, and comes back as it was. An
  `<svg>` and whatever is `aria-hidden="true"` are not its text. A label with text in two places (`a<b>.md</b>`), or none, is not renamed:
  `rename` answers `false`, and development says why.
- The field has no `name` and belongs to no form, so it is in no form's data, blocks no submission, and its Enter submits none. Its `input` and
  `change` events do bubble.
- Your words: `rename-label` ("Rename {name}"), `rename-empty-message` ("A name is needed"), `rename-taken-message` ("{name} is already taken") and
  `rename-undone-message` ("Not renamed. {message}").
- An item you remove or move, or the element going, closes the field and keeps nothing. A label you render again meanwhile is written as it is then.

**Move.** `tree.moveInto(items, branch, before)` puts items, in the order you give, into a branch, or at the top level for `null`: in front of `before`, an item directly there, or at the end
for `null`. Leave `before` out where only the branch matters ("Move to…"): they go to its end, and one that is in it already stays where it is. It answers whether they moved: `false` where the order would come out the same, or where `before` is not directly there. Where `before` is itself one of
the items, the next one that stays is meant. Put it in a menu or a toolbar ("Move to…"): it is the way that needs no drag, and the one to count on for touch. With `movable` on the host:

- **A drag** of a label moves its item, and with it the other selected items that can be seen. On an item that is no branch it goes into the branch that holds it. A
  closed branch opens under a drag that stays on it, and closes again if nothing is put in it.
- **Ctrl+X** (Cmd on a Mac) marks the focused item, or the selected ones, and **Ctrl+V** on an item puts them there; Escape unmarks them. The clipboard is neither
  read nor written. With only branches at the top level the keys cannot reach that level: `moveInto(items, null)` can.
- Both are for a tree in the order of its names: they go into a branch, and leave what is there already where it is.

**Between two items**, for a tree whose order is the user's own, such as a site's pages: `movable="between"`. Ctrl+X and Ctrl+V go on as they are, and:

- **A drag** goes where the pointer is on a label. On a branch the top quarter is before it, the middle into it, at the end (also for an item that is in it already), and the bottom quarter after it; on another item the top half is
  before it and the bottom half after it. An item with no list of its own is no branch, so a drag never goes into it, and `may(to, before)` can refuse a place for a drag from outside. Below an open branch's label is before its first item. Below the last item of a branch the pointer's place from left to right (from right to left in
  such a page) picks how deep: after that item, or further out, after the branch it is in. A line shows the place, from the depth it is at.
- **Alt with an arrow** moves the focused item, and the other selected items that can be seen: Up and Down one place among its siblings, Right into the branch just above it, at the
  end, opening it, and Left out, to just after the branch it was in (Left and Right swap in right to left). Several items are gathered, in the tree's order, at the focused one's new place.
  Where nothing can move the keys do nothing, and Alt+Left and Alt+Right are still not the browser's Back and Forward while an item has the focus.
- While a filter is on, a drag goes into a branch only, and Alt with an arrow moves nothing: the items beside a place are not all shown.

The host fires `beforetreemove`, bubbling and cancelable, then `treemove`, with `detail: { items, to, before, reason }`. `before` is the item in `to` that they go in front of, or `null` for
the end, which it always is under a bare `movable`. Cancel the first to render the move yourself, or to refuse it, such as for a name that is there already. Items are never moved into
themselves or to where they are, and nothing is fired for that. The focus stays on the item moved. **A lazy branch that is not loaded** takes the items off the page: they come back with its own when it loads, so save on `treemove`.
Your words: `moved-message` ("{count} moved to {place}"), `placed-message` ("{count} moved to {place}, {position} of {total}", for a place among other items; the position is the first
moved one's), `cut-message` ("{count} to move") and `unmoved-message` ("Not moved"). The place is the branch's name, or the tree's `aria-label` at the top level, and is left out where that has none.

**Your say in where they may go:** `tree.mayMove = (to, before, items, reason) => boolean`. It is asked about every move a person would make: at each place a drag comes to and again at its drop, at Ctrl+V, and at Alt with an
arrow. A refused place takes no mark and no drop; refused by a key, "Not moved" is said, and what Ctrl+X marked stays marked. A closed branch that is refused still opens under a drag that stays on it, for the ones in it. The arguments are
what `beforetreemove` would tell, and that event comes after it, so a refusal fires none. To tell a person why, do it in your function where `reason` is `'keyboard'`: a key asks once (held down, Alt with an up or down arrow asks again), and a drag, `'pointer'`, at every place it comes to. `moveInto` does not ask: your script knows. Answer at once, not with a promise.

While a drag is over the tree `data-vera-drop` is on the branch it would go into, empty, or on the item it would go beside, as `before` or `after`. Each item being dragged has `data-vera-dragging`, from just after the drag starts, so that
what you draw by it is not in the image under the pointer, to its end. An item that is dragged because it is inside another has none of its own. No look of ours uses it, and a drag from elsewhere (below) marks none.

**A drag from elsewhere on the page**, such as a list of a folder's contents beside the tree. In that node's `dragstart` call `tree.takeDrag(event, data, may)`: `data` is anything of yours, and `may(to, before)`, which you can leave out, answers
whether a branch (or `null`, the top level) may take it, in front of `before` (or at the end for `null`); it is asked at each place entered and again at the drop, and a function that ignores `items` can be `mayMove` too. Branches are marked and open as under the tree's own drag, and the drop fires `treedrop`, bubbling, with `detail: { data, to, before }`. The tree
moves nothing: that is yours. It answers `false` without `movable`, and for a drag that began in the tree. Set some data on the event, or an engine may not start the drag, and let `effectAllowed` include `move`. A drag needs another way
beside it: a "Move to…" in a menu.

**Files from the desktop.** With `accepts-files` on the host a drop of files fires `treefiles`, bubbling, with `detail: { files, entries, to }`: `to` is the branch, or `null` for the
top level. Nothing is uploaded or added to the tree. A folder is in `entries` as the platform's own `FileSystemEntry`, to be read by you. Away from the tree the page must refuse a drop itself, or the browser opens the file.

**A button for the pointer alone**, such as the dots that open a menu, may be in a label where the same action has a key or a context menu: `<button type="button" tabindex="-1" aria-hidden="true">`.
A press on it is the button's: the focus stays where it was, nothing is chosen, opened or dragged, and your `click` listener hears it. What is `aria-hidden` in a label is no part of the item's name,
for typing, the filter and what is announced. A form's value is still the whole text where an item has no `data-value`.

**A file browser** is this element with a context menu and a few lines of yours. The menu's focus goes back as it closes, so each action waits a task:

<!-- recipe -->
```js
import '@vera-components/menu/plain';
import { moveInto, rename } from '@vera-components/tree/plain';

document.body.innerHTML = `
  <ul data-vera-tree data-vera-context-menu="files-menu" aria-label="Files" data-vera-renamable data-vera-movable data-vera-accepts-files>
    <li data-path="src"><span>src</span><ul><li data-path="src/index.ts"><span>index.ts</span></li></ul></li>
    <li data-path="README.md"><span>README.md</span></li>
  </ul>
  <div id="files-menu" popover data-vera-menu aria-label="File actions">
    <button type="button" value="file">New file</button>
    <button type="button" value="folder">New folder</button>
    <button type="button" value="rename">Rename <kbd>F2</kbd></button>
    <button type="button" value="top">Move to the top level</button>
    <button type="button" value="delete">Delete</button>
  </div>`;

const tree = document.querySelector('[data-vera-tree]');
let current = null;
let fresh = null;
/** The item with focus too: an engine may send no `contextmenu` for the keys that open a menu. */
for (const type of ['focusin', 'contextmenu']) tree.addEventListener(type, (event) => (current = event.target.closest('li')), true);
const add = (item, folder) => {
  const branch = item?.querySelector(':scope > ul') ? item : item?.parentElement.closest('li');
  if (branch) branch.setAttribute('aria-expanded', 'true');
  fresh = document.createElement('li');
  fresh.innerHTML = folder ? '<span>New folder</span><ul></ul>' : '<span>untitled.txt</span>';
  (branch?.querySelector(':scope > ul') ?? tree).append(fresh);
  /** After the tree has opened the branch: a field in a closed one takes no focus. */
  queueMicrotask(() => rename(tree, fresh) || (fresh = null));
};
const actions = {
  file: (item) => add(item, false),
  folder: (item) => add(item, true),
  rename: (item) => item && rename(tree, item),
  top: (item) => item && moveInto(tree, [item], null),
  delete: (item) => item?.remove(),
};
/** The item as the menu is chosen from: the focus that comes back when it closes is another `focusin`. */
document.getElementById('files-menu').addEventListener('menuaction', ({ detail }) => {
  const item = current;
  setTimeout(() => actions[detail.value](item));
});
/** Escape at a new item's first name takes it away again, and so does one that cannot be. Else save it here. */
tree.addEventListener('treerenameend', ({ detail: { item, reason } }) => {
  if (item === fresh && (reason === 'undone' || reason === 'refused')) item.remove();
  fresh = null;
});
/** `data-path` is yours: after a move or a rename the paths below it are old until you write them. */
for (const type of ['treemove', 'treerename', 'treefiles']) tree.addEventListener(type, ({ detail }) => { /* save */ });
```

**A whole one**, with the open folder as a list or a grid beside the tree, is [examples/file-browser](https://github.com/vera-js/vera/tree/main/examples/file-browser).

**Not tested** for moving, between two items too: any screen reader, touch, and whether each engine scrolls the tree under a drag at its edge.

**Not tested** for filter and rename: any screen reader, touch, an IME's own composition (its events are imitated), a framework's render in answer to
`beforetreerename`.

**Lazy branches.** Serve a branch closed with an empty `<ul data-vera-lazy>`. Opening it fires `treeload`, bubbling and
cancelable, with `detail: { item }`; the item is `aria-busy` until your items arrive in its group. Then the count is
announced (`loaded-message` on the host, default `"{count} items"`, with `loaded-message-one` and the language's other plural forms asked first), and if the branch had focus it moves to the first
new item that is shown. The count is of all that arrived. A folder that turns out empty says nothing by itself: take `data-vera-lazy`
off its group, and the wait ends, 0 is announced, and the branch is one with nothing in it. Put on such a one again, `data-vera-lazy` makes it a closed branch that asks when it is opened.

**Added later.** Items may come and go, and the list itself may come after the element. A whole list put in another's place is not
served: change the items in it, or put in a new `<vera-tree>`.

**Look.** Depth indents by nesting, a chevron turns on each branch, and `data-vera-guides` on the host draws a line down
each group. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look.

**With the look off, these are yours to draw:** the row with the focus (`[role="treeitem"]:focus-visible`), the chosen one (`[aria-selected="true"]`) and the one that is this page (`[aria-current="page"]`),
a checkbox's states (`aria-checked`, `mixed` too), where a drag would go (`[data-vera-drop]`: empty, `before` or `after`), a branch's chevron and a lazy one's wait (`aria-busy`).
In forced colors, which a high contrast theme turns on, a background and a shadow are not drawn: use an outline or a border there. `@vera-components/base` draws the focus, and in forced colors the chosen row and the drop marks.

**Not in this version:** interactive content of yours inside items that the keyboard reaches (put actions in a `<vera-menu opener="context">` over the tree
or a toolbar), and a flat or virtualized mode for very large trees. Every name is in
`custom-elements.json`.

## The tag, `<vera-tree>`

```js
import '@vera-components/tree';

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

## As one file you can edit

`@vera-components/tree/kit` is `<vera-tree>` as one readable file, `kit/vera-tree.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/tree/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/tree/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-tree>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/hooks/roving-focus`, `@verajs/hooks/typeahead`, `@verajs/styles`, `@vera-components/tree/behavior` and `@vera-components/tree/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/tree` or the kit file.
`./behavior` (`listOf`, `options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
