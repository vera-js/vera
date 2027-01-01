# @vera-components/tag-input

Your own checkboxes and text input as a tag field, by a mark on the `<fieldset>` around them. The tag, `<vera-tag-input>`, does the same around the fieldset.

Tested in Chromium, Firefox and WebKit. **Not tested:** composition with an input method, touch keyboards and screen readers.

<!-- recipe -->
```js
import '@vera-components/tag-input/plain';

document.body.innerHTML = `
  <fieldset data-vera-tag-input data-vera-max="5">
    <legend>Topics</legend>
    <ul data-vera-part="list">
      <li><label><input type="checkbox" name="topic" value="css" checked> css</label></li>
    </ul>
    <label>Add a topic <input name="topic"></label>
  </fieldset>`;
```

## On your own fieldset

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/tag-input/dist/vera-tag-input.css" />`, or import `@vera-components/tag-input/tag-input.css` with a bundler.
The import adds the rest, with no core, a frame after the field is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds plain checkboxes until then: call `adopt(document)`, from the same import, after you add one.

| `<vera-tag-input>` | On your own `<fieldset>` |
| --- | --- |
| around it | `data-vera-tag-input` on it (any element of yours will do) |
| `max`, `separators` | `data-vera-max`, `data-vera-separators` |
| `required`, `duplicates` | `data-vera-required`, `data-vera-duplicates`. `"false"` is neither, as a framework writes it |
| `remove-label`, `added-message` and every other word | the same with `data-vera-` before it: `data-vera-remove-label` |
| the events, on the element | the same, on the fieldset |
| `data-vera-look="none"` | the same |
| works in any shadow root | link `tag-input.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**Every tag is a checkbox of the form.** With no script this is a list to uncheck and a field for one more, and it submits
`topic=css&topic=typed`. The script hides the checkboxes, gives each checked one a remove button, and makes a new checkbox for a
new tag. So submit, `FormData`, reset and a disabled fieldset are the platform's: a reset brings back a served tag that was removed and takes
out those that were added. Unchecked ones you serve are hidden. Only checkboxes in `data-vera-part="list"` are tags; with no list,
one is made. Give the text input the same name: what is still typed in it is submitted too, as typed, separators included. An
empty one is submitted as `topic=` with no script, so a server skips empties; with the script it is left out.

**Adding.** Enter (the form is submitted only when the input is empty), a separator (`separators`, default `,`), or a paste holding a
separator or a line break. A composition is never interrupted. Ends are trimmed. A tag already there (in any case), one over `max`,
one the input's own `type`, `pattern`, `minlength` or `maxlength` refuses, or one you cancel stays in the input with the reason, shown in the `refusal`
part and as the input's custom validity, so the form does not submit it. Nothing is added on leaving the field: a tag appearing
between a press and its release would move the submit button from under the pointer.

```js
element.addEventListener('beforetaginputadd', (event) => {
  if (!known.has(event.detail.tag)) {
    event.detail.message = `${event.detail.tag} is not a topic`;
    event.preventDefault();
  }
});
```

**Removing.** The button; Delete or Backspace on it; or Backspace twice from the empty input, the first going to the last tag.
Focus goes to a neighbor, then to the input. The tags are one Tab stop: arrows, Home and End move among them, the arrow past the
last goes to the input, and the arrow back from the start of the input to the last tag, right to left included.

**Events.** `click`, `input` and `change` from each checkbox that changed, as a press on it fires them (to refuse a tag, cancel
`beforetaginputadd`: its text then stays in the field, and one whose click you prevent is lost); `taginputchange` once per change
(`added`, `removed`, `tags`, `reason`); `beforetaginputadd` per tag and `beforetaginputremove`, cancelable. One announcement per change,
the refusal included, none for a reset.

**`readonly`** on the input hides the buttons and takes no tag; the tags are still submitted. **`disabled`**: disable the
`<fieldset>`; on the input alone the buttons are disabled and the tags still submitted. A `disabled` checkbox is a tag that stays, and is
not submitted. **`required`** goes on the element, not on the input: one tag satisfies it, and so does text still in the input, which is submitted too.

**In a `<vera-field>`**, mark the text input `data-vera-part="control"`: the first control in it is a hidden checkbox. The field shows the refusal
too; hide one of the two with a rule of yours.

**What is not followed.** A script's `checkbox.checked = …` fires no event: it is read at the next change, or at once if you dispatch
`input`. Tags added before a reload are not restored by the browser, since their checkboxes are not in the page's markup.

**Not served:** suggestions while typing (Mantine's data, MUI's options), editing a tag in place (Ark's editable) and
reordering by drag. A tag is removed and typed again: a new one goes at the end, and a served one comes back in its own
place.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. Shared tokens only, and `data-vera-look="none"` on the element drops it all. The text input is not styled: put it in a
`<vera-input>` with `data-vera-part="input"` on it if you want that look. Every string is an attribute (`remove-label`, `added-message`, …).

**With no look of ours.** `import '@vera-components/tag-input/structure'` in place of `@vera-components/tag-input` registers the same element with the tags as checkboxes of your form, the keys and the words, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/tag-input/tag-input.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a tag's edge, `[data-vera-tag-input-part="tag"]`, and its button's sign: `[data-vera-part="remove"]` is empty, with a name for a screen reader, so give it a `::before`, or it cannot be seen. That button at least 24 × 24 CSS px. The tags in a row, `[data-vera-part="list"]`, with `flex-wrap`. The refusal's color, `[data-vera-part="refusal"]`.

## The tag, `<vera-tag-input>`

```js
import '@vera-components/tag-input';

document.body.innerHTML = `
  <vera-tag-input max="5">
    <fieldset>
      <legend>Topics</legend>
      <ul data-vera-part="list">
        <li><label><input type="checkbox" name="topic" value="css" checked> css</label></li>
      </ul>
      <label>Add a topic <input name="topic"></label>
    </fieldset>
  </vera-tag-input>`;
```

## As one file you can edit

`@vera-components/tag-input/kit` is `<vera-tag-input>` as one readable file, `kit/vera-tag-input.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/tag-input/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/tag-input/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-tag-input>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/hooks/roving-focus`, `@verajs/styles`, `@vera-components/tag-input/behavior` and `@vera-components/tag-input/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/tag-input` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
