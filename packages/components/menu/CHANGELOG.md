# @vera-components/menu

## 0.2.6

### Patch Changes

- 85de5f4: In the `./kit` file, a submenu inside a submenu no longer hangs Chromium when it opens. A copy of the file needs the edit by hand, in four lines of `static styles`. Each is the first line of its rule; the line under it stays:
  
  - `:host([popover]) :where(:host > [slot="trigger"], [popovertarget][aria-haspopup="menu"])::after,` becomes `:host([popover]) :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"])::after,`
  - `:host([popover]) :where(:host > [slot="trigger"], [popovertarget][aria-haspopup="menu"]):dir(rtl)::after,` becomes `:host([popover]) :where([data-vera-menu] > [slot="trigger"], [popovertarget][aria-haspopup="menu"]):dir(rtl)::after,`
  - `:where(:host([popover])) :where(:host > [slot="trigger"][data-vera-expanded], [popovertarget][data-vera-expanded]),` becomes `:where(:host([popover])) :where([data-vera-menu] > [slot="trigger"][data-vera-expanded], [popovertarget][data-vera-expanded]),`
  - `:where(:host([popover])) :where(:host(:not([popover],[hidden]))),` becomes `:where(:host([popover])) :where([data-vera-menu]:not([popover],[hidden])),`
  
  The first two are what hangs.
- 82d16ec: In the `./kit` file, a popup that fits on neither side of its button slides into the window, as the tag's own does. The rule for it stood behind a selector, where a browser drops it. In a copy of the file, take `:host` or `:where(:host)` out of the line that says `@position-try --vera-slide {`.
- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.5

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.4

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.
- 6a6edbe: The tag stays. Development no longer says that it goes away, and neither does the README. The form without it, `./plain`, stays too.

## 0.2.3

### Patch Changes

- ac76d33: A menu that the component opens (the context menu's press or key, an arrow on the trigger, `show()`) takes the focus at once. It took it a moment later, at the popover's `toggle`, so a key pressed in between went to what had the focus before. The press that opened the menu chooses nothing in it: an Enter that a page's own handler opens it with is not heard as one on its first item, and neither is a held Enter or Space. `show('none')` after another `show()` leaves the focus where that one put it.
- 228154f: The check, the sort triangles and the reveal button's dot are shapes, no longer characters. The select's buttons say `×` and the table's open row has a dash, which every font has. A page font that lacks a sign makes the browser look through the computer's fonts for it, which held up the first drawing. A page that gives its own check with `content` also takes the shape away: `border: 0; rotate: none; inline-size: auto; block-size: auto` (for the table's triangles, `clip-path: none; background: none`).
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.2

### Patch Changes

- 2e2a984: A closed popup no longer makes the page slower to read. In Chromium, one closed tooltip, popover or menu was enough: after some changes of the page, a script that read a computed style made the browser lay the whole page out for that read. Now a popup asks for its place only from just before it opens until it has closed and faded out.
  
  While it is placed it has the attribute `data-vera-placed`. A `position-area` of your own still wins.
- f0a0305: In a shadow root the focus goes back to the button, or to what had it before, when the popover closes with the focus inside. Chromium gives it back in a document and loses it in a shadow root, at Escape and at every other close.
- 651fb67: An open menu no longer makes other popovers slow. With a rule like `body:has(dialog:modal)` on the page, the menu's own rule for the button of an open menu could make Chrome restyle the whole page each time any popover opened or closed, a tooltip too.
  
  The button has `data-vera-expanded` while its menu is open. If you style it with `:has(> [slot="menu"]:popover-open)`, use `[slot="trigger"][data-vera-expanded]` instead. `<vera-menubar>` reads the same mark, so take the two versions together: with an older `@vera-components/menu` the open item in the bar has no fill.
- a84b2a0: A mark on your own popover does what `<vera-menu>` does around it: `<button popovertarget="actions" aria-haspopup="menu">` and `<div id="actions" popover data-vera-menu>` with `@vera-components/menu/plain` and `menu.css`, and no core. `data-vera-context-menu="actions"` on any number of elements makes it their context menu: `beforemenuopen`, new, comes before it shows, and it and `menuaction` say in `detail.target` which was pressed. `show(menu, focus, at)` opens it from a script. The tag has the event and the detail too, and in both, items put in while the menu is open are served, and the focus of one that was replaced goes to the menu. `<vera-menu>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.
- c7e3388: `custom-elements.json` names what the plain form reads and writes too, under `vera-plain` beside `modules`: its entries, and its attributes, functions, events, parts, states and tokens, in the shape of the `components.json` of a component with no element. Each attribute says what holds without it, and what goes in it.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.1

### Patch Changes

- a8e4c8b: In forced colors (a high contrast theme) the text of the item with the focus can be read in Chrome. The browser put a plate of the page's background behind it, and in some themes that is the color of the text.
- 77b829c: `@vera-components/menu/structure` registers `<vera-menu>` with no look, for a page that styles it itself, and `@vera-components/menu/menu.css` is the look as a file, for a `<link>`.
  
  With the look off, `data-vera-look="none"`, a submenu is level with the item it opens from; it stood 5px above it, which made room for the look's own padding.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

### Patch Changes

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- 6da21c6: tooltip: the focus that a closing popover gives back to a trigger opens its tooltip once the close is over; Chromium threw "Invalid to show a popover during another show operation" to the page, and it stayed closed. menu, roving-focus: a closed menu with no item to reach is no longer warned of; it is said as it opens.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- e9072b7: Smaller, with nothing changed in how it works.
- 48adf7d: Submenus: a `<vera-menu>` among another menu's items is one. ArrowRight goes in and ArrowLeft comes back (swapped right to left), Escape closes one menu at a time, a resting mouse opens it, a choice closes every menu, and it opens beside its item.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
