# @vera-components/otp-input

One native input of yours for a one-time code, by a mark on it: a box behind each character, a pasted code cleaned before `maxlength` cuts it, and an event once the code is complete. The
tag, `<vera-otp-input>`, does the same around it.

Tested in Chromium, Firefox and WebKit. **Not tested:** phones (autofill from a message on iOS and Android, touch keyboards)
and screen readers.

<!-- recipe -->
```js
import '@vera-components/otp-input/plain';

document.body.innerHTML = `
  <form>
    <label>Code from the text message
      <input name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" required data-vera-otp-input data-vera-autosubmit>
    </label>
  </form>`;

document.addEventListener('otpcomplete', (event) => console.log(event.detail.value));
```

## On your own input

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/otp-input/dist/vera-otp-input.css" />`, or import `@vera-components/otp-input/otp-input.css` with a bundler.
It draws the boxes from `maxlength`, 1 to 12 of them, **with no script**. The import does the rest, with no core, and an input has nothing written on it until somebody is in it.

| `<vera-otp-input>` | On your own input |
| --- | --- |
| `autosubmit` | `data-vera-autosubmit` |
| `masked` | `data-vera-masked` |
| the button with `data-vera-part="reveal"` | the same, anywhere on the page, with the input's id: `<button type="button" data-vera-part="reveal" aria-controls="code" aria-pressed="false">Show code</button>`. Not written `hidden`: with no script `otp-input.css` does not show it |
| `otpcomplete` at the element | at the input |
| `data-vera-look="none"` | the same |
| what is missing named in development | the same, and a mark on another element, or a code of more than 12 |
| works in any shadow root | link `otp-input.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows holds for both: the paste, when it is complete, what a submit waits for, what masking is worth, and the look.

**It is one input, and it is yours.** It is never moved, copied or split, so autofill, paste, undo, the caret, reset, `required` and
the label are the browser's, and with no script it is a working field. Write `maxlength` (the number of boxes), `autocomplete="one-time-code"`,
and `inputmode="numeric"` for digits. Never `type="number"`: it drops leading zeros. Use `pattern` for what the code must be: `minlength` is
not checked on a value a script wrote.

**Paste and drop.** `maxlength` would cut a pasted "123-456" to "123-45". So a paste or a drop that holds something the code does not is
cleaned first: with `inputmode="numeric"` it keeps the digits, otherwise letters and digits. Full-width characters become plain ones. It goes in
through the browser's own editing, so undo works. When nothing would be left, the paste is the browser's, and you see what you pasted. A whole code
pasted over a full one replaces it. What is
typed is never filtered and a value is never rewritten afterwards. To use a rule of your own, cancel `beforeinput` in a listener on the input.

**When it is complete.** `otpcomplete` bubbles, with the code in `event.detail.value`, when an edit first fills the input, and again after it was
shorter. Changing a character of a full code does not repeat it; pasting another whole code does. A `value` your script writes fires no event in any browser, so `otpcomplete` does
not follow it.

```js
element.addEventListener('otpcomplete', (event) => verify(event.detail.value));
```

**`data-vera-autosubmit`**, `autosubmit` on the tag, then submits the form with `form.requestSubmit()`, so it is validated and `submit` fires. It does so a task later, once the `input` event
has reached your form, once per completion, and not when you cancel `otpcomplete`. Nor while the form is busy: `aria-busy="true"` on it, or its first
submit button `disabled` or `aria-disabled="true"` (as a pending `<vera-button>` is). Mark it busy in your `submit` handler, or Enter sends it again. The
first submit button is the submitter, so its `name` and `value` are sent as with Enter. It is off by default: a page that moves on by itself can surprise its reader.

**Hiding the code.** `data-vera-masked`, `masked` on the tag, shows a dot for each character. A `<button type="button" data-vera-part="reveal" hidden>Show code</button>` of yours inside the
tag shows the code and hides it again; its state is `aria-pressed`, so its words stay the same. Label the input with `<label for>` then: a `<label>` around both would
take the button's words into the input's name.

```html
<label for="code">Code</label>
<input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" data-vera-otp-input data-vera-masked>
<button type="button" data-vera-part="reveal" aria-controls="code" aria-pressed="false">Show code</button>
```

The tag:

```html
<label for="code">Code</label>
<vera-otp-input masked>
  <input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6">
  <button type="button" data-vera-part="reveal" hidden>Show code</button>
</vera-otp-input>
```

It is drawn so by CSS (`-webkit-text-security`, in Chromium, WebKit and Firefox from 114), and the input stays a text field: as `type="password"` a password manager may offer to save
the code. So it guards against a look over the shoulder and no more: a screen reader can read the code out, it can be copied, and before the script runs
it shows. Most one-time codes need no hiding, and a code that is seen is easier to check.

**Look.** The boxes are the input's own background, sized from its text, so the digits sit in them at any text size. The box with the caret is lit while the
input has focus, the last one when the code is full. Room is left at the end for a password manager's badge. A code reads left to right on a
right-to-left page too. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. Shared tokens only, and `data-vera-look="none"` on the element or the input drops it all. A page rule that sets the input's padding, font or
letter-spacing moves the digits off their boxes: leave those out, or drop the look. Letters need a monospace font. A browser may paint an
autofilled input with its own background, over the boxes: a frame around the code is drawn then.

**The tag with no look of ours.** `import '@vera-components/otp-input/structure'` in place of `@vera-components/otp-input` registers the same element with the cleaning of what is typed and pasted, `otpcomplete` and the dots of a masked code, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/otp-input/otp-input.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the whole field: it is one text input and shows as the browser's own until you style it. For boxes, `--_vera-otp-length` and `--_vera-otp-lit` are the look's own and may change: draw them on the input with the length you know. Keep `direction: ltr`, since a code reads left to right on every page, and a mark for `[aria-invalid="true"]`.

**Not in this version:** wider gaps between groups, and reading it from a message by script (WebOTP).

## The tag, `<vera-otp-input>`

```js
import '@vera-components/otp-input';

document.body.innerHTML = `
  <label>Code from the text message
    <vera-otp-input autosubmit>
      <input name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6">
    </vera-otp-input>
  </label>`;
```

## As one file you can edit

`@vera-components/otp-input/kit` is `<vera-otp-input>` as one readable file, `kit/vera-otp-input.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/otp-input/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/otp-input/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-otp-input>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/otp-input/behavior` and `@vera-components/otp-input/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/otp-input` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
