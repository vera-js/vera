# @vera-components/mention-input

Names and tags while typing, by a mark on the box around your own field: after `@` your own suggestions open at the caret, and the value stays plain text. The tag,
`<vera-mention-input>`, does the same in the box's place.

Tested in Chromium, Firefox and WebKit. **Not tested:** phones and their keyboards, composition with a real input method, and screen readers.

<!-- recipe -->
```js
import '@vera-components/mention-input/plain';

document.body.innerHTML = `
  <div data-vera-mention-input>
    <label>Comment <textarea name="body"></textarea></label>
    <datalist>
      <option value="ann">Ann Lee</option>
      <option value="bo">Bo Díaz</option>
    </datalist>
  </div>`;
```

## On your own box

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/mention-input/dist/vera-mention-input.css" />`, or import `@vera-components/mention-input/mention-input.css` with a
bundler. The import adds the rest, with no core, a frame after the box is added, or as the focus or a press comes to it. With no script the field is as you wrote it.

| `<vera-mention-input>` | On your own box |
| --- | --- |
| around the field and its `<datalist>` | `data-vera-mention-input` on a `<div>`, or any element of yours that is around both. Not on the `<label>`: the list opens inside, and its rows would be in the field's name |
| `trigger`, `filter` | `data-vera-trigger`, `data-vera-filter` |
| `data-trigger` on a `<datalist>` | `data-vera-trigger` on it |
| `count-label` and every other word | the same with `data-vera-` before it: `data-vera-count-label` |
| the events, from the element | the same, from the box |
| `data-vera-look="none"` | the same |
| works in any shadow root | link `mention-input.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**The field is yours**, a `<textarea>` or a text input, and what it submits is its text: `@ann`. Your server knows who that is, as it must
anyway for a name typed by hand. **Each mention is marked**: a name chosen here, or one your datalist has, after a trigger where one may begin (`@ann,` marks
`@ann`). A layer over the field holds its text laid out as the field lays it out, its styles copied, as wide as its room and scrolled
as it is, transparent but for a tint in the accent under each mention; it takes no pointer and is hidden from a screen reader, so
the field is read and edited as it is. A value a script writes is marked when the field next has focus, and a field that moves inside the element without either
resizing is fitted again at the next edit. `data-vera-look="none"`
drops the marks. An editable `<div>` would be another thing than a field. With no script, or in an engine with no popovers, it is the field alone.

**It opens** after the trigger at the start of the text, after a space, a line break or an opening bracket or quote, and closes at the next
space. An address (`a@b.c`) does not open it, and neither does an arrow or a press into an old mention. Suggestions are found by any part
of the value or the label, case and marks aside, the first 100 of them.

**Keys.** After the bare `@` no row is active, so Enter is a new line and Tab leaves the field (a row the arrows choose there is taken by Enter alone). From the first letter the first row is
active: Enter or Tab takes it, and the arrows go to another. Shift+Tab always leaves. Escape closes the list, and it stays closed for that word.

**Where Enter sends** (a chat), ask `event.defaultPrevented` first: the list takes its keys on their way down, so your own listener on the field
sees that this one was the list's.

**A choice** is written as the user's own edit, with a space after it: `input` fires, and one undo brings back what was typed. One that the
field's `maxlength` has no room for is not written.

**Several triggers:** `trigger="@ #"`, with a `<datalist data-trigger="#">` for one of them. A datalist without it is for those with none of their own.

**From a server:** listen to `mentionquery` (`{ trigger, query }`), put `aria-busy="true"` on the datalist while you wait, and write its options. With
`filter="none"` they are all shown as they come, and while it is busy no row is active, so Enter takes none of the last query's. A late answer is yours to drop: compare its query with the last one.

```js
let latest = '';
host.addEventListener('mentionquery', async ({ detail: { query } }) => {
  latest = query;
  people.setAttribute('aria-busy', 'true');
  const found = await (await fetch(`/people?q=${encodeURIComponent(query)}`)).json();
  if (query !== latest) return;
  people.replaceChildren(...found.map(({ handle, name }) => new Option(name, handle)));
  people.removeAttribute('aria-busy');
});
```

**`beforementionselect`** comes before a choice is written: cancel it, or put another `value` in its detail. **`mentionselect`** comes after.

**For a screen reader** the field keeps its own role (`combobox` is not for a field of many lines). The active row is pointed at by
`aria-activedescendant`, and the count is said when typing rests: `count-label`, `more-label`, `empty-label` and `loading-label` are its words (`{shown}` and `{total}` in the page's numerals, and `count-label-one` and the rest for a language's plural forms),
for another language.

The host is a positioned block, also under `data-vera-look="none"`: the caret's place is measured against it. `./element` has
`defineAs(tag)` and registers nothing at import.

## The tag, `<vera-mention-input>`

```js
import '@vera-components/mention-input';

document.body.innerHTML = `
  <vera-mention-input>
    <label>Comment <textarea name="body"></textarea></label>
    <datalist><option value="ann">Ann Lee</option></datalist>
  </vera-mention-input>`;
```

## As one file you can edit

`@vera-components/mention-input/kit` is `<vera-mention-input>` as one readable file, `kit/vera-mention-input.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/mention-input/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/mention-input/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-mention-input>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/anchor`, `@verajs/hooks/announce`, `@verajs/hooks/light-dismiss`, `@verajs/styles`, `@vera-components/mention-input/behavior` and `@vera-components/mention-input/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/mention-input` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
