# @vera-components/code-editor

A code editor over the `<textarea>` you write, by a mark on the box around it. The tag, `<vera-code-editor>`, does the same in the box's place.

<!-- recipe -->
```js
import { setPlugins } from '@vera-components/code-editor/plain';

document.body.innerHTML = `
  <form>
    <label for="styles">Styles</label>
    <div data-vera-code-editor>
      <textarea id="styles" name="styles" rows="10"></textarea>
    </div>
  </form>`;

const box = document.querySelector('[data-vera-code-editor]');
setPlugins(box, [{ name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() }]);
```

## On your own box

There is no sheet to link: the look comes with the live editor. The import needs no core, and serves a box a frame after it is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), a box is served only as the focus or a press comes to it: call `adopt(document)`, from the same import, after you add one, or `ready(box)`. A box that is taken out of the page gives its textarea back.

| `<vera-code-editor>` | On your own box |
| --- | --- |
| `<vera-code-editor>` around the `<textarea>` | `data-vera-code-editor` on your own element around it |
| `tab-indents`, `no-line-numbers`, `folding`, `wrap`, `load` | `data-vera-tab-indents`, `data-vera-no-line-numbers`, `data-vera-folding`, `data-vera-wrap`, `data-vera-load` |
| `editor.plugins = list`, `editor.setPlugins(list)` | `setPlugins(box, list)`, from the same import, before the live editor is there or later |
| `editor.ready()`, `setProblems(list)`, `select(from, to)`, `reveal(at)`, `receive(text, options)` | the same, as functions with the box first: `ready(box)` |
| `editor.selection` | `selectionOf(box)` |
| the other entries (`marks`, `suggestions`, `search`, `place`) | the same, with the box for the editor |
| works in any shadow root | call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

- **The textarea stays the form's.** The form, the label, validation, reset and restore are its own, and with no script it is a textarea. It is
  written before the page hears of a change, so read it, and listen to its `input` and `change`, as before. A value your script writes on it is
  taken in at the next letter, when focus comes or goes, or when the form is submitted: what was typed and what the script wrote are both kept, and
  each is an undo step of its own. Where a script changed two places of one line at once, a
  letter typed between the two lands after both; where it changed only capitals, in no more than 1,000 characters, the letter stays in its place.
  Line breaks come back as `\n`, whatever the text had: a textarea holds them so. Undo
  goes on where the element moves to another window, or is taken out and put back, with the same text. A text that arrives in an empty editor nobody has written in, such as one
  your page fetched, is no undo step.
- **The live editor** takes its place to the eye. It is CodeMirror 6, in an entry of its own, `@vera-components/code-editor/live`, which the element
  imports when the textarea comes into view, is pointed at or is focused, or at once with `load="eager"`. Until then nothing of the element's is in
  the page's first paint: it watches the textarea from two frames on. `await editor.ready()` starts it at once and loads it, and is
  false where the textarea stays. Where it cannot load, development warns (`code-editor-no-live`).
- **Install it** with `@codemirror/state`, `view`, `commands`, `language`, `lint` and `@lezer/highlight`. With no bundler, map those and the
  `live` entry in the page's import map.
- **The language is a plugin,** so a page pays for the one it names, and it loads with the editor. Set it before that:
  `editor.plugins = [{ name: 'css', extensions: async () => (await import('@codemirror/lang-css')).css() }]`. Any CodeMirror extension goes the
  same way (completion, your own highlighter, which replaces ours). One that must come before ours says so by CodeMirror's `Prec`. One whose
  `extensions` fail leaves the textarea, as a failed load does: an editor is never there by half. To change them later (a language picked on
  the page), `editor.setPlugins(list)`: the open editor takes the new ones, and where they fail those before stay (`code-editor-no-plugin`).
- **Where a person was,** for a reload or the next time: `import { placeOf, restorePlace } from '@vera-components/code-editor/place'`. `placeOf(editor)` is plain data with the caret and what undo knows; keep it
  where you like, as your page is left (`visibilitychange`), and call `restorePlace(editor, place)` once the text is in the textarea and before the live editor loads. The text itself is not in it, but every text that undo can bring back is:
  `placeOf(editor, { undo: false })` leaves those out. In another text than the one it was taken in, only the caret is put. The answer is false for a place that cannot be read, or once the live editor is there.
  It brings `@codemirror/commands`, `state` and `view` with it, so import it where you load the editor.
- **Marks on the words,** for comments, spelling or what a checker found, are a plugin in an entry of its own:
  `editor.plugins = [{ name: 'marks', extensions: async () => (await import('@vera-components/code-editor/marks')).marks() }]`. From the same entry:
  - `setMarks(editor, 'comments', [{ id, from, to, kind, note, actions: [{ name, label }] }], { from })` puts a source's marks in place of the ones it gave before, and leaves the
    other sources'. `from` is the text the places are counted in, where that is older than the textarea's: each is moved past what was written since, and one whose words changed is left out.
    False before the live editor is there, and nothing is kept: `await editor.ready()` first.
  - A mark stays on its words while the text changes; what is typed at its edge is outside it. It is never in the textarea's value.
  - `marksOf(editor, source)` says where they are now, `goToMark(editor, source, id)` selects one and opens its note, and `replaceMark(editor, source, id, text)` writes over its words and takes the mark away, as one undo step.
  - **Events,** bubbling: `markaction` (`{ source, mark, action }`), a button in the note was pressed; `markschange` (`{ gone, back }`, each a list of `{ source, id }`),
    their words were taken out, or undo brought them back; `markcurrent` (`{ marks }`), those the caret is in now.
  - **The note** is text, with a button for each action. It opens under the pointer, at a press, and by F8, which goes to the next mark (Shift+F8 to the one before) and tells it to a screen
    reader. Ctrl or Cmd with the period goes to its buttons, Escape closes it. Where there are problems (`setProblems`), F8 is theirs.
  - **The look** is by kind: `[data-vera-part="mark"][data-kind="comment"]` is yours to style. `spelling` has a wavy line, any other a straight one.
  - A line moved with Alt and an arrow takes the marks off the line it changes places with; undo brings them back. Not tried with a screen reader yet.
- **Suggested changes,** from a colleague or an assistant, are a plugin in an entry of its own:
  `editor.plugins = [{ name: 'suggestions', extensions: async () => (await import('@vera-components/code-editor/suggestions')).suggestions() }]`. What would go is struck through and what
  would come is drawn after it, underlined; the textarea's value has it only once it is accepted. From the same entry, each false (`suggestionsOf` empty) before the live editor is there, so `await editor.ready()` first:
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
  `editor.plugins = [{ name: 'search', extensions: async () => (await import('@vera-components/code-editor/search')).search() }]`. Ctrl or Cmd with F
  opens its panel, F3 goes to the next match, Escape closes it. The browser's own find sees only the lines on screen. For a button of your own
  (a phone has no Ctrl), `openSearch(editor)` from the same entry; false where the live editor or the plugin is not there. `search({ top: false, words: { Find: 'Suchen' } })` puts the panel under
  the text and gives its words, by the names CodeMirror has for them. What is typed in the panel is no `input` or `change` of your form.
- **A whole text from outside,** such as another writer's, or one a server or an assistant made: `await editor.receive(text, { from })`, where `from` is the text it
  was made from (left out, the text as it is now). What was typed since stays. It answers `{ taken: true }`, or, where the person changed the same line since,
  `{ taken: false, now, clashes }`: nothing is written, and `clashes` are those lines' places in `now`, the text as it is (an empty place where the person took the lines out). It waits for an input method to finish, fires
  no `input`, and is one undo step; with `undo: false` the person's undo leaves it. Where the live editor cannot load, a text made from another one is not taken.
- **Tab leaves the editor.** With `tab-indents` Tab and Shift+Tab indent, and Escape lets the next Tab leave: say so beside the editor, and name
  that text in the textarea's `aria-describedby`.
- **Line numbers** are on; `no-line-numbers` leaves them out. `folding` folds parts of the code, `wrap` breaks long lines. Each can change while it is open.
- **Problems:** `editor.setProblems([{ from, to, severity: 'error', message }])` marks them in the text, in place of those before; an empty list clears
  them. Places are counted in the textarea's value; a `from` that is no number is the start, a `to` that is none is `from`. With line numbers
  on, each is marked beside its line too, and while an error is marked the editor says it is invalid (`aria-invalid`). F8 goes to the next one.
  The element checks nothing itself.
- **Places in the text:** `editor.selection` is `{ from, to }`, or `null` before the live editor is there. `editor.select(from, to)` selects and scrolls there
  (one number puts the cursor), and `editor.reveal(at)` scrolls a place to the middle and leaves the selection. Neither takes the focus: call `editor.querySelector('textarea').focus()`
  for that. Both answer false before the live editor is there, so `await editor.ready()` first. Places are counted as a problem's are.
- **Not corrected:** the text runs left to right, and nothing is capitalized, corrected or spell checked unless the textarea's own attributes ask for it.
- **The look** reads the shared `--vera-*` tokens, in light and in dark: change the inner parts through those. All of it (the frame, the notes, the marks,
  the panel) is a CodeMirror theme, in no cascade layer, as CodeMirror's own is; in one it would lose to that. So a rule of yours in no layer wins by
  specificity, and a class of a layer (a Tailwind utility) does not.
- **Not tried by hand yet:** a screen reader, a phone, an input method.

## The tag, `<vera-code-editor>`

```js
import '@vera-components/code-editor';

document.body.innerHTML = `
  <form>
    <label for="styles">Styles</label>
    <vera-code-editor>
      <textarea id="styles" name="styles" rows="10"></textarea>
    </vera-code-editor>
  </form>`;
```

## As one file you can edit

`@vera-components/code-editor/kit` is `<vera-code-editor>` as one readable file, `kit/vera-code-editor.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/code-editor/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/code-editor/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-code-editor>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/code-editor/behavior`, `@vera-components/code-editor/kit` and `@vera-components/code-editor/live`. `@vera-components/code-editor/live` imports `@codemirror/commands`, `@codemirror/language`, `@codemirror/lint`, `@codemirror/state`, `@codemirror/view` and `@lezer/highlight` too, and those import packages of their own.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/code-editor` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
