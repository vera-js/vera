# @vera-components/rich-text-editor

## 0.2.7

### Patch Changes

- 72bc787: An image is called an image, and no longer a picture, in messages and docs, as in the avatar, the image, the cropper and the lightbox before.

## 0.2.6

### Patch Changes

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

- 465a679: Words of a form were left out where a field had certain names, with nothing said: a form gives a field named `nodeType` or `childNodes` in place of its own property. The rich text editor holds such a form whole, as your HTML, beside a plugin that reads forms too; a field called `name` or `title` changes nothing. A paste in either editor keeps its words whatever the page's fields and pictures are called: in Firefox and WebKit a picture named `body` had left the paste out. The scheduler reads an event's own words the same way.

## 0.2.2

### Patch Changes

- c39c1f6: The types `RichTextEditor` and `Live` are interfaces now. A `Live` no longer passes for a `Record<string, unknown>`: hand over a copy, `{ ...it }`, where one is asked for. The members of both are the same.

## 0.2.1

### Patch Changes

- 123a76f: A mark on your own box around a `<textarea>` of HTML and its toolbar, `<div data-vera-rich-text-editor>`, does what `<vera-rich-text-editor>` does: `@vera-components/rich-text-editor/plain`, with no core. A button says its command as `data-vera-command="bold"`. The options are the tag's with `data-vera-` before them, `data-vera-prompt`, `data-vera-kept-note` and `data-vera-failed-note` among them, and `ready`, `format`, `setPlugins` and `setUpload` are functions with the box first. Plugins set on the tag after it is in the page and before the live editor loads are now read. `<vera-rich-text-editor>` goes away in the next minor version. Until then it works as before, and in development it prints, once for a page, the markup to write in its place.

## 0.2.0

### Minor Changes

- bf35ff1: **Breaking:** `prosemirror-inputrules` is an optional peer dependency, which npm no longer installs by itself. A page that uses the `./typing` entry adds it: `npm install prosemirror-inputrules`. The other entries never read it.

### Patch Changes

- 39e754b: `custom-elements.json` lists the states your CSS can read (`vera-states`: a tab's `aria-selected`, a listbox option's), and what you write on your own nodes inside the element (`vera-markup`: a panel's `data-value`). Data alone: no code changes.
- ee503ae: The editor gives your HTML back as you wrote it. A block nobody changed is written in your own characters, its quotes, capitals, entities and line breaks, after an undo and in another window too. A changed one keeps every attribute, `<b>`, `<i>` and `<del>`, an item's words with no `<p>`, the order of two marks over the same words, a `<pre>` with no `<code>`, a bare `<img>`, and its comments. What stands between two blocks stays, `<!--more-->` and `<?php … ?>` too.
  
  What the editor has no place for no longer keeps the text in the textarea: a table, a video, a form, an element of your own, a picture or a button in a sentence is held as your HTML where it stands, shown as its tag and first words, never live. It can be moved, taken out and brought back. A `<span>`, a `<div>`, a `<section>` and their like are edited as themselves.
  
  The textarea is kept for what may not be in the editor alone: what runs, loads or styles by itself (`onclick`, `srcdoc`, a script's address, `<style>`, `<iframe>`), the tags of a whole document, and, under a `data-vd-untrusted`, any `data-vd-*`. An attribute that runs was dropped with no word before. `lossy` opens such a text without it.
  
  The editor shows few of your attributes, so no directive starts in it and no `id` is there twice. Turning a block into another kind carries what it has. Enter leaves the `id` on the first half. A cut and paste or a drag in the editor keeps all of it; other apps get none, and a paste from them brings none.
  
  A picture written in its own address (`data:image/…`) opens. `keeps` in a plugin's spec names the other tags and the inner elements it keeps. Development names what is held and why, and a `data-vd-*` that no engine on the page answers for.
  
  A `<pre>` that begins with an empty line no longer loses it at each opening. A mark inside another is written once. The value is written in a document no window shows, so writing it loads no picture and makes no custom element.
  
  This makes the live part larger, the one that loads when the textarea comes into view, is pointed at or is focused: from 16.4 to 25.9 KB, gzipped. The element itself stays at 4.1 KB.

## 0.1.1

### Patch Changes

- 5f63406: A little smaller, with nothing changed in how they work.
- 839db23: An editor in a frame that the page takes out, or in a window that is closed, ends with it. In Chromium it reported a ResizeObserver error at every frame from then on.
- d9ece4e: Undo goes on where the element moves to another window, or is taken out and put back, with the same text in it.
- a65f8ec: A form around the editor hears one `input` for a change, from the textarea. The browser's own event for the editable area came to it as well, with no value to read: in every browser for the rich text editor, in Firefox and Safari for the other two.
- 4f53eab: A value your script writes on the textarea while the editor has focus is no longer lost at the next letter: the script's text and the typed one are both kept, each an undo step of its own, and `change` is told only for what the person changed. Where the editor would lose part of such a value, the textarea takes its place back with that value in it, as at the load.
- 1e1cf29: Moving the editor's element leaves no empty box behind: one of the editor's size stayed beside the textarea, one more at each move.
- f0aae01: `move-down` (Alt+Down) moves blocks below the last one when the selection ends at the very start of that last block. It threw, and nothing moved.
- e7ad9c4: A scroll that brings a row or a tab to the edge shows all of it. WebKit and Chromium keep a scroll to whole pixels, so it could stay cut by up to a pixel.
