# @vera-components/lightbox

## 0.3.0

### Minor Changes

- ccaf078: **Breaking: the names that said "picture" say "image".** The `<picture>` element is not meant and stays.
  
  - **image-cropper:** the part `data-vera-part="picture"` is `data-vera-part="image"`, in your markup and your CSS. A copy of the `./kit` file needs it in its `static styles`, wherever `[data-vera-part="picture"]` stands.
  - **lightbox:** `data-vera-href="picture"` on an action is `data-vera-href="image"`.
  - **markdown-editor:** the entry `./pictures` is `./images`, its `pictures()` is `images()`, `PictureOptions` is `ImageOptions`, and what it draws is `data-vera-part="image"`. `./pictures` is gone.
  
  In the first two a development build says so where it meets an old name. With the old one the cropper makes no crop, so change the markup of your pages in the same step as the package.

## 0.2.7

### Patch Changes

- c0ba04c: An image is called an image, no longer a picture, in descriptions, READMEs and messages. The lightbox's default words change with it: its name is "Images", and what stands in the place of one that failed is "This image did not load.". A page that gives its own words by `label` or `failed-text` sees no change. No part, attribute or value has another name.
- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.6

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.5

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.4

### Patch Changes

- 1af655a: In development, `<vera-lightbox>` waits a task before it says that it has no links, so links the page writes right after the element no longer bring the warning.
- 63b403e: The viewer opens with the focus on its close button in every browser, and Tab goes through its buttons alone. In Chrome and Firefox the list of pictures was a stop too, with nothing to press; the arrow keys, Home and End work from every button.
- Updated dependencies [debc3a5]
- Updated dependencies [982c5bf]
  - @verajs/hooks@0.2.4

## 0.2.3

### Patch Changes

- 46647f2: Every press of an arrow key and of the previous and next buttons counts. One made while the pictures were still sliding asked for the picture already on its way, so of two quick presses one was lost. Now it goes on from the picture the list is sliding to. A finger or the wheel on the list takes over, and `lightboxchange` still fires once, where the list comes to rest.

## 0.2.2

### Patch Changes

- 82c4f43: A zoomed picture follows the mouse that pulls it. The browser began its own drag of the picture instead, so it stayed where it was in Chrome and Firefox, and in Safari it went on following the mouse after the button was let go. A picture can no longer be dragged out of the viewer with the mouse.
- Updated dependencies [2a03ee9]
- Updated dependencies [e0f3103]
  - @verajs/hooks@0.2.3

## 0.2.1

### Patch Changes

- 13e886e: `@vera-components/lightbox/structure` registers `<vera-lightbox>` with no look, for a page that styles it itself, and `@vera-components/lightbox/lightbox.css` is the look as a file, for a `<link>`.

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
- c56c17d: With `data-vera-look="none"` the lightbox's bar of buttons stands at the foot of the screen, over the picture. It stood below the viewer, which cuts off what is outside, so its buttons were not to be seen.
- Updated dependencies [a59ffd9]
- Updated dependencies [6da21c6]
  - @verajs/hooks@0.2.2

## 0.1.1

### Patch Changes

- f4e8ceb: The link to a tour step's target is not shown in the step with `data-vera-look="none"` either. The words of a lightbox's buttons are read at each opening, as its README said.
- Updated dependencies [9c5c506]
  - @verajs/hooks@0.2.1
