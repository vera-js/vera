# @vera-components/code-editor

`<vera-code-editor>`: a code editor over the `<textarea>` you write.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/code-editor';

wire([renderer]);
document.body.innerHTML = `
  <form>
    <label for="styles">Styles</label>
    <vera-code-editor>
      <textarea id="styles" name="styles" rows="10"></textarea>
    </vera-code-editor>
  </form>`;
```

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
- **The look** reads the shared `--vera-*` tokens, in light and in dark.
- **Not tried by hand yet:** a screen reader, a phone, an input method.
