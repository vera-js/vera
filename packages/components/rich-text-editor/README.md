# @vera-components/rich-text-editor

A rich text editor over the `<textarea>` you write, whose HTML stays the form's, by a mark on the box around it and your toolbar. The tag, `<vera-rich-text-editor>`, does the same in the box's place.

<!-- recipe -->
```js
import '@vera-components/rich-text-editor/plain';

document.body.innerHTML = `
  <form>
    <label for="body">Text</label>
    <div data-vera-rich-text-editor>
      <div role="toolbar" aria-label="Formatting">
        <button type="button" data-vera-command="bold" aria-pressed="false">Bold</button>
        <button type="button" data-vera-command="heading" value="2" aria-pressed="false">Heading</button>
        <button type="button" data-vera-command="bullets" aria-pressed="false">List</button>
      </div>
      <textarea id="body" name="body" rows="8"><p>Hello</p></textarea>
    </div>
  </form>`;
```

## On your own box

The look is yours, as the tag's is. The import needs no core, and serves a box a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), a box is served only as the focus or a press comes to it: call `adopt(document)`, from the same import, after you add one, or `ready(box)`. A box that is taken out of the page gives its textarea back.

| `<vera-rich-text-editor>` | On your own box |
| --- | --- |
| `<vera-rich-text-editor>` around the `<textarea>` and the toolbar | `data-vera-rich-text-editor` on your own element around them |
| `data-format` on a button | `data-vera-command` |
| `toolbar`, `load`, `remember`, `lossy` | `data-vera-toolbar`, `data-vera-load`, `data-vera-remember`, `data-vera-lossy` |
| the `prompt`, `keptNote` and `failedNote` properties | `data-vera-prompt`, `data-vera-kept-note`, `data-vera-failed-note` on the box |
| `data-kept-note`, `data-failed-note`, which the element writes | the same two attributes: yours where you wrote them, ours while the text is kept or the editor did not load |
| `data-vera-state` | the same, on the box, from two frames after it is served |
| `editor.plugins = list`, `editor.upload = send` | `setPlugins(box, list)`, `setUpload(box, send)`, from the same import, before the live editor loads |
| `editor.ready()`, `editor.format(name, value)` | `ready(box)`, `format(box, name, value)` |
| `beforeformat`, from the element | the same, from the box |
| the other entries (`typing`, `shortcuts`, `list-view`, `outline`) | the same: they are plugins |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

- **The textarea stays the form's.** Its text is HTML, and the form, the label, validation, reset and restore are its own. With no script it is
  a textarea, and the buttons do nothing.
- **Its CSS is yours:** the element adopts no sheet, so nothing of it is in a cascade layer, and the page styles the toolbar, the menus and the text by
  their parts. What places a menu or a handle is inline style.
- **The live editor** takes the textarea's place to the eye. It is ProseMirror, in an entry of its own, `@vera-components/rich-text-editor/live`,
  which the element imports when the textarea comes into view, is pointed at or is focused, or at once with `load="eager"`. At connect
  it writes only what a page styles (the host's `data-vera-state="loading"`, its mark, the toolbar's part), so the first paint is the styled
  one. The rest waits two frames, each part for what it cost that paint on WebKit (macOS, over an empty element): the buttons' and keys'
  listeners with the textarea's own (about 0.3 ms; a press cannot come sooner), the in-view observer (0.45 ms), and the observers of a
  textarea put in later and of the toolbar attribute (0.12 ms together). `ready()` or `format()` called sooner start it all at once.
- **Install it** with `prosemirror-model`, `state`, `view`, `transform`, `commands`, `history`, `keymap` and `schema-list`. With no bundler, map
  those and the `live` entry in the page's import map.
- **The host says where it is** in `data-vera-state`: `loading` while the textarea shows, `live` once the editor is in its place, `kept` where the
  text is kept in the textarea (below), and `failed` where the editor could not load. Kept and failed, the `data-format` buttons are hidden, and
  the host carries a note (`data-kept-note`, `data-failed-note`; the `keptNote` and `failedNote` properties, English by default) that is also the
  textarea's `aria-description`.
- **What may not be in the editor keeps the textarea:** what runs, loads or styles by itself (`<script>`, `<style>`, `<iframe>`, `<svg>`, an
  `on…` attribute, `srcdoc`, a script's address, a `data:` address that is no image's, `rel="opener"`), the tags of a whole document (`<html>`,
  `<body>`), and under a `data-vd-untrusted`, on the element or above it, every `data-vd-*` too. The host is `kept`, and development lists what. `lossy`
  on the host opens such a text all the same, without it. A value your script writes later is read the same way: where it holds one of these, the
  editor gives the textarea its place back, with your script's text in it, and the host is `kept`. A letter typed at that very moment is lost.
- **Your HTML comes back as you wrote it.** At the load each block is read, written and compared with yours, and nothing of it goes with no word:
  - **A block nobody changed is written in your own characters**, its quotes, capitals, entities and line breaks, and so is what stands between two
    such blocks, a `<!-- comment -->` or `<?php … ?>` too. An undo brings them back, and an editor moved to another window keeps them. An HTML
    with an element left open (`<p>one<p>two`), or with words in a table and in no cell of it, is written in the editor's characters at the first change.
  - **A block that is changed keeps** every attribute (`class`, `id`, `style`, `data-…`, `@click`), a `<b>`, `<i>` or `<del>`, an item's or a quote's words with
    no `<p>` around them, words beside a block, the order of two marks over the same words, a `<pre>` with no `<code>`, an `<img>` with no figure or no `alt`, and
    its comments. It is written in the editor's characters: names in small letters, values in double quotes, white space as a browser shows it.
  - **What the editor has no place for is held** as your HTML, where it stands: a `<table>`, `<details>`, `<video>`, `<form>` or an element of your own as a block; an image,
    a button, an empty anchor or a comment among words. It is shown as its tag and its first words (`<table> Name Price`) in a `data-vera-part="held"`, never as a live
    element. It can be moved, taken out and brought back, and not edited; copied to another place, it is its words. Only the block it is in is held, not the text around it. Development names
    what for, and a plugin that reads the element makes a block of it. A form with a field named as something a reader asks an element for (`nextSibling`, `childNodes`,
    `style`) is held whatever plugin reads forms: such a field stands in for the form's own property.
  - **Elements of yours no command makes** are edited as themselves: a `<span>` and `<small>`, `<sub>`, `<sup>`, `<u>`, `<mark>`, `<abbr>`, `<cite>`, `<kbd>`, `<q>`, `<time>`,
    `<var>`, `<samp>`, `<dfn>`, `<ins>` and an `<a>` with no address, around words; and a `<div>`, `<section>`, `<article>`, `<aside>`, `<header>`, `<footer>`,
    `<main>`, `<nav>` or `<address>` around blocks, which is moved as one and stays whole when a block in it is turned into another. A plugin that reads one of these has it first.
  - **Commands, copies and pastes:** a paragraph made a heading, a quote or a code block keeps what it had. Enter in a block leaves its `id`, its `name` and
    the comment before it on the first half. Cut and pasted back, or dragged, words keep all of it; pasted twice, the `id` stays with the first; a text that
    had an `id` twice keeps both. Other pages and apps get none of it, and a paste from them brings none.
  - **Not kept:** a list's own attributes when it is turned into the other kind or into paragraphs, the comment before a block that is deleted or joined to the one above, and a new line is
    put between a changed block and the next where you had none.
  - **`data-vd-*` directives stay in the text** and start nothing in the editor. Once the page has loaded, development names one that no engine on it answers for.
  - **The editor shows few of them:** `class`, `lang`, `dir`, `align`, `width`, `height`, a list's `start`, `reversed`, `type` and `value`, and of a `style`
    the colors, fonts, text, borders and padding. So no directive starts in it, no `id` is there twice, and a `hidden` block is seen where it is
    edited. A class of yours can still hide or animate a block: `[data-vera-part="editor"] .reveal { opacity: 1; animation: none }` gives it back.
  - **Your server still cleans what it gets,** as with any field: a person can write the textarea by the browser's tools. And it escapes the value it
    prints into a `<textarea>`: an attribute may hold `</textarea>`.
- **The textarea is written before the page hears of a change**, block by block, so read it, and listen to its `input` and `change`, as before.
  An empty document is an empty value. A value your script writes on it is taken in at the next letter, when focus comes or goes, when a command
  runs or the form is submitted: what was typed and what the script wrote are both kept, and each is an undo step of its own. Where a script changed
  two places at once, what is typed between them comes after both. Undo goes on where the element moves to another window, or is taken out and put back, with the same text and the same plugins.
- **Commands,** by a button's `data-format` anywhere in the element, with markdown-editor's names: `bold`, `italic`, `strike`, `code`, `link`
  (`value` is the address; with none the whole link at the caret goes, a bold word inside it too), `link-edit` (the whole link at the caret
  chosen, for the page's own address field to change; a new address keeps the link's `rel` and new tab), `link-rel` (`value` is one of `nofollow`,
  `sponsored`, `ugc`, `noopener`, `noreferrer`: on for the link at the caret, or every link chosen, and off where each has it), `link-new-tab`
  (`target="_blank"`, toggled the same way; a served link keeps these, and any other `rel` word or `target` beside them), `heading` (`value` is the level, 2 without one; the same level again is a
  paragraph), `paragraph`, `quote`, `divider`, `code-block`, `bullets` and `numbers` (off in a list of that kind, the other kind in the other; blocks of different kinds, or a heading, become one list, as Turn into makes it), `indent`, `outdent`, `move-up`, `move-down` (the blocks the selection touches change place with the one above or below, the selection with them), `insert` (the `/` list on a new paragraph), `turn` (below), `image` and `image-alt` (below), `undo` and `redo`. A button with
  `aria-pressed` says whether its command is on at the selection, and an item with `aria-checked` the same. `beforeformat` (bubbling, cancelable, `detail: { name, value }`) is asked
  before a command changes the text, and only when it would. `format(name, value?)` runs one from a script.
- **Keys:** Mod-B, Mod-I, Mod-Shift-X, Mod-E (code), Mod-Z, Mod-Shift-Z and Mod-Y, Shift-Enter (a line break), Mod-Enter (out of a code block), Enter at the end of a code block after two empty lines (out of it, the two lines gone: the `code-enter` command), Alt-ArrowUp and Alt-ArrowDown (move the block), Alt-F10 (to the toolbar, while it is shown: at its `tabindex="0"` control if it roves, as Tab enters it, else its first) and Escape in the toolbar (back to the text, unless a control in it used the Escape).
  Mod is Meta on Apple platforms and Control elsewhere.
- **The `/` list:** a slash typed at the start of an empty paragraph opens a list of blocks, from every plugin's `insert`; what you type
  after it narrows the list, arrows move in it, Enter or Tab makes the block (taking the slash and its text away), and Escape closes it and keeps
  what was typed. Focus stays in the editor, which names the list in `aria-controls` and the chosen row in `aria-activedescendant`.
- **Recently used:** a bare `/` list opens with the last three blocks made, newest first (a block your `beforeformat` refused is not one
  made). They last across visits only where you name a place for the editor's durable preferences: `remember="notes"` keeps them in
  `localStorage` under `vera-rich-text-editor:notes`, beside any other preference stored there, and editors given the same name share them.
  Without `remember` nothing is stored; storage the browser refuses leaves them to the visit.
- **The handle and the `+`,** for the pointer, in the gutter beside the block under it (else the caret's, while the editor has focus), on the element's start side, so on its right in a right-to-left page: a
  press on the handle selects the block, Shift and a press every block from the chosen ones to it, and a drag, by a mouse, a pen or a finger, moves it anywhere the schema takes it (into a note, among
  another list's items), in one undo step, with a line where it would go and Escape to put it back. Held near the top or bottom of what is
  seen, it scrolls what the editor scrolls in (the editor itself, given a height, or a pane with `overflow: auto` around it, else the page), and the held block wears
  `data-vera-block="lifted"`; a change to the document while it is held ends the drag. The `+` makes a paragraph after it with the `/` list open (the `insert` command,
  which a toolbar button can run too). Neither is in the Tab order: Alt and an arrow move a block, and `/` opens the list. Moving from a block to
  its handle never hides the handle: the block is let go only when the pointer leaves the element.
- **The placeholder:** the textarea's own `placeholder` while the document is empty; else the `prompt` property ("Type / for blocks" without
  one) on the empty block the caret is in. It is drawn by the block's `::before` from `data-placeholder`, and is never part of the value.
- **The toolbar:** the first `role="toolbar"` in the element is the `toolbar` part, where the page put it. With `toolbar="floating"` it
  floats above the selection instead: shown while text is selected and seen, hidden when the selection is empty or scrolled out of what
  shows it, and kept while focus is in it (Shift+Tab from a selection reaches it). It goes in the top layer as a `popover="manual"`, so a
  scrolled pane or a transformed ancestor never clips or moves it, anchored to a node of ours on the selection's box (the
  `selection-anchor` part); the look places it with `position-anchor: var(--_vera-rich-text-editor-anchor)`. A toolbar that is already
  a popover of the page's stays the page's, and development says so. Where the engine has no popovers, it stays where the page put it.
- **Images:** a figure, its image and a caption the user writes, as `<figure><img src alt><figcaption>…</figcaption></figure>`; a bare
  `<img>` in a text is read as one with no caption. It is written bare again until it gets a caption. Its address loads from http, https or a relative path, or in your own HTML is the image
  itself (`data:image/…`), and a text with any other is kept in the textarea. An image in a sentence is held (above). `image` (its value is the address) puts a figure after the block the caret is in, or in the place of an empty one,
  with the caret in its caption; `image-alt` (its value is the words) sets the alt text of the figure the caret is in or that is chosen. Your
  picker or field runs them, as for `link`. **Uploads are yours:** an image file pasted or dropped on the text goes to `editor.upload`,
  and the address it answers is put in by `image`, so `beforeformat` is asked. Each file is its own upload: one it refuses puts nothing in, and the next still comes; an answer that
  comes after the editor has gone is dropped. Without `upload`, a pasted
  file is the engine's.

  ```js
  editor.upload = async (file) => {
    const body = new FormData();
    body.append('image', file);
    const response = await fetch('/images', { method: 'POST', body });
    return (await response.json()).address;
  };
  ```
- **Links:** an address (http, https, mailto, tel) pasted over chosen text links it, rather than taking its place, by the `link` command,
  so `beforeformat` is asked; any other paste is a paste. A `data-vera-part="link-card"` of the page's in the element, marked `hidden`,
  is the link card: while the caret is in a link and the editor or the card has the focus, it floats under the link (in the top layer, like
  the floating toolbar, and placed by the look the same way), and its `data-vera-part="link-address"` anchor gets the link's address
  (shown without its scheme or `www.`). Its buttons are the page's, by command name: `link` with no value unlinks, `link-edit` chooses the
  link. Escape in it goes back to the text. The page's `hidden`, address and text are given back when the editor goes.

  ```html
  <div data-vera-part="link-card" hidden>
    <a data-vera-part="link-address" target="_blank" rel="noopener noreferrer"></a>
    <button type="button" data-format="link-edit">Edit</button>
    <button type="button" data-format="link">Unlink</button>
    <button type="button" data-format="link-new-tab" aria-pressed="false">New tab</button>
    <button type="button" data-format="link-rel" value="nofollow" aria-pressed="false">Nofollow</button>
    <button type="button" data-format="link-rel" value="sponsored" aria-pressed="false">Sponsored</button>
  </div>
  ```
- **Turn into:** `turn` makes the block one kind, with these values of its own: `paragraph`, `heading-1` … `heading-6`, `quote`,
  `code-block`, `bullets`, `numbers`. It never toggles (the single buttons do): on the kind the block already is, it does nothing. Out of
  any list or quote first, so a list item turned into a heading is a heading among the blocks; all of it is one step of undo. A selection
  across blocks turns every one of them. The kind is the nearest list or quote around the block, else its own; across blocks of different
  kinds it is none (mixed). The control is the page's: its items carry `data-format="turn"`, a value and `aria-checked`, which the editor
  sets on the one whose kind the block is, and on none for a mixed selection; a `data-vera-part="turn-label"` in it gets that item's words,
  or its own while none is checked, and its own are given back when the element is done.

  ```html
  <vera-menu>
    <button slot="trigger">Turn into: <span data-vera-part="turn-label">Text</span></button>
    <div slot="menu" popover="auto">
      <button role="menuitemradio" aria-checked="false" data-format="turn" value="paragraph">Text</button>
      <button role="menuitemradio" aria-checked="false" data-format="turn" value="heading-1">Title</button>
      <button role="menuitemradio" aria-checked="false" data-format="turn" value="heading-2">Heading</button>
      <button role="menuitemradio" aria-checked="false" data-format="turn" value="quote">Quote</button>
      <button role="menuitemradio" aria-checked="false" data-format="turn" value="bullets">Bulleted list</button>
    </div>
  </vera-menu>
  ```

## Plugins

Our own features are plugins of the same shape as yours, so what you add is never second class: the core names only `doc`, `paragraph` and
`text`. Set `plugins` before the editor loads; it is read once.

```js
import { toggleMark } from 'prosemirror-commands';

editor.plugins = [{
  name: 'highlight',
  marks: { highlight: { parseDOM: [{ tag: 'mark' }], toDOM: () => ['mark', 0] } },
  commands: { highlight: () => (state, dispatch) => toggleMark(state.schema.marks.highlight)(state, dispatch) },
  active: { highlight: (state) => state.doc.rangeHasMark(state.selection.from, state.selection.to, state.schema.marks.highlight) },
  keys: { 'Mod-Shift-h': 'highlight' },
}];
```

- **`nodes` and `marks` are ProseMirror's own specs**, `parseDOM` and `toDOM` included. The order of `plugins` is the order in the schema,
  after ours.
- **A command** is made for the button's `value`: `(value) => (state, dispatch, view) => boolean`, ProseMirror's own command inside.
- **`insert`** lists what the plugin offers in the `/` list: `{ label, words?, description?, command, value?, group? }`, a command by its
  name and value as a button has them, under `group` or the plugin's name.
- **`active`**, by a command's name, answers whether it is on, for `aria-pressed`.
- **`keys`** name a command by its keys. A later plugin is asked first, and passes a key on by answering false.
- **`labels`** give a command its words, by its name, for the keyboard shortcuts panel: a command with keys and words is shown there,
  under the keys that run it.
- **A name is one plugin's**: a node, mark or command named twice is refused, with both plugins named, and the textarea stays.
- **`replaces: true`** lets a plugin's names take the place of the same names before it, ours included: your own `bold`, a `link` mark with
  attributes of your own (ours keep working on it), an `active` of yours for one of our commands. A replaced node or mark keeps its place in
  the schema; the core's `doc`, `paragraph` and `text` are never replaced.
- **What is drawn is checked, whatever a document holds.** A drawing is an array of allowed elements and attributes; an address must be http,
  https, mailto, tel or relative; an attribute with no `validate` takes text, numbers, booleans and null alone; `style` takes custom properties
  whose value passed a `validate`. A drawing that fails is drawn as a plain box around its content, and development names the plugin. `elements`
  names what a plugin draws beyond ours; what can run or load (`script`, `iframe`, `object`, `embed`, `svg` and others) can never be named. A
  paste is read in a document that loads and runs nothing, with only what is allowed.
- **What a plugin does not read is kept** on its elements too, and what its drawing writes is its own. `keeps` in a node's or a mark's spec says two
  things more: `tags`, others of its `parseDOM` it is written back with (`keeps: { tags: ['b'] }` on our `strong`), and `inner`, the elements its drawing has
  inside whose attributes are kept (`['img', 'figcaption']` on our `figure`). With `pageOnly: true` it is read from your HTML and never from a paste.
- **`harmless`** names elements of the plugin's own `parseDOM`, or wrappers around them, that may go with no word said: they are neither held nor a reason to keep
  the textarea, and are gone from a block once it is changed.
- **`proseMirror`** takes ProseMirror's own plugins as they are. It is the line where these promises end: they are your page's code.

## Markdown as you type

The shortcuts Notion, Gutenberg and Google Docs answer, in a plugin of its own, `./typing`, so its one dependency
(`prosemirror-inputrules`, an optional peer: `npm install prosemirror-inputrules`) is only on the pages that ask for it.

```js
import { typing } from '@vera-components/rich-text-editor/typing';

editor.plugins = [typing()];
```

- **At the start of a paragraph:** `# ` to `###### ` make a heading, `> ` a quote, `- `, `* ` or `+ ` a bulleted list, `1. ` a numbered list
  from that number (joining the list above where the number continues it), three backticks a code block, and `---` a divider.
- **Inside text:** `**bold**`, `*italic*` or `_italic_`, `~~struck~~` and `` `code` `` take the mark as the closing character is typed. A
  letter or digit before the opening keeps the characters (`2*3*4`, `snake_case`).
- **Backspace** right after one gives back the characters as typed. Nothing fires inside a code block, and a rule for a block or mark your
  plugin list leaves out is typed text.

## Keyboard shortcuts

Every key the editor answers, ours and every plugin's, in a `<dialog>` of yours, as Gutenberg's panel (Shift+Alt+H) shows them. It is a
plugin in its own file, `./shortcuts`, read from the same table the keys run from: it cannot show a key that does nothing, and a key a
plugin of yours takes from ours is shown as yours.

```js
import { shortcuts } from '@vera-components/rich-text-editor/shortcuts';

editor.plugins = [shortcuts(document.querySelector('#keys'), { columns: ['Action', 'Keys'] })];
```

- **The table** is drawn into the dialog once, when the editor is live: a row per command with words (`labels`), its keys as the platform
  writes them (⇧⌘Z on Apple's, Ctrl+Shift+Z elsewhere, each in the platform's own order), each in a `<kbd>`; two keys for one command are joined by `or`. The column heads (`columns`) and that word
  (`or`) are yours to word. Each row is headed by its command, so a screen reader reads the two together. The table is the `shortcuts-table` part; the dialog carries `data-vera-shortcuts` for the look.
- **Keys in a text of yours:** `keyWords('Mod-Shift-z', apple)`, from the same entry, is a key as the table writes it: `⇧⌘Z` when
  `apple` is true, `Ctrl+Shift+Z` when it is not.
- **Opening:** the page opens the dialog as it likes; Shift+Alt+H opens it from the text (the `shortcuts` command), and closing it puts
  the focus back in the text.
- **Given back:** when the editor goes, the table and the mark go, and the dialog is as you wrote it.

## List View

Every block of the document as a tree, as Gutenberg's List View is: the way to see a long document whole and move a block far, and on a
phone the comfortable one. It is a plugin in its own file, `./list-view`, drawn into a `<nav>` of yours, wherever it is: a sidebar, a
drawer, a sheet.

```js
import { listView } from '@vera-components/rich-text-editor/list-view';

editor.plugins = [listView(document.querySelector('#blocks'))];
```

- **The rows:** the top blocks, and one level in for the blocks a container holds (a quote's paragraphs, a list's items). A row says the
  block's kind (a `<div>` and its like is a "Group", what is held is "HTML") and its first words; an empty block's row says its kind alone and has `data-empty`. `listView(nav, { names })` names a kind in
  your words, by node name: `{ paragraph: 'Texte' }`.
- **A tree a screen reader reads:** `role="tree"` named by the nav's `aria-label`, each row a `treeitem` with its level and its place among
  its own; the row whose block holds the caret has `aria-selected="true"`. One Tab stop: the arrows, Home and End walk the rows.
- **Choosing:** a press, Enter or Space puts the caret in the row's block and the focus in the editor. Shift and a press chooses every block
  from the chosen row's to that one, among one parent.
- **Moving:** Alt+↑ and Alt+↓ move the row's block among its own, as the editor's keys do. The row's handle slid moves it anywhere the
  document takes it, an item into another list too: a line shows where it goes first, Escape puts it back. Each move is the editor's own
  move: one step of undo, one `input`.
- **Kept cheap:** a row is kept while its block is unchanged, so typing in a block rewrites its row alone, and the caret moving to another
  block is two attribute writes, however long the document.
- **Yours again after:** the nav carries `data-vera-list-view` while the editor is live, for the look to key on; when the editor goes, the
  tree and the mark go, and the nav is as you wrote it.
- **Parts:** `list-view-tree`, `list-view-item`, `list-view-handle`, `list-view-line`; the nav has `data-moving` while a row is held.

## Outline

The document's headings, in a nav of yours, kept as the text changes: a plugin in an entry of its own, so a page without it loads none of it.

```js
import { outline } from '@vera-components/rich-text-editor/outline';

editor.plugins = [outline(document.querySelector('#outline'))];
```

```html
<nav id="outline" aria-label="Outline"><h2>Contents</h2></nav>
```

- **Where you like:** beside the editor, in a sidebar or a drawer. What the nav already holds stays first; the list goes after it, and the
  nav is given back as it was found when the editor goes. While live it carries `data-vera-outline`.
- **An ordered list, nested by level.** Each heading is a `<button type="button" data-vera-part="outline-item" data-level="2">` with its
  words; a deeper heading is in a list inside the item before it, and a skipped level makes no empty item (an `h3` after an `h1` is in the
  `h1`'s list, `data-level="3"`). An empty heading's item says "Empty heading" and carries `data-empty`; `outline(nav, { empty })` gives the
  words in your language.
- **The heading the caret is under** has `aria-current="location"`, and only it; above the first heading, none does.
- **A press** puts the caret at the start of that heading, in view, with focus in the editor. Items are buttons, not links: there is no
  address to go to.
- **Typing writes nothing** in the nav unless a heading's words or level changed; the current mark is written only when it moves.

## The tag, `<vera-rich-text-editor>`

```js
import '@vera-components/rich-text-editor';

document.body.innerHTML = `
  <form>
    <label for="body">Text</label>
    <vera-rich-text-editor>
      <div role="toolbar" aria-label="Formatting">
        <button type="button" data-format="bold" aria-pressed="false">Bold</button>
        <button type="button" data-format="heading" value="2" aria-pressed="false">Heading</button>
        <button type="button" data-format="bullets" aria-pressed="false">List</button>
      </div>
      <textarea id="body" name="body" rows="8"><p>Hello</p></textarea>
    </vera-rich-text-editor>
  </form>`;
```

## As one file you can edit

`@vera-components/rich-text-editor/kit` is `<vera-rich-text-editor>` as one readable file, `kit/vera-rich-text-editor.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/rich-text-editor/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/rich-text-editor/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-rich-text-editor>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/rich-text-editor/behavior`, `@vera-components/rich-text-editor/kit` and `@vera-components/rich-text-editor/live`. `@vera-components/rich-text-editor/live` imports `prosemirror-commands`, `prosemirror-history`, `prosemirror-keymap`, `prosemirror-model`, `prosemirror-schema-list`, `prosemirror-state`, `prosemirror-transform` and `prosemirror-view` too, and those import packages of their own.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/rich-text-editor` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
