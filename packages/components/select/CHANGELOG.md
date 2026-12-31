# @vera-components/select

## 0.2.9

### Patch Changes

- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.8

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.
- 0218e89: In the `./kit` file, the check of a chosen option says its value once where it said two, of which the first was never read.

## 0.2.7

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.6

### Patch Changes

- a048f35: The arrow of a `<vera-select>` points down in a page that reads right to left; it pointed to the side.
- 228154f: The check, the sort triangles and the reveal button's dot are shapes, no longer characters. The select's buttons say `×` and the table's open row has a dash, which every font has. A page font that lacks a sign makes the browser look through the computer's fonts for it, which held up the first drawing. A page that gives its own check with `content` also takes the shape away: `border: 0; rotate: none; inline-size: auto; block-size: auto` (for the table's triangles, `clip-path: none; background: none`).
- Updated dependencies [882e35f]
  - @verajs/hooks@0.2.5

## 0.2.5

### Patch Changes

- 2e2a984: A closed popup no longer makes the page slower to read. In Chromium, one closed tooltip, popover or menu was enough: after some changes of the page, a script that read a computed style made the browser lay the whole page out for that read. Now a popup asks for its place only from just before it opens until it has closed and faded out.
  
  While it is placed it has the attribute `data-vera-placed`. A `position-area` of your own still wins.
- 514f6c2: A press on the words of a `<label>` focuses the select, the calendar or the tree in a form (`@vera-components/tree/form`) it names, as it does a native field: a select's trigger, the calendar's day and the tree's item that Tab goes to. Before, the focus went nowhere. A select does not open for it.
- c291a5d: A select has a search input only where something is searched: with `searchable`, `creatable` or `remote`. Until now every select had one, hidden, and with `light` it was in your page, so `form.querySelector('input')` could find it before your own. **A page that reached for `[part="search"]` in a select with none of the three finds nothing there now;** it was hidden and did nothing.
  
  As the list closes, by a choice or by Escape, the focus goes to the trigger only from in the select, from nowhere, or from a box around the select. A `change` or `toggle` listener that moves it, to the next field for one, keeps it there, and so does a field that had it all along.
- aaaceb1: A `<vera-select>` that takes one choice, with `selected` on two of its options, has the last one, as a native `<select>` does. It had both, and showed both names. With `multi` it still has all of them.
- cd1c836: `<vera-select>` reads options that come into it after it is in the page, as those drawn with it: the value, `selected`, groups and what a reset goes back to. A choice made before they came is kept. Setting `.options` still wins, and with `light` it is the way to give later ones: development says so. A `selected` added to the markup later chooses its option while nobody has chosen, as in a native select, and a select given them that way first watches nothing.
- ce1448d: `<vera-select sizing="options">` is as wide as its longest choice, as a native select is, but not with `multi`. Without it a select is as wide as its place, as before.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.4

### Patch Changes

- 4e24d80: A form's reset takes `<vera-select>` back to the value it was first drawn with, also where that was given as a property: `value="a"` in JSX, or `select.value = 'a'` before you append it. It went to nothing. An option that is `selected` in the markup still comes first, and a value written later is not a default, as in a native select.
  
  With `value="a"` as an attribute, a reset now shows the option's name where the options came after the element, and still goes back to it once an option was added to the markup.

## 0.2.3

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.
- bb629c1: `<vera-select>` says its description and its error: `aria-describedby` and `aria-invalid` on the element reach its trigger, where the focus is. They stayed on the element, so a hint or an error tied to it was shown and never read out. The description needs an engine with element references (Chrome and Edge 135, Firefox 136, Safari 16.4).
- 487ed35: Letters typed right after a searchable `<vera-select>` opens all reach its search line. The search gets the focus a frame after the open, and until then a letter moved the highlight and was lost to the search, so on a slow frame "lis" searched for "is". Backspace and Delete in that moment no longer take a value away, and Tab leaves the select, where it went to the search of the list it had just closed.
  
  A letter typed on a closed `<vera-select>` with a search line opens it and is the first letter of the search's text. It moved the highlight and was not in the search, so "lis" searched for "is". Without a search line nothing changes.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.2

### Patch Changes

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.2.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- f6fc93e: An option whose value is empty can be chosen by `value`, by `selected` in the markup and by a reset. `value = ''` always chose nothing. With `required`, an empty first option is no answer, as in a native select.
- b9b71a0: A tenth smaller: the notes in its style sheet are no longer sent to the page.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1

## 0.2.0

### Minor Changes

- 6d25e10: Select's hooks come from `@verajs/hooks`, the one package the hooks became (an entry per hook): `@vera-components/select` depends on `@verajs/hooks` in place of `@vera-hooks/listbox`, and its files import `@verajs/hooks/selectable` (the listbox hook, renamed for what it does), which imports `@verajs/hooks/light-dismiss`. The combobox trigger the hook held is select's own now; what select does and its API are unchanged. Under a bundler nothing changes for the app: npm installs the new dependency. **What it breaks:** a page that loads select from a CDN through an import map must map `@verajs/hooks/selectable` and `@verajs/hooks/light-dismiss` (the files `dist/vera-hooks-selectable.min.js` and `dist/vera-hooks-light-dismiss.min.js` of `@verajs/hooks`) where it mapped `@vera-hooks/listbox` and `@vera-hooks/light-dismiss`.
- f3f3017: Every select's shadow root adopts one shared stylesheet, where each root parsed its own copy of the rules: on Playwright's WebKit (Windows), 200 closed selects mount in 78 ms where they took 205, and Chromium and Firefox are faster too. What it breaks: `VeraSelect.styles` is now `{ cssText, styleSheet }` (the shape `@verajs/styles` takes) instead of a string, so code that read it as a string, such as `VeraSelect.styles.includes(…)`, reads `VeraSelect.styles.cssText` instead. Passing it on to `applyStyles` or a `styles` option works as before.

### Patch Changes

- f4bc0e6: Under `@verajs/hot` in development, the entry evaluated again (a Vite re-run) defines `<vera-select>` again and hot swaps the live elements to the new code, where it used to warn `defined-twice` and keep the old code: the registration guard now tells a tag hot manages (its class carries `Symbol.for('vera.hot')`) from a real second copy of the package, which still warns and stands down. Production bundles are unchanged.
- 6e1c7b0: The bundle carries the popover's updated stand-in, which a press-opened popover uses to read before it writes. The stand-in now notes the shadow roots its trigger crosses only after the previous open's listeners are removed. Nothing select does changes.
- a07d5c1: `<vera-select>`'s `create` and `filter` events are typed, like its `change`: a TSX `onCreate` or `onFilter` reads `e.detail` with no cast (with this release's `@verajs/jsx`). They are typed on the element only (`'~events'`), so neither name is claimed for the rest of your app, and `addEventListener('create', …)` still gives a plain `Event`. Types only; no shipped byte changes.
- 80ad11e: `<vera-select hidden>` is hidden. The host's `display` came from an author-origin rule in both modes (`:host` in the shadow root, a scoped rule in light DOM), which outranks the browser's own `[hidden] { display: none }`, so a hidden select stayed on the page. The root rule is now keyed so that a hidden host has no author `display` at all and the browser's rule hides it, whether `hidden` is set before or after the first render; `hidden="until-found"` keeps its block box, as the browser intends.
- bd9e1f3: Home and End show the first and last option even when it is already the active one. Scrolled to the end of an open list with nothing chosen, Home made no change to the active row (the first option already was), so the list stayed at the end and the active option was out of view; End after scrolling back to the top was the same.
- b4e8045: A select of more than 200 options draws only the rows in view, from a `./window` entry it loads itself as its options pass 200; the list keeps its full height, the row you were reading stays put as rows above it change size, a search starts its results at the top, and a scroll made just after opening (a drag to the end, a wheel turn, an arrow key) is kept rather than undone by the open placing the chosen row, and a list that goes long while open stays where it was read. On a 1,500-option select (Playwright's Chromium, Firefox and WebKit, Windows), opening falls from 75–179 ms to 13–22 ms (264 → 17 ms for a list of fonts), and a search keystroke is up to 105 ms faster. A jump far down the list draws the rows it arrives at: a few milliseconds more on Chromium and Firefox than when every row was already drawn, and on WebKit a drag to the end lands a frame later (type-ahead there is faster). A select of 200 options or fewer draws as before. Every page that loads select carries 338 more bytes (gzip) for the switch; the long-list code (2.8 KB) loads only when a list is long. Where `./window` cannot load, every row is drawn and `select-window-failed` is said once. `select/fonts`: a font whose face does not load is dimmed and marked `data-font="failed"`, so a reader does not pick a font they never saw; `--vera-select-font-failed-opacity` sets the dimming. Rows coming into view are read before any preview font is set, so a list of fonts lays out once per batch rather than once a row (16 forced layouts to 1 after a jump far down, on Chromium).
- 9905c86: A key that moves to an option out of view shows the whole option. WebKit and Chromium keep a scroll to whole pixels, so the option could stay cut by up to a pixel at the edge of the list.
- Updated dependencies [1b71a77]
- Updated dependencies [cecf761]
- Updated dependencies [641edd4]
- Updated dependencies [a49f7fd]
- Updated dependencies [f286176]
  - @verajs/renderer@0.3.6
  - @verajs/core@0.5.3

## 0.1.1

### Patch Changes

- 94bfec5: A disabled select shows no remove buttons, and a remove button pressed just before it was disabled removes nothing. A key pressed on a remove or clear button belongs to that button: the list stays closed and no pill goes (Tab still closes an open list). When a pill is removed with its focused button, focus moves to the next pill's button, else the one before, else the trigger. One match is announced as "1 option". The remove and clear buttons are 24px, and the active row has an outline in forced-colors mode. It takes the listbox and light-dismiss fixes of this release.
  
  `change` is no longer `composed`, as a native control's is not: a listener outside the shadow root that holds the select no longer hears it (`input` still crosses).
- Updated dependencies [94bfec5]
  - @vera-hooks/listbox@0.1.1
