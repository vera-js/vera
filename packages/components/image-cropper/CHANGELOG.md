# @vera-components/image-cropper

## 0.3.0

### Minor Changes

- ccaf078: **Breaking: the names that said "picture" say "image".** The `<picture>` element is not meant and stays.
  
  - **image-cropper:** the part `data-vera-part="picture"` is `data-vera-part="image"`, in your markup and your CSS. A copy of the `./kit` file needs it in its `static styles`, wherever `[data-vera-part="picture"]` stands.
  - **lightbox:** `data-vera-href="picture"` on an action is `data-vera-href="image"`.
  - **markdown-editor:** the entry `./pictures` is `./images`, its `pictures()` is `images()`, `PictureOptions` is `ImageOptions`, and what it draws is `data-vera-part="image"`. `./pictures` is gone.
  
  In the first two a development build says so where it meets an old name. With the old one the cropper makes no crop, so change the markup of your pages in the same step as the package.

## 0.2.5

### Patch Changes

- c0ba04c: An image is called an image, no longer a picture, in descriptions, READMEs and messages. The lightbox's default words change with it: its name is "Images", and what stands in the place of one that failed is "This image did not load.". A page that gives its own words by `label` or `failed-text` sees no change. No part, attribute or value has another name.
- 0e08a63: The README shows the `wire` line for the `./kit` file in a file of its own, imported first. In one file, as it stood, the imports run first, and a tag that is in the page's HTML already had no look, or drew nothing.

## 0.2.4

### Patch Changes

- 2648cee: The `./kit` file says what a page loads for its tag, as `static dependencies`: a list of packages, empty where the tag needs no script at all. A tool that publishes a page reads it from the class.
- 4128cb1: In the `./kit` file, each part's look is in one rule where it was in two or three.
- 2648cee: The `./kit` file has types: a named import of its class compiles under `strict`, with the tag's properties and events. Where a component has no look of its own, or has it from its behavior, the file says so.

## 0.2.3

### Patch Changes

- 100f478: New: `./kit`, the component as one readable file to import or to copy and edit, with its CSS in `static styles`, and `./behavior`, what it does with no look and no tag registered. The kit file needs `@verajs/styles`, an optional peer; the entries of before need nothing new.

## 0.2.2

### Patch Changes

- af0a587: `@vera-components/image-cropper/structure` registers `<vera-image-cropper>` with no look, for a page that styles it itself, and `@vera-components/image-cropper/image-cropper.css` is the look as a file, for a `<link>`.

## 0.2.1

### Patch Changes

- e0f3103: The first press after something on the page was dragged is a press in Safari too. Safari sends no `pointerdown` for it, so it did nothing: a bar or a handle did not move, a stroke was not drawn, a row was not lifted, and an open list stayed open at a press outside.

## 0.2.0

### Minor Changes

- a2b41b1: In a document all of a component's CSS is now in the cascade layer `vera`, so your own CSS overrides any of it.
  
  - A class of a layered framework wins once your CSS states the order before the framework's import. For Tailwind v4: `@layer theme, base, vera, components, utilities;`. A margin utility on a dialog needs no `!` then. Without that line `vera` comes last and wins over the utilities, as it did before.
  - **Breaking:** in a document any rule of yours in no layer now wins, a `* { padding: 0 }` or a `:where()` one too, which used to lose. An old reset in no layer takes our margins and paddings, and the places of popups, dialogs and dragged parts. Put it in a layer named before ours: `@layer reset, vera;`.
  - **Breaking:** in a document `input { border: … }` in no layer now draws a border inside `<vera-input>`'s box. A layer named before `vera` is the way out.
  - Only our `!important` rules are in no layer; the page's lock behind a modal dialog is one of them now, so `html { overflow-y: scroll }` still does not undo it. `overflow-anchor: none` (kanban, sortable-list) and `box-sizing: border-box` on split-view's panes are no longer `!important`.
  - In a shadow root nothing changes.

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 744b5d8: Two fingers on the picture of `<vera-image-cropper>` zoom the crop about the point between them, and take it along as they move. The page's own pinch zoom is off over the picture, and one finger scrolls as before.
- 0f2ec90: Turning by quarters: write a number field `data-vera-part="turn"` and buttons `turn-left` and `turn-right`. The crop's four numbers are then of the picture as it is turned, the preview and `toFile` follow, and the five numbers served again show the same crop.
