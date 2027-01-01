# @vera-components/command-palette

`<vera-command-palette>`: finding and running a command over your own links and buttons, in your own `<dialog>` or popover.

<!-- recipe -->
```js
import '@vera-components/command-palette';

document.body.innerHTML = `
  <button type="button" commandfor="commands" command="show-modal">Commands</button>
  <vera-command-palette shortcut="mod+k">
    <dialog id="commands" aria-label="Commands">
      <input type="search" placeholder="Type a command">
      <ul>
        <li><strong>Pages</strong><ul>
          <li><a href="/settings" data-keywords="preferences options">Settings</a></li></ul></li>
        <li><button type="button" value="new-file">New file <kbd>Ctrl+N</kbd></button></li>
      </ul>
      <p data-vera-part="empty" hidden>No results.</p>
    </dialog>
  </vera-command-palette>`;
document.addEventListener('beforecommand', (event) => console.log(event.detail.value));
```

**A command is a link or a button of yours**, and running it is a click on it. So a link goes where it goes, with a router or without one,
and a button runs the listeners it has. The list is your first `<ul>` or `<ol>` in the element. A list you gave another role, and
anything `hidden`, holds no commands.

**The dialog** is the element's own child, or the one the element is in: your own, or a `<vera-dialog>`'s. It opens by the `shortcut`, by
`show()`, or by anything else that calls `showModal()`. The text is cleared at each opening, and the input gets focus (`close()` and `showModal()`
of yours in one task are not seen as an opening; `show()` is). The backdrop,
the rest of the page being inert, and giving focus back are the platform's. For a press outside that closes it, write
`closedby="any"` where the engine has it.

**In a popover**, as a menu at a button: put the element in it. It serves the nearest `<dialog>` or `[popover]` around it.

```html
<button type="button" popovertarget="insert">Insert</button>
<div id="insert" popover data-vera-popover role="dialog" aria-label="Insert" style="inline-size: 20rem">
  <vera-command-palette>
    <input type="search" placeholder="Find a block">
    <ul>
      <li><button type="button" value="image">Image</button></li>
      <li><button type="button" value="table">Table</button></li>
    </ul>
  </vera-command-palette>
</div>
```

All below holds there too: read "the dialog" as the popover. What differs:

- **Its place and look** are `@vera-components/popover`'s, by `data-vera-popover`, or your own. Give it a width, or it changes with what is found.
- **It opens** by its button, by `showPopover()`, by `show()` or by the `shortcut`. The last two click the first button in its tree that opens it
  (`popovertarget`, or `commandfor`), since a popover is placed at the button that opened it; with no such button, or a disabled one, it opens without.
- **Closing** is what `popover` says: a press outside closes an `auto` one, not a `manual` one. Escape in the text field closes both, and there is no
  `cancel` to refuse it by. The page behind is not inert.
- **Give it a `role` and a name**, as above. Development says so where a `<div>` has none.
- **The shortcut** opens it in an open modal dialog that it is in, and under no other. It looks for that dialog in the popover's own tree: with
  the popover in a shadow root and the dialog outside it, the shortcut does nothing.

**With no script**, the button in the recipe opens the dialog where the engine has `command` and `commandfor`, and what is in it is a
plain list. Elsewhere use a link to a page that lists the commands.

| Key | Does |
| --- | --- |
| Down, Up | moves, and wraps from the last to the first |
| Enter | runs the active command; held down, it runs one |
| Ctrl+Enter, Command+Enter | on a link, opens it in a new page |
| Escape | closes the dialog, with a text typed too |
| Left, Right, Home, End | the caret's |

**Focus stays in the input and the first match is active at once**, so Enter runs it. Keys are left alone during a composition (an IME).

**What is found**: commands whose name or `data-keywords` hold each word of the text, anywhere and in any order, case and marks
aside, in the language of the nearest `lang`. The text in a `<kbd>` is not searched. The order stays yours. The active command is the first one with a word that
begins with the text, else the first one: with "set", "Settings" is active under a "Reset" above it. "stg" finds nothing.

**`filter="fuzzy"`** finds commands that hold the letters of each word in order, with gaps: "stg" finds "Settings", and "gp"
"Git: push". They are shown best first, and the first is active: the name the text is in full, then a name that starts with it, a word
that does, a name that holds it, then letters in order, more for letters at a word's start or side by side. A word found in the
`data-keywords` counts a little less than in the name. Ties keep your order. A group goes where its best command goes. Your nodes stay
where they are: each row gets an `order` in its `style`, which the list and its groups read as a column (a flex box, with or without
a text, so the layout does not change when typing starts; your own flex or grid rule wins and reads `order` too). With no text, your
order comes back. The order is only what is seen and what the arrows follow: a screen reader's own reading of the page goes in your
order. Meant for hundreds of commands; a page with many thousands filters on its server, with `filter="none"`.

**`recent="5"`** puts the five commands run last first while there is no text, the latest first, by `value`, else name. They are
kept in `localStorage` under `recent-key` (default `vera-command-palette`), so across the pages of the site, and read at each opening.
Where the page may not keep anything (a sandboxed frame), they are kept for this page only. Two palettes on one site need two keys.
With groups, a recent command brings its whole group up, the groups in the order of their latest: there is no "Recent" section,
since your nodes do not move. For one, render it yourself from `beforecommand`'s `value`.

**Running a command**, in order:

1. `beforecommand` on the element, with `{ value, item }`. It bubbles. `value` is the command's `value` attribute, else its name. Canceled, nothing
   runs and the dialog stays open.
2. The dialog closes, and focus goes back.
3. The click. A command that focuses a field or opens a dialog therefore keeps that focus.

With `data-stay` on the command the dialog stays open. An `aria-disabled="true"` command is reached and does nothing; a
`disabled` button is passed over. Ctrl+Enter on an `http:` or `https:` link, or one into this page, calls
`window.open` in place of the click, with `noopener`, so the link's own listeners are not run: a click made by a script opens no new
page in every engine. A press with Ctrl, Command or the middle button is the browser's own.

**Groups** are lists inside a row, with the group's name in an element just before them. A group with no match is hidden. Name them for
what the commands do ("Pages", "Actions"): links and buttons become `role="option"`, so a screen reader no longer says "link", and the
group's name is what tells. The element hides rows with `hidden`, and a rule of yours that gives a row a
`display` wins over that: add `[hidden] { display: none !important }`. Rows are `<li>`s: with `filter="fuzzy"`, a wrapper of yours
that is no `<li>` (a `<div>` around some buttons) stays where it is, so its commands are shown together, not each in its rank.

**`shortcut`** is heard on the document. `mod` is Command on Apple systems and Control elsewhere. It needs `mod`, `ctrl`,
`meta` or `alt` (also written `control`, `cmd`, `command`, `win` or `option`, as kbd and menu read them): a letter alone is typed into fields and spoken by accident. `mod+space` is the space bar. Pressed again it closes the dialog. It is left alone where the page canceled the key,
during a composition, and while another modal dialog is open. It takes the key from the browser: Ctrl+K goes to the address or search
bar in some, and your visitors lose that. With no `shortcut` there is none.

**From a server**: `filter="none"`, and write the list again at `input`. Set `aria-busy="true"` on it while you wait, and take it
off in the same task as you write the answer: **Enter on a busy list waits**, then runs the new first command. More typing, another key or closing
forgets it, and one the user moved to by the arrows runs at once. A Ctrl+Enter that waited opens its page later than the key, and
after a slow answer a browser may block it as a popup (not measured). The first
command is then the active one, and one the user moved to stays active while one with the same value is there. Where an
opening clears a text, the input fires `input`, so your results can follow.

**Nested pages** ("Change theme…") are not built in. Give the command `data-stay` and write the list and the input's text in its click.

**Words**: `count-label` ("Results: {total}"), `empty-label` ("No results") and `loading-label` ("Loading") are said when they change,
a second after typing rests. `{total}` is in the page's numerals, and `count-label-one`, `count-label-few` and the rest give a language's
plural forms. Nothing found is said only of a text: not at the opening, nor once the text is taken out. `data-vera-part="empty"` is yours, and
shown while nothing is found.

**What is written on your markup**, from the first opening: roles, ids, `tabindex="-1"` on the commands and the list, the input's ARIA and
`autocomplete`, `hidden`. It is given back when the element goes, where it is still as the element wrote it. An element taken out while
its own dialog is open closes it.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the element or on a part drops it, and the list still scrolls inside
itself. A dialog around the element keeps its own look. `--vera-command-palette-backdrop` is the backdrop's color.

**With no look of ours.** `import '@vera-components/command-palette/structure'` in place of `@vera-components/command-palette` registers the same element with the filter, the keys, the shortcut, the words and running a command, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/command-palette/command-palette.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the active command: `[role="option"][aria-selected="true"]`, since the focus stays in the input and nothing else shows it. One that cannot be run, `:disabled` or `[aria-disabled="true"]`. The dialog's width, or it changes with what is found, and its `::backdrop`. `list-style: none` on the list and its groups. Rows at least 24 CSS px high. Under forced colors a background is not drawn, so show the active one by an edge or by system colors.

**`./element`** registers nothing: `defineAs('my-palette')` registers it under your tag.

**Not here:** a preview. **Not tested:** any screen reader, an IME, a phone, Safari itself. The rows
for the three engines run on Playwright's Chromium, Firefox and WebKit, on Windows.

## As one file you can edit

`@vera-components/command-palette/kit` is `<vera-command-palette>` as one readable file, `kit/vera-command-palette.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/command-palette/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/command-palette/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-command-palette>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/command-palette/behavior` and `@vera-components/command-palette/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/command-palette` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
