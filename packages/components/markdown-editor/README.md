# @vera-components/markdown-editor

A Markdown editor over the `<textarea>` you write, by a mark on the box around it and your buttons. The tag, `<vera-markdown-editor>`, does the same in the box's place.

<!-- recipe -->
```js
import '@vera-components/markdown-editor/plain';

document.body.innerHTML = `
  <form>
    <label for="body">Text</label>
    <div data-vera-markdown-editor>
      <div role="toolbar" aria-label="Formatting">
        <button type="button" data-vera-command="bold" aria-pressed="false">Bold</button>
        <button type="button" data-vera-command="heading" value="2" aria-pressed="false">Heading</button>
        <button type="button" data-vera-command="link">Link</button>
      </div>
      <textarea id="body" name="body" rows="8"></textarea>
    </div>
  </form>`;
```

## On your own box

There is no sheet to link: the look comes with the live editor. The import needs no core, and serves a box a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), a box is served only as the focus or a press comes to it: call `adopt(document)`, from the same import, after you add one, or `ready(box)`. A box that is taken out of the page gives its textarea back.

| `<vera-markdown-editor>` | On your own box |
| --- | --- |
| `<vera-markdown-editor>` around the `<textarea>` and the buttons | `data-vera-markdown-editor` on your own element around them |
| `data-format` on a button | `data-vera-command` |
| `tab-indents`, `symbols`, `load`, `accepts-files` | `data-vera-tab-indents`, `data-vera-symbols`, `data-vera-load`, `data-vera-accepts-files` |
| `upload-label`, `suggest-label` and every other word | the same with `data-vera-` before it: `data-vera-upload-label` |
| `editor.plugins = list` | `setPlugins(box, list)`, from the same import, before the live editor loads |
| `editor.format(name, value)`, `insert`, `commands`, `select`, `reveal`, `receive`, `ready` | the same, as functions with the box first: `format(box, 'bold')` |
| `editor.selection` | `selectionOf(box)` |
| the events, from the element | the same, from the box |
| the other entries (`tables`, `suggest`, `uploads`, `marks`, …) | the same, with the box for the editor |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

- **The textarea stays the form's.** Its text is plain Markdown, and the form, the label, validation, reset and restore are its own. With no
  script it is a textarea, and the buttons do nothing.
- **The live editor** takes the textarea's place to the eye, and styles the text as you write: bold is bold, and the signs are out of sight but where
  the caret is (`symbols` keeps them in sight). It is CodeMirror 6, in an entry of its own, `@vera-components/markdown-editor/live`, which the
  element imports when the textarea comes into view, is pointed at or is focused, or at once with `load="eager"`. Until then nothing of the
  element's is in the page's first paint: it watches the textarea and its buttons from two frames on, and `ready()` called sooner starts it at
  once. A press on a button before the editor is there waits for it: each button once, in the order they were pressed.
- **The look of the words** is small: bold, italic, strikethrough, headings by size, and code in the page's `monospace` on a pale ground. Each is a `data-vera-part` to style: `bold`, `italic`, `strike`, `code`, `link`,
  `heading-1` to `heading-6`, `code-block`, `quote`, as in `[data-vera-part="heading-1"] { font-size: 2em }`. `data-vera-look="none"` on the box leaves it out.
  The text is in `monospace`, as CodeMirror has it: `[data-vera-part="editor"] .cm-content { font-family: system-ui }` gives it a font of yours, and code keeps its own.
- **Its CSS.** In a document that look and the menu of `./suggest` are in `@layer vera`, as every component's sheet is, so your own CSS changes it. The rest (the
  notes, the marks, a file's line) is a CodeMirror theme, in no cascade layer, as CodeMirror's own is: a rule of yours in no layer wins over it by
  specificity, and a class of a layer (a Tailwind utility) does not. Change those inner parts through the `--vera-*` tokens.
- **`symbols="never"`** keeps the signs out of sight at the caret too, for people who don't know Markdown. The text is the same Markdown. Its rules for editing are an entry of their own,
  `@vera-components/markdown-editor/unseen`, which the element imports with the live one; with no bundler, map it too, and `@vera-components/markdown-editor/cells`, which it asks for where the text has a table.
  `unseen` and `tablesReady`, which that entry exports, are for the element: `tablesReady(text)` waits for the table's entry before the editor is drawn.
  - **Bold, italic and strikethrough before the words:** pressed with nothing chosen and the caret in no word, they are for what is typed next, over spaces and Enter too. The button is on
    from the press. A move of the caret gives it up, and in a word the press is still the word's. `beforeformat` fires at the press, with a change that changes nothing, and canceled there is no look to come. A
    look that Markdown cannot write right against the letter beside it is left off: no other letter is changed.
  - **A table is typed in as a table.** The caret goes from cell to cell with the arrows, Home and End stay in the cell, and no key takes a bar: taking out over several cells empties them, and the
    whole table goes only when all of it is chosen. A column is as wide as its longest cell, up to 20em, and a table wider than the box scrolls. One in a quote or a list stays text. Without the
    entry a table shows its signs where the caret is in it, and development says so (`markdown-editor-no-cells`).
  - **A copy keeps its looks:** a mail, a page or a word processor gets headings, lists, quotes, tables, links and the rest as HTML, and a plain text the words as they are seen, with `- ` and `1. ` before
    items and tabs between cells. A choice that begins in the middle of a bold word is bold. An editor of ours gets the Markdown itself, in every mode of `symbols` and without the entry for rich pastes.
    It comes on the HTML's outer element, `data-vera-markdown`, which any page can write too, so it goes in only where a reader saw all of it: its words are those of the plain text, sign for
    sign, raw HTML included, and every address opens a page, a mail or a call. Otherwise your plugins and the plain text have their turn. In a bold word, a link, a heading, an item, a quote or a
    cell the pasted words keep their looks and those around them theirs; where Markdown cannot write that, the words go in alone. Ctrl+Shift+V takes the words alone. Code is copied as plain text, and a drag still moves the
    Markdown as it stands.
  - **A key takes out what is seen:** Backspace behind a bold word takes its last letter, and the signs go with the last letter of what they are about. Backspace at the start of a heading makes it plain words.
  - **At the edge of bold** the caret stays in what it came from. Written on from the last letter, words are bold; from the space after it, plain; Right at the very end of the text leads out. A space typed at the
    end of bold stands outside the signs, and the next letter goes in with it. Enter ends bold and begins it again in the next paragraph.
  - **A link's address** is not seen, so give people the link card (`./link-card`, below), which shows it, opens it and takes another one. An address one types by hand is in sight while the caret is in it.
  - **An input method** (a phone's keyboard, Japanese, an accent of two keys) writes undisturbed, since a change beside its letters would end them. What it writes on an empty line right over words is one paragraph with them. So after a space it writes at the end of bold the signs are seen
    until the next letter. Not tried by hand on a phone.
  - **Enter begins a paragraph** and writes the empty line Markdown needs for one. That line is drawn as a small gap, and no key or press puts the caret in it; Backspace at a paragraph's start joins the two. An
    Enter counts two characters to `maxlength`. **Shift+Enter** is a single line break, which a page shows as a space unless its renderer keeps breaks. A text that comes with single breaks shows them as lines and is
    saved as it was, and one with several empty lines shows all but the gaps.
  - **What a line begins with is drawn:** a list has bullets, or its numbers, a quote a bar at its side, `---` is a line across the text, and the `===` under a heading is out of sight. Each is one thing to the
    keys: the caret stands behind it, and Backspace there takes it whole. What a letter would turn into something else goes beside it: a word typed at a line across is on a line of its own. The bullet is
    hidden from a screen reader, and a number is text.
  - **A bar typed in a cell** of a table, or pasted with no line break, is a letter of it, written `\|`, and does not end the cell.
  - **What is typed stays as typed:** `2*3*4`, `2024. A year` and `<b>` are seen as they were meant. Where Markdown would read a sign, a `\` is written before it, out of sight; never in code or in an address.
    In a paragraph of more than about 2,500 letters fewer places are tried, and a sign may be read as one. One that is no longer needed may stay, and one that was in the text is never taken out. What is pasted is read as Markdown, so a pasted `**bold**` is bold and a pasted `2*3*4` loses its stars.
    A fourth space at the start of a line is not taken, where it would make code of it.
  - **What is finished turns,** and one undo brings the signs back, and they stay:
    - in a line: `**bold**`, `*italic*`, `***both***`, each with `_` too, `~~struck~~`, code between backticks, two or more where one is in it, and `[words](address)` or `![words](address)`, a title behind the address or none.
      Only where a word begins: `my__init__x` and `list[0](x)` stay, and `__init__` by itself is bold. An address that opens no page, mail or call stays letters;
    - at a line's start: `- `, `* ` and `+ `, a number of one or two digits with `. ` or `) `, `- [ ] ` and `- [x] `, `> `, `# ` to `###### `, and `---` or `***` alone in the line. A letter right behind the `***` that turned makes it stars again;
    - three backticks or `~~~`, a language behind them or none, with Enter: a block of code, its end written too. An end you type yourself right over it takes its place, and a letter behind an end that is there begins a paragraph under the block. In a quote or an item they stay letters;
    - a table: `| a | b |`, then `| - | - |` on the next line or in the next paragraph, with as many cells. A row to write in comes with it, and `| c | d |` written right under a table is its next row.
  - **Its look** follows the text's size and direction. The parts `bullet` and `divider` are yours to style, and `.cm-line[data-vera-drawn="item"]` and `[data-vera-drawn="quote"]` are the lines; `.cm-line[data-vera-gap]`
    is a gap, whose height is its `line-height`.
  - **Still seen:** the signs of code blocks; a table and an image (of `./images`) as text while the caret is in them; signs with no words in them yet; and signs Markdown itself takes for text. One
    case of these can come up: where the space before `**(a)**` is taken out, a letter stands against the look, and Markdown has no way to write that.
- **Install it** with `@codemirror/state`, `view`, `commands`, `language`, `lang-markdown` and `@lezer/common`. With no bundler, map those and the
  `live` entry in the page's import map.
- **Where it cannot load** the textarea stays as a plain one, the `data-format` buttons are hidden, and development warns (`markdown-editor-no-live`). A load that failed is tried again only by a new page.
- **The textarea is written before the page hears of a change**, so read it, and listen to its `input` and `change`, as before. A value your script
  writes on it is taken in at the next letter, when focus comes or goes, when a command runs or the form is submitted: what was typed and what the
  script wrote are both kept, and each is an undo step of its own. Until then the open editor shows the text it had: `editor.receive(text)`, in place of writing the value, shows it at once. Where a script changed two places of one line at once, a
  letter typed between the two lands after both; where it changed only capitals, in no more than 1,000 characters, the letter stays in its place.
  Line breaks come back as `\n`, whatever the text had: a textarea holds them so. What the textarea's own undo knew is gone once the editor is in its place.
- **Commands,** by a button's `data-format` anywhere in the element: `bold`, `italic`, `strike`, `code`, `link` (with an address as its `value`, the link at
  the caret goes there from now on, or the words become a link to it, written so that Markdown reads back what was given; an address that would run something is refused), `heading` (`value` is the
  level, 1 to 6, or 0 for plain text; 2 without one), `bullets`, `numbers`, `tasks`, `tick` (the box of a task), `quote`, `divider`, `table`
  (`value` is how many columns), `indent`, `outdent`, `move-up` and `move-down`. A second press takes
  a format off, and what was selected stays selected. `heading`, the lists and `quote` leave front
  matter alone (from `---` on the first line to the next `---`). `<vera-toolbar>` around the buttons gives them the arrow keys.
- **`move-up` and `move-down`** take the block the caret is in past its neighbor: a list item with everything under it, a paragraph, a table, a code block, a quote. A numbered
  list counts on, an item leaves its list only past the list's end, never the item it is in, and anything else goes past a whole list. A heading goes alone, without what is under it. Alt with an arrow moves lines, whatever they are.
- **`aria-pressed`** on a button that has it follows the caret's line. Bold over two lines is not seen. In a code block only `code` is on, and only
  `code`, `indent`, `outdent` and the two moves do something. `tick` is on where the task is done.
- **Keys:** Ctrl+B, Ctrl+I, Ctrl+K for a link, Ctrl+Shift+X for strikethrough, and Ctrl+Alt+1 to 6 for a heading of that level, Ctrl+Alt+0 for plain text; on Apple platforms Command, and
  Option for Alt. On a Windows layout where Ctrl+Alt with a digit types a sign, as AltGr does, the sign is typed.
- **Tables** are drawn as tables while the caret is not in them. A press in a cell, or the caret coming in, shows the text. One in a quote or a list stays text.
- **Tasks** have a checkbox in the place of `[ ]`, but where the caret is on it. A press ticks it: the text is changed, in one undo step, and the textarea fires its `input`. By
  key it is the `tick` command. In a read-only text the box is disabled.
- **Two directions:** a line goes the way of its own first letter, so Arabic and English lines stand each at their own side. A `dir` on the textarea decides for all.
- **Enter** in a list, a task or a quote starts the next one. On an empty one it goes out one level, or ends the list. Shift+Enter is a line break. The numbers of the items
  after it are not changed: Markdown counts from the first. In a table Enter, with Shift too, goes to the cell below, and from the last row to a line of its own under the table: it never cuts a row in two. At the end of a row's line it is a line break, for
  the next row; with `symbols="never"` it goes on as in the cell.
- **Tab leaves the editor.** With `tab-indents` it indents in a list or a code block and goes from cell to cell in a table, until the last, where it writes a new row with `symbols="never"`, and Escape lets the next Tab leave.
- **Paste:** a web or mail address pasted over words is their link. Ctrl+Shift+V pastes as text.
- **Focus:** a pointer press on a button leaves focus in the editor, or moves it there. A press by key moves it there too.
- **Undo** takes each command back in one step, and goes on where the element moves to another window, or is taken out and put back, with the same text. A command that would go over `maxlength` does nothing. A text that arrives in an empty editor nobody has written in, such as one
  your page fetched, is no undo step.
- **HTML tags** are typed as they are: no `</div>` is added after `<div>`. A page that wants that gives `autoCloseTags` of `@codemirror/lang-html` in a plugin's `extensions`.
- **A press has a limit.** Bold, italic or strikethrough over a very long selection that cannot be worked out in a set number of tries and
  characters does nothing, and never half of it.
- **Files:** pasted files fire `beforefiles`, and with `accepts-files` dropped ones too. Cancel it to take them, then `insert()` what you want in the
  text, at `detail.at`: the caret, or where they were dropped. `detail.text` is what was pasted beside them: Excel and Word copy an image of the words too. With `accepts-files` a dropped file nobody takes does nothing.
- **Images** of the text are drawn in it by a plugin in an entry of its own: `import { images } from '@vera-components/markdown-editor/images'`, then `editor.plugins = [images()]`. `![words](address)` is its image while the caret is
  not in it; with the caret in it the text stands there, and the image behind it. A press selects the whole, so Backspace takes it out. With `symbols="never"` Backspace right behind it, or Delete right before it, does too, as one step to undo; elsewhere these take a letter of its text. An address one types is loaded when typing rests, not at each letter. One that
  cannot be loaded is shown as its text, and is asked for again once its text was gone into and left.
  - `images({ address: (written) => … })` gives the address to load for the one in the text, for a path that is relative to the page the text becomes, or `null` for none. Where it throws, as `new URL` does for the `http://` of an address half typed, that one image is not drawn and the console has the error. An image from another site tells that site that the text
    was opened, so refuse those where people write texts for each other.
  - One in a drawn table, and one whose address stands elsewhere in the text (`![words][1]`), stays text. The look is `[data-vera-part="image"]`.
- **Uploads** are a plugin in an entry of its own. You send the file; it holds the place, shows that the file is on its way, and writes the address.

  ```js
  import { uploads } from '@vera-components/markdown-editor/uploads';

  editor.plugins = [uploads({
    upload: async (file, { signal }) => {
      const answer = await fetch('/files', { method: 'POST', body: file, signal });
      if (!answer.ok) throw new Error(answer.statusText);
      return (await answer.json()).url;
    },
  })];
  ```

  - Pasted files are taken, and dropped ones with `accepts-files`; `takes: (file) => file.type.startsWith('image/')` says which. From an `<input type="file">` of yours: `uploadFiles(editor, input.files)`, from the same entry, puts
    them at the caret, or at a place given third. An image pasted beside words is left, and the words are pasted.
  - **On its way** it is drawn in the text and not written, so the form holds no sign of it. People write on, and the place goes with its words. Call `onprogress(share)`, beside `signal`, with 0 to 1, for the bar.
  - **Then** an image is written for an image, with the file's name as its words, and a link for the rest; `write: (file, address) => '…'` writes what you like. It is one undo step and one `input`, and no caret moves. Several files stay in their order, whichever comes first.
  - **What fails** says so in its place, with a button that sends it again and one that gives it up. So does one that would go over `maxlength`, and one with no address. Given up, or with the editor gone, its `signal` is aborted and its answer writes nothing.
  - **Before you save:** `uploadsOf(editor)` lists what is not in the text yet, as `[{ file, failed }]`, and `uploadschange`, bubbling, says `{ waiting, failed }` at each change.
  - **The words** are the element's attributes: `upload-label`, `upload-done-label` and `upload-failed-label`, with `{name}` for the file's, `upload-cancel-label`, `upload-retry-label`. The look is `[data-vera-part="upload"]`, its `data-state` `waiting` or `failed`.
- **Events:** `beforeformat`, cancelable, with `{ name, value, change }`. For the text itself listen to the textarea's `input`.
- **`format(name, value)` and `insert(text, at)`** do the same from a script, once the live editor is there: `await editor.ready()` first, which loads it and is
  false where the textarea stays.
- **Places in the text:** `editor.selection` is `{ from, to }`, or `null` before the live editor is there. `editor.select(from, to)` selects and scrolls there
  (one number puts the cursor), and `editor.reveal(at)` scrolls a place to the middle and leaves the selection. Neither takes the focus. The document's own `selectionchange` says when to read it again.
- **`editor.commands()`** lists the commands for a menu of your own, a plugin's too: `[{ name: 'bold', keys: 'Mod-b', on: true }, …]`. `keys` is null with none, `on` says whether the caret stands in it
  (always false for a plugin's own), and a heading that is on has its level as `value`. The list is empty before the live editor is there. `format(name)` runs one.
- **A whole text from outside,** such as another writer's, or one a server or an assistant made: `await editor.receive(text, { from })`, where `from` is the text it
  was made from (left out, the text as it is now). What was typed since stays. It answers `{ taken: true }`, or, where the person changed the same line since,
  `{ taken: false, now, clashes }`: nothing is written, and `clashes` are those lines' places in `now`, the text as it is (an empty place where the person took the lines out). It waits for an input method to finish, fires
  no `input`, and is one undo step; with `undo: false` the person's undo leaves it. Where the live editor cannot load, a text made from another one is not taken.
- **Plugins:** `editor.plugins = [{ name: 'mark', commands: { mark: (state) => change }, keys: { 'Mod-Shift-h': 'mark', 'Mod-Alt-t': 'table 3' }, paste: (data, state) => change }]`.
  A key runs a command by its name, with a value after a space. It is a letter, a digit or a named key, as in `Mod-Enter`; with `Alt`, a letter or a digit. `state` is `{ text, from, to }`; a change is `{ from, to, insert, select: [from, to] }`, or null for nothing. `extensions: () => …` gives CodeMirror
  extensions, or a promise of them, so `async () => (await import('./mine.js')).mine` is loaded with the editor and not before. It is asked once, as the
  editor loads, so set it before that; one that throws leaves the textarea, as a failed load does.
  Focus mode, the line one is in and the rest pale, is such an extension and your CSS:

  ```js
  const extensions = async () => {
    const { EditorView, Decoration } = await import('@codemirror/view');
    const now = Decoration.line({ class: 'now' });
    return EditorView.decorations.compute(['selection', 'doc'], (state) => Decoration.set(now.range(state.doc.lineAt(state.selection.main.head).from)));
  };
  editor.plugins = [{ name: 'focus-mode', extensions }];
  ```

  ```css
  .pale .cm-focused .cm-line:not(.now) { opacity: 0.5; } /* .pale on the editor, by a button of yours: pale text is hard to read for some */
  ```

  A sticky toolbar 48 pixels high stays clear of the caret with `EditorView.scrollMargins.of(() => ({ top: 48 }))`.
- **A card for a link** is a plugin in an entry of its own: `import { linkCard } from '@vera-components/markdown-editor/link-card'`, then `editor.plugins = [linkCard()]`. The card is yours, in the element after the textarea:

  ```html
  <div data-vera-part="link-card" role="group" aria-label="Link" hidden>
    <a data-vera-part="link-address" target="_blank" rel="noopener noreferrer"></a>
    <input data-vera-part="link-input" aria-label="Address">
    <button type="button" data-format="link">Unlink</button>
  </div>
  ```

  While the caret is in a link and the editor or the card has the focus, it is in the top layer under the link, or over it where there is no room below. The anchor opens the link, and is shown without
  its scheme or `www.`. Enter in the field changes the address, an empty one takes the link off, and Escape goes back to the text. Leave out any part you do not want, and give the field no `name`, or your form sends it. An address that
  would run something (`javascript:`) is shown and does not open. `linkCard({ opens: (address) => /^(?:https?|mailto):/i.test(address) })` says which of the others do, here the web and mail, and no call or address of
  your own site; one it refuses is shown too. It gets the address as the text has it, so name what may open and not what may not: a test for `tel:` is passed by one with a space before it. It is about the card alone: the
  `link` command still writes any of them. Not for a link whose address is elsewhere in the text (`[words][1]`).
- **An outline** is a plugin in an entry of its own: `import { outline } from '@vera-components/markdown-editor/outline'`, then `editor.plugins = [outline(document.querySelector('#outline'))]`. In a `<nav id="outline" aria-label="Outline">`
  of yours, anywhere in the page, it writes an ordered list of the headings, nested by level: each a `<button type="button" data-vera-part="outline-item" data-level="2">`, the one the caret is under
  with `aria-current="location"`. A press goes to the heading. An empty one says "Empty heading" and carries `data-empty`; `outline(nav, { empty })` gives the words. The look is yours, and the nav is given back when the editor goes.
  - Its commands `section-up` and `section-down`, for buttons of yours, take the heading the caret is under, with all that is under it, past its neighbor of the same level. Among those under the same heading
    only, and one in a quote or a list has no section.
- **The rows and columns of a table** are commands by a plugin in an entry of its own: `import { tableTools } from '@vera-components/markdown-editor/tables'`, then `editor.plugins = [tableTools()]`, and buttons of yours in the
  element, `<button type="button" data-format="row-after">`. They work on the table the caret is in, in a quote and a list too, and on every row or column a selection goes over.
  - `row-before`, `row-after`, `column-before` and `column-after` add one, with the caret in it. `row-delete`, `column-delete`, `row-up`, `row-down`, `column-left` and `column-right` do as they say. The header stays the first row:
    it does not move, nothing goes over it, and `row-delete` leaves it. The last column stays too. `table-delete` takes the whole table.
  - `align-left`, `align-center` and `align-right` align the column; the same again takes the alignment away. `table-tidy` lines all the columns up, with a bar at both sides. Chinese, Japanese, Korean and emoji count as two
    letters wide.
  - No other command lines anything up: a cell keeps its spaces, and a table with no bars at its sides stays so. A line gets one there only where it needs it: beside an empty cell, for a single column, or where its first cell begins
    as a list or a heading does. A row with too few cells is filled up as far as a move needs. A cell past the header's last is of no column.
  - `aria-pressed` on an alignment's button follows the caret, and so does `aria-disabled` on any of these: write it on the button, and it is `true` where the command has nothing to do.
- **A paste with formatting,** from a web page, Word or Google Docs, becomes Markdown with a plugin in an entry of its own: `import { richPaste } from '@vera-components/markdown-editor/paste'`,
  then `editor.plugins = [richPaste()]`. Headings, lists, tasks, quotes, code, tables, links, images by address, bold, italic and strikethrough are kept, and a table's caption stands above it; colors, fonts, images that come as data and
  buttons (but one that is all a heading has) are not. An emoji that a page draws as an image comes in as the emoji. It is read in a document that runs and loads nothing. Words with no formatting come in as they are, as does anything pasted into a code block, out of a code editor, or with Ctrl+Shift+V. Where words of
  several looks touch with no space between, Markdown may have no signs for all of them: some looks are left out then, never a word. `markdownOf(html)`, from the same entry, is that reading alone: the
  Markdown of some HTML, or null where it has no formatting.
- **A menu at the caret,** opened by a sign you name (`/` for blocks, `:` for emoji, `@` for people, `[[` for pages), is a plugin in an entry of its own. You give the items; it has the list, the keys,
  the place and the writing. (`./suggestions`, below, is another thing: changes to the text that somebody suggests.)

  ```js
  import { suggest } from '@vera-components/markdown-editor/suggest';

  editor.plugins = [suggest({
    triggers: [
      { open: '/', label: 'Blocks', items: [{ label: 'Heading', command: 'heading', value: '2', group: 'Text' }, { label: 'Table', command: 'table' }] },
      { open: '@', label: 'People', items: async (query, { signal }) => (await fetch(`/people?q=${encodeURIComponent(query)}`, { signal })).json() },
    ],
  })];
  ```

  It brings CodeMirror with it, so a page that loads the editor late loads this late too: `extensions: async () => (await import('@vera-components/markdown-editor/suggest')).suggest({ triggers }).extensions()`.
  - **A trigger** is `open`, the sign, and `items`. A list is searched as one types, by the start of the words of `label` and `words`, and by any part of them where no word starts so. A function is asked at
    each letter with what was typed, and what it answers, or promises, is shown as it is: a late answer is dropped, and its `signal` is aborted. One that fails finds nothing, and its error goes to the console.
    `begins` says what the sign must begin: `'word'` (the default), `'line'` or `'anywhere'`. It opens nothing in code, an address, an HTML tag or front matter, finished or not, without `inCode: true`. `spaces: true` lets a name have
    spaces, `min` is how many letters come first, and `label` names the list for a screen reader.
  - **An item** writes `insert` (its `label` without one), and `select: [from, to]`, counted in it, is what is selected then; or it runs `command`, one of `editor.commands()`, with `value`. `note` is a second line,
    `icon` a sign or an emoji, `group` the heading over it (keep a group together), `words` what else finds it. All of it is text: markup in it is shown as it is written. A space or a closing bracket that `insert` ends with
    and the text has already is not doubled.
  - **Keys:** the arrows go through the list and around its ends, Enter and Tab choose, and do nothing while an answer is waited for, Escape closes it, and it stays closed for that sign. Everything else is the text's, and so is every key where nothing is found, and
    an input method's. Focus stays in the text, at a press too. Only typing opens it: an arrow into an old `@ann` does not.
  - **A choice** is one undo step and one `input`. Before it `beforesuggest`, bubbling and cancelable, says `{ open, query, item, change }`, and a command fires its `beforeformat` as well.
  - **The words** are the element's attributes: `suggest-label`, `suggest-count-label`, `suggest-more-label`, `suggest-empty-label`, `suggest-loading-label`. A hundred rows are drawn at most.
  - **The look** follows the shared tokens (`--vera-surface`, `--vera-fg`, `--vera-fg-muted`, `--vera-border`, `--vera-hover`, `--vera-accent`, `--vera-radius`, `--vera-shadow`). In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. By part:
    `[data-vera-part="suggest-list"]`, and in it `option`, `option-icon`, `option-value`, `option-label` (the note), `group`, `group-label` and `more` (the line of what is found, or not).
  - Not tried by hand: a screen reader, an input method, and a phone, where its keyboard may cover the list.
- **Stretches of your own language** in the text, such as `{{ title }}`, are left as they are by a plugin in an entry of its own: `import { raw } from '@vera-components/markdown-editor/raw'`, then
  `editor.plugins = [raw({ opens: '{{', end: (text, from) => … })]`. `end` is asked where `{{` stands, at `from` in the text of a paragraph or a cell, and answers the place behind the stretch's last character, or `null` where it is
  none. So a `}}` in quotes, or a stretch in a stretch, is yours to read. In one nothing is Markdown, no `\` is written, the caret goes over it in one step and Backspace takes it whole. A `\` right before `{{` belongs to it. `opens` can't begin with `&`, which is Markdown's own.
  - **In a table's cell a `|` is written `\|`,** as everywhere in a cell. `end` gets the text without that `\`, and nobody sees it; your own reader has to take `\|` for `|` too. A bare `|` that a file has there ends the cell.
  - **In a link's address** it stands in angle brackets where it has a space, `[words](<{{ a b }}>)`, and can have no `<` or `>` in it.
  - One is never longer than its line. An answer that is no such place is `null`, and a reader that throws is told of once in the console (`markdown-editor-raw-end`). After 200 openings of one paragraph that were none, no more are asked about.
- **Typographic signs** as one types, `“` for `"` and `—` for `---`, are a plugin in an entry of its own: `import { typography } from '@vera-components/markdown-editor/typography'`, then `editor.plugins = [typography()]`.
  It brings CodeMirror with it: `extensions: async () => (await import('@vera-components/markdown-editor/typography')).typography().extensions()` loads it with the editor.
  - **What is typed becomes** `--` an en dash, `---` an em dash, `...` an ellipsis, `"` a quote and `'` a quote in a quote or an apostrophe. A quote opens at the start, and after a space, an opening bracket, a dash or
    another opening quote, whatever Markdown signs stand between; anywhere else it closes. `'90s`, `rock 'n' roll` and the Dutch `'s avonds` get their apostrophe as the next letter is typed.
  - **After a digit** a quote is feet or inches and stays straight (`6' 2"`), but where one in the line waits to be closed: `"in 1984"`. `1990's` has an apostrophe.
  - **The quotes** are those of the `lang` around the editor, or on the textarea. With no `lang`, or one that is not here, they are the English ones:

    | Language | Quotes, and in a quote |
    | --- | --- |
    | English, Spanish, Dutch, Portuguese and any other | “ ” ‘ ’ |
    | German, Czech, Slovak, Slovenian, Croatian, Bulgarian, Macedonian, Estonian, Lithuanian, Luxembourgish, Icelandic | „ “ ‚ ‘ |
    | Swiss German, French and Italian, Liechtenstein, Romansh, Persian, Armenian | « » ‹ › |
    | French, with a narrow no-break space inside | « » “ ” |
    | Spanish in Spain (`es-ES`), Catalan, Basque, Italian, European Portuguese, Greek, Arabic | « » “ ” |
    | Norwegian | « » ‘ ’ |
    | Swedish, Finnish, Danish | ” ” ’ ’ |
    | Polish, Romanian | „ ” « » |
    | Serbian | „ ” ’ ’ |
    | Bosnian | „ ” ‘ ’ |
    | Georgian | „ “ « » |
    | Hungarian | „ ” » « |
    | Russian, Ukrainian, Belarusian | « » „ “ |
    | Hebrew, Yiddish | as typed |
    | Chinese, Japanese | as typed, dashes and dots too |

  - **Nothing changes** in code, an address, an HTML tag, a comment or front matter, also while it is still being written, nor in Markdown's own signs: `---` alone in its line, `|---|`, a link's title, a sign after a
    backslash. `-->`, a longer row of dashes and ` --option` stay too. A quote right after a bare address is taken for a part of it, as Markdown does.
  - **Backspace** right after gives back what was typed, and it stays so. Undo does the same. Only typing is changed: no paste, no text of a script's, nothing with several carets or while an input method composes.
  - **Your own:** `typography({ quotes: ['«', '»', '‹', '›'], dashes: ['—', '—'], ellipsis: '…', apostrophe: '’', replace: { '->': '→', '(c)': '©' } })`. Each of the first four is off with `false`. A space in a quote is written with it.
    With `quotes: false` a `'` inside a word is still an apostrophe.
  - **Not known to it:** `'tis` at the start gets an opening quote, and a sign that later text makes a part of an address stays changed. A backtick with no other half may begin code, so nothing changes after it to the
    end of its paragraph (and the menu of `./suggest` stays closed there).
  - Not tried by hand: a phone, whose keyboard may write these signs itself, and an input method.
- **Where a person was,** for a reload or the next time: `import { placeOf, restorePlace } from '@vera-components/markdown-editor/place'`. `placeOf(editor)` is plain data with the caret and what undo knows; keep it
  where you like, as your page is left (`visibilitychange`), and call `restorePlace(editor, place)` once the text is in the textarea and before the live editor loads. The text itself is not in it, but every text that undo can bring back is:
  `placeOf(editor, { undo: false })` leaves those out. In another text than the one it was taken in, only the caret is put. The answer is false for a place that cannot be read, or once the live editor is there.
  For another document use another editor, with these two for each: in one editor given a second document by its textarea's value, undo brings the first one back.
  It brings `@codemirror/commands`, `state` and `view` with it, so import it where you load the editor.
- **Marks on the words,** for comments, spelling or what a checker found, are a plugin in an entry of its own:
  `editor.plugins = [{ name: 'marks', extensions: async () => (await import('@vera-components/markdown-editor/marks')).marks() }]`. From the same entry:
  - `setMarks(editor, 'comments', [{ id, from, to, kind, note, actions: [{ name, label }] }], { from })` puts a source's marks in place of the ones it gave before, and leaves the
    other sources'. `from` is the text the places are counted in, where that is older than the textarea's: each is moved past what was written since, and one whose words changed is left out.
    False before the live editor is there, and nothing is kept: `await editor.ready()` first.
  - A mark stays on its words while the text changes; what is typed at its edge is outside it. It is never in the textarea's value.
  - `marksOf(editor, source)` says where they are now, `goToMark(editor, source, id)` selects one and opens its note, and `replaceMark(editor, source, id, text)` writes over its words and takes the mark away, as one undo step.
  - **Events,** bubbling: `markaction` (`{ source, mark, action }`), a button in the note was pressed; `markschange` (`{ gone, back }`, each a list of `{ source, id }`),
    their words were taken out, or undo brought them back; `markcurrent` (`{ marks }`), those the caret is in now.
  - **The note** is text, with a button for each action. It opens under the pointer, at a press, and by F8, which goes to the next mark (Shift+F8 to the one before) and tells it to a screen
    reader. Ctrl or Cmd with the period goes to its buttons, Escape closes it.
  - **The look** is by kind: `[data-vera-part="mark"][data-kind="comment"]` is yours to style. `spelling` has a wavy line, any other a straight one.
  - A line moved with Alt and an arrow takes the marks off the line it changes places with; undo brings them back. Not tried with a screen reader yet.
- **Suggested changes,** from a colleague or an assistant, are a plugin in an entry of its own:
  `editor.plugins = [{ name: 'suggestions', extensions: async () => (await import('@vera-components/markdown-editor/suggestions')).suggestions() }]`. What would go is struck through and what
  would come is drawn after it, underlined; the textarea's value has it only once it is accepted. One in a drawn table is seen once the caret is in the table, and F7 goes there. From the same entry, each false (`suggestionsOf` empty) before the live editor is there, so `await editor.ready()` first:
  - `propose(editor, text, { from, by, note })` cuts a whole new text into suggestions, in place of those there. `from` is the text it was made from (left out, the text as it is now): a line
    the person changed since is theirs, and what `text` has for it is left out. An edit inside a word takes the whole word; words put in capitals, or in signs such as `**`, are one suggestion.
  - `setSuggestions(editor, [{ id, from, to, insert, note, by }], { from })` gives your own, in place of those there. `from` is the text the places are counted in, where that is older than
    the textarea's. Left out are one whose words changed since, and one over the words, or at the very place, of another before it in the list.
  - `acceptSuggestion(editor, id)` writes one, or without an `id` all of them, as one undo step your form hears as one `input`; `refuseSuggestion(editor, id)` takes one or all away and leaves the
    text. `suggestionsOf(editor)` says which are left and where they are now, and `goToSuggestion(editor, id)` goes to one. In a read-only text, or where it would go past `maxlength`, none is
    accepted and they stay.
  - A suggestion follows its words. What is typed at its edge is outside it; a change in its words takes it away, and undo brings it back, as it does one that was accepted. One that was refused stays away.
  - **Events,** bubbling: `beforesuggestion`, cancelable, with `{ suggestions, accept }`, before any is accepted or refused, by a button or from a script; `suggestionschange`
    (`{ left, accepted, refused, gone, back }`, how many are left, and ids), after the textarea is written. A list you give yourself fires neither.
  - **The note** says who suggests it (`by`) and why (`note`), as text, over an Accept and a Refuse button; a read-only text has no buttons. It opens under the pointer, at a press, and by F7,
    which goes to the next suggestion (Shift+F7 to the one before) and tells a screen reader what it takes out and puts in. Ctrl or Cmd with the period goes to its buttons, Escape closes it.
  - `suggestions({ words: { accept, refuse, removed, added, lineBreak } })` gives the words in the page's language. `[data-vera-part="suggestion-removed"]` and `"suggestion-added"` are yours to style.
  - Not tried by hand: what a screen reader reads of the struck and the added words as it goes through the text.
- **Find and replace** is a plugin too, in an entry of its own: install `@codemirror/search`, then
  `editor.plugins = [{ name: 'search', extensions: async () => (await import('@vera-components/markdown-editor/search')).search() }]`. Ctrl or Cmd with F
  opens its panel, F3 goes to the next match, Escape closes it. The browser's own find sees only the lines on screen. For a button of your own
  (a phone has no Ctrl), `openSearch(editor)` from the same entry; false where the live editor or the plugin is not there. `search({ top: false, words: { Find: 'Suchen' } })` puts the panel under
  the text and gives its words, by the names CodeMirror has for them. What is typed in the panel is no `input` or `change` of your form.
- **Not in this version:** a preview (your own renderer and sanitizer, in a tab of `<vera-tabs>`), a new row by Tab. Not tried by hand yet: the live editor with a screen reader, on a phone, or with an input method; Enter on a phone's keyboard, a dropped file, a screen reader on `aria-pressed`.

## The tag, `<vera-markdown-editor>`

```js
import '@vera-components/markdown-editor';

document.body.innerHTML = `
  <form>
    <label for="body">Text</label>
    <vera-markdown-editor>
      <div role="toolbar" aria-label="Formatting">
        <button type="button" data-format="bold" aria-pressed="false">Bold</button>
        <button type="button" data-format="heading" value="2" aria-pressed="false">Heading</button>
        <button type="button" data-format="link">Link</button>
      </div>
      <textarea id="body" name="body" rows="8"></textarea>
    </vera-markdown-editor>
  </form>`;
```

## As one file you can edit

`@vera-components/markdown-editor/kit` is `<vera-markdown-editor>` as one readable file, `kit/vera-markdown-editor.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/markdown-editor/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/markdown-editor/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-markdown-editor>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/markdown-editor/behavior`, `@vera-components/markdown-editor/kit`, `@vera-components/markdown-editor/live` and `@vera-components/markdown-editor/unseen`. `@vera-components/markdown-editor/live` and `@vera-components/markdown-editor/unseen` import `@codemirror/commands`, `@codemirror/lang-markdown`, `@codemirror/language`, `@codemirror/state` and `@codemirror/view` too, and those import packages of their own.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/markdown-editor` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
