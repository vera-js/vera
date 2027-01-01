# @vera-components/input

A text field on your own `<input>`, by a mark on it: a border and a size, and where you want them a clear button that keeps the input's undo history, a password reveal, a caps-lock hint, a
busy mark and a key that goes to the field. Your input stays the form participant, so autofill, password managers, validity, form reset, `<fieldset disabled>` and the back-forward cache are
all the browser's. The tag, `<vera-input>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/input/plain';

document.body.innerHTML = `
  <label>Name <input name="name" data-vera-input></label>
  <label>Search
    <span data-vera-input-box>
      <input type="search" name="q" placeholder=" " data-vera-input data-vera-shortcut="/">
      <button type="button" data-vera-part="clear" aria-label="Clear" tabindex="-1"></button>
    </span>
  </label>`;
```

## On your own input

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/input/dist/vera-input.css" />`, or import `@vera-components/input/input.css` with a bundler. **An input
alone** needs nothing else. **Where something stands beside it**, put both in an element of yours with `data-vera-input-box`: the border is then around the two. What stands there is yours to
write, straight in the box and after the input, and the import works it, with no core:

| Write | What it does |
| --- | --- |
| `<button type="button" data-vera-part="clear" aria-label="Clear" tabindex="-1"></button>` | Clears, and Escape does in a `type="search"`. Shown while there is something to clear, which `input.css` asks of the placeholder: write `placeholder=" "` where there is no other |
| `<button type="button" data-vera-part="reveal" aria-label="Show password" aria-pressed="false"></button>` | Shows and hides the password of a `type="password"` |
| `<span data-vera-part="caps-lock" hidden>Caps Lock is on</span>` | Shown while Caps Lock is on, and said once each time the input is focused |
| `<kbd data-vera-part="shortcut" hidden>/</kbd>` | Shown once the key works |
| `aria-busy="true"` on the input | A turning mark at the end of the box, by `input.css` alone |
| Text, an icon, a `<select>` | A prefix or a suffix, by where you write it |

A button you leave empty has a glyph from `input.css`; write an `<svg aria-hidden="true">` in it for your own.

| `<vera-input>` | On your own input |
| --- | --- |
| `scale` | the value of the box's mark, or of the input's where it stands alone: `data-vera-input-box="sm"`, `data-vera-input="lg"` |
| `clearable`, `reveal`, `caps-lock-hint` and their labels | the parts above, in your own words |
| `loading` | `aria-busy="true"` on the input |
| `shortcut` | `data-vera-shortcut` on the input |
| `data-vera-look="none"` | the same, on the box or the input |
| `value`, and an input it writes for you | yours has both |
| `./stepper` | `@vera-components/input/plain-stepper`, and in the box, after a `type="number"`: `<span data-vera-part="stepper" aria-hidden="true"><span data-vera-part="step-down"></span><span data-vera-part="step-up"></span></span>`. Without it the browser's own spinner stays |
| what is missing named in development | the same, and a clear button with no placeholder to go by, or one with no name |
| works in any shadow root | link `input.css` in it, and call `adopt(root)` from the same import, once for each root |

A number with two steps to press:

<!-- recipe -->
```js
import '@vera-components/input/plain';
import '@vera-components/input/plain-stepper';

document.body.innerHTML = `
  <label>Quantity
    <span data-vera-input-box>
      <input type="number" data-vera-input value="3" min="0" max="10">
      <span data-vera-part="stepper" aria-hidden="true"><span data-vera-part="step-down"></span><span data-vera-part="step-up"></span></span>
    </span>
  </label>`;
```

With no script the clear and reveal buttons are not shown, nor the stepper, and the browser's spinner is. A date or a time has no placeholder, so its clear button is always there. The key is told to a screen reader, and its hint shown, a
frame after the input is added, by the start of an animation of nothing on it.

## The tag, `<vera-input>`

What follows is of the tag. What it says of clearing, of revealing, of Caps Lock, of the key and of the look holds for a marked input too.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/input';

wire([renderer]);
document.body.innerHTML =
  '<label>Search <vera-input clearable><input type="search" name="q"></vera-input></label>';
```

This element draws, so it needs the renderer. Where `<vera-input>` is in the page's HTML already, put the `wire` line in a file
of its own and import that file first: imports run before the lines under them.

`<vera-input>` never labels: put it in a `<label>`, point a `<label for>` at the input, or wrap it in `<vera-field>`.
Development warns when the input has no accessible name.

### Your input, or a default one

The input is yours, read where it is and never moved; `[data-vera-part="prefix"]` and `[data-vera-part="suffix"]` are
your own content around it. With no `<input>` inside, the element renders one, `[data-vera-part="input"]`, from its own
`name`, `type`, `placeholder` and `autocomplete`, and only those (never markup). A server renders it too.

**The rendered input follows those four**, given as attributes or as properties, so `<vera-input type="email" name="e" />`
works in JSX too. An `<input>` you wrote yourself is never written with them: set them on it.

An input the page replaces (a framework's re-render, of the input or of a wrapper around it) is followed: every part
moves beside the new input, and the old one is let go.

The input served is the first `<input>` in the element that is not inside another custom element: an input inside
another custom element is that element's, not the field's (a component in your prefix keeps its own, and so does a
wrapper element of your own, so write your input outside it). An input that arrives after the element connected (a renderer that appends a parent before its
children, or a page parsed after the definition ran) takes over from the default one, which is dropped.

### The value

`value` is what it is on a plain `<input>`:

- **The property `el.value` is the current text**, read and written, of the rendered input or of yours. A write fires no
  `input` event, and the clear button follows it. With no input inside, it is `''`.
- **The attribute `value` is the rendered input's default text**: a form's reset returns to it, and changing it moves
  the text only until the user has typed. It is never written to an input of yours.

A value given as a property before the element is first drawn (`value="a"` in JSX, or `el.value = 'a'` before you append
it) is the rendered input's default too, so a reset returns to it and a server's HTML carries it. Drawing the same value
again leaves what the user has typed; `el.value = 'a'` in your own code writes it again. One write is an exception: on a
server's HTML whose value came by property, the first write of that same value is read as the page's own hydration and changes nothing. A text the
element has when it is taken out of the page is there when it is put back, one written while it is out too. The browser takes the write as
it does on a plain input: with `type="file"` any text but `''` throws.

### Options

| Attribute | What it does |
| --- | --- |
| `clearable` | A clear button after the input, shown while there is something to clear: a value, on an input that is neither disabled (a disabled `<fieldset>` included) nor read-only, and not while a composite around it has its list open (`aria-expanded="true"` on the input). |
| `clear-label` | The clear button's accessible name. Default `"Clear"`. |
| `loading` | `aria-busy="true"` on the input and an `aria-hidden` loading mark after it. Nothing is announced. An `aria-busy` you wrote yourself is left as yours. |
| `reveal` | On a `type="password"` input, a show/hide button after it, in the tab order, with `aria-pressed` for its state. |
| `reveal-label` | The reveal button's accessible name. Default `"Show password"`. |
| `caps-lock-hint` | A hint after the input while Caps Lock is on, shown and announced. |
| `caps-lock-message` | What the hint shows and says. Default `"Caps Lock is on"`. |
| `shortcut` | A key that moves focus to the input, such as `/` or `Mod+K`. See [A key that goes to the field](#a-key-that-goes-to-the-field). |
| `scale` | `sm`, `md` or `lg`: the box's font size, which the input and its parts follow: `md` the page's, `sm` and `lg` smaller and larger than it; with no `scale` the page's size too. Not `size`, which on `<input>` already means a width in characters (development warns on a host `size`). |

Each option adds its part when it is set and removes it, with its listeners, when it is removed. With no option set,
the element adds nothing and listens to nothing.

### Clearing

The clear button is out of the tab order: from the keyboard, select all and press Delete, or press Escape in a
`type="search"` input (except while a composite's list is open: Escape closes the list then). Clearing goes through the
browser's own editing, so Ctrl+Z or Cmd+Z undoes it as it undoes your own deletion, and the `input` event it fires
(`inputType: "deleteContentBackward"`) is a trusted one that frameworks read as typing. Where the browser refuses that
editing command, the value is set directly and `input` and `change` events are dispatched from the input's own window.
Focus ends in the input.

The button follows a value your code writes too (`input.value = 'x'`), with no event: the stylesheet shows it by
`:placeholder-shown`. For that, an input with no placeholder has `placeholder=" "` (one space) while `clearable` is on. An
input type that shows no placeholder, such as `date` in Chromium and Firefox, is read at `input`, at its form's reset, and
when the page comes back from the back/forward cache; write its value in code through the element (`el.value`), or
dispatch an `input` event after it.

### Loading

`aria-busy` goes on the input, never on `<vera-input>`: a busy ancestor of a focused field lets a screen reader hold
back the field's own content. A `<vera-spinner>` you put inside speaks for itself, once; the input says nothing of its
own, so the two never both speak.

### Reveal

The input is a password field again before anything could keep its text: when its form submits (before the browser
reads it, so form history and the save-password prompt see a password), when the page is hidden (so the back-forward
cache keeps it hidden), and when `reveal` is removed. `form.submit()` tells nobody, so a page that submits by script
calls `form.requestSubmit()`. While the password is shown, `spellcheck`, `autocapitalize` and `autocorrect` are off on
the input, so no service is sent its text to check. On any other input type `reveal` does nothing, and development
says so.

### Caps Lock

The hint reads Caps Lock from the input's own key events, the only reliable source, so it appears at the first key
pressed with Caps Lock on, not at focus. It is announced once per focus, through `@verajs/hooks/announce`, and is never
only visual.

### A key that goes to the field

`shortcut="/"` moves focus to the input when `/` is pressed anywhere on the page, and `shortcut="Mod+K"` with Command+K on
Apple systems and Control+K elsewhere. The hint is your own `<kbd>`, written `hidden` so that a page with no script promises no
key; the element shows it:

```html
<label>Search <vera-input shortcut="/">
  <input type="search" name="q">
  <kbd data-vera-part="shortcut" hidden>/</kbd>
</vera-input></label>
```

For `Mod+K` a `<vera-kbd keys="Mod+K" data-vera-part="shortcut" hidden></vera-kbd>` spells the key for the reader's system.

- **It never takes a key from somebody who types**: not in a field, a `<select>` or editable text (this input too), not a letter that a closed
  `<vera-select>` with a search line has just given to its search, not while
  an input method composes, and not after a listener of yours called `preventDefault()`. What is typed inside a component with a
  closed shadow root cannot be seen from outside: call `preventDefault()` or stop the event there.
- **Only where the input can take focus**: disabled, hidden, inert or behind an open modal dialog, it leaves the key alone.
  Of two fields with one shortcut, the first that can be reached has it.
- **A screen reader is told** by `aria-keyshortcuts` on the input (one you wrote stays), and the hint is `aria-hidden`, so it is
  no part of the input's name.
- A key alone (`/`, a letter) can be pressed by accident, above all by speech input. WCAG 2.1.4 asks for a way to turn such a
  key off or change it: a setting of yours that removes or rewrites the attribute, which is followed at once. One with Mod,
  Ctrl or Alt needs none.
- Write one key, alone or after modifiers joined by `+`; a named key is spelled as ARIA spells it (`F2`, `ArrowDown`). Development says so
  when it cannot read one, and then no key is heard.

### A new password: how strong it is

The element says nothing of a password's strength, and guesses none: a rule of thumb calls `Password1!` strong, and the user
believes it. Where your page has a real answer (a check such as zxcvbn, or your server's), show it with your own `<meter>` and
a line of text. It needs nothing from the element:

```html
<label for="new">New password</label>
<vera-input reveal><input id="new" type="password" autocomplete="new-password" aria-describedby="strength"></vera-input>
<meter id="bar" min="0" max="4" low="2" high="3" optimum="4" value="0" aria-hidden="true"></meter>
<p id="strength" role="status"></p>
```

```js
import { rate } from './your-password-check.js'; // answers 0 to 4

const field = document.querySelector('#new');
const words = ['Very easy to guess', 'Easy to guess', 'Could be better', 'Good', 'Strong'];
let rest;
field.addEventListener('input', () => {
  const score = field.value === '' ? null : rate(field.value);
  document.querySelector('#bar').value = score ?? 0;
  clearTimeout(rest);
  rest = setTimeout(() => {
    const text = score === null ? '' : words[score];
    const line = document.querySelector('#strength');
    if (line.textContent !== text) line.textContent = text;
  }, 800);
});
```

The text is written once typing rests, and only when it changes, so a screen reader hears "Good" and not each key. The
`<meter>` repeats it for the eye alone. The words are yours, in the page's language, and the color is never the only sign.
`@vera-components/meter` gives the `<meter>` the shared look.

### Number inputs

A `type="number"` input keeps the browser's own spinner. Three choices, by what the page wants:

- **The browser's spinner**: nothing to do. It sits inside the box, drawn as the browser draws it.
- **No spinner**, a plain number box (the keyboard's arrows still step it): your own rule,
  `vera-input input[type="number"] { appearance: textfield }` and
  `vera-input input[type="number"]::-webkit-inner-spin-button { appearance: none; margin: 0 }`.
- **Our stepper**: wire `@vera-components/input/stepper` once. Every number input served after that gets
  `[data-vera-part="step-down"]` and `[data-vera-part="step-up"]` beside it, inside `[data-vera-part="stepper"]`,
  which is `aria-hidden`, and the browser's spinner is hidden in that box, so there is one stepper, not two.

```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/input';
import { stepper } from '@vera-components/input/stepper';

wire([renderer, stepper]);
document.body.innerHTML = '<label>Quantity <vera-input><input type="number" value="3" min="0" max="10"></vera-input></label>';
```

**Wire it before your inputs are served**, as every module is wired at startup: an input served before
`wire([stepper])` keeps the browser's spinner. A page that does not wire it carries none of its code or rules.

A press steps by the input's `step` (by 1 under `step="any"`), within its `min` and `max`, and held, repeats after a
pause, as the browser's own spinner does: `input` fires per step that moved the value, and `change` once, when the
press ends. The parts are a pointer's way only, never focused (a press keeps focus in the input): the input is a
spinbutton, and the keyboard steps it with the arrow keys. A disabled or read-only input steps nothing, and one that
becomes so while a part is held stops there. **Shift** makes a step ten steps, by a press or an arrow key; **Alt** makes
it a tenth, under `step="any"` only, since elsewhere a tenth is off the step. At `max` or `min` that part is marked
`data-limit`, and a hold ends where no step is left. The mark is read at the start, at each `input` event and when the pointer comes to
the parts, so a value or a limit set by a script shows at the next of those. Each part is
1.5em square, 24px on a 16px page. With `data-vera-look="none"` on the host the parts are unstyled and the browser's
spinner stays.

**Not served: a number written in the reader's language** (grouping as in 1,234.5, a currency, a percent). A
`type="number"` input holds a plain number, and the engine decides how it is shown. For a formatted figure the user
edits, use a text input with `inputmode="decimal"` (the phone shows a number pad), format it on `change` with
`Intl.NumberFormat`, and parse it back yourself; the stepper serves `type="number"` only. A figure that is only read is
`<vera-format-number>`'s.

### Look

- **The box is the element**: a hairline border, rounded corners, the surface and text colors, 2.25em tall (36px on a
  16px page; for a lower one write `min-block-size` too, not `height` alone), with your input borderless inside it and the clear, reveal and loading parts beside it, inside the
  border. Focus anywhere in the box (the input, or the clear and reveal buttons, by mouse too) draws one ring around
  it; the border turns to the danger color on an input marked
  `aria-invalid="true"` or one the user has left invalid. A disabled input dims the box.
- The clear and reveal buttons draw their glyphs (× and a dot, or a ring while the value shows) as generated content with empty alt
  text: each button is named by its label, never by its glyph. The loading mark is a small turning ring in
  `currentColor`; under `prefers-reduced-motion: reduce` it pulses slowly instead, so "busy" stays visible, and in
  forced colors it keeps two system colors.
- On a clearable search input, the browser's own cancel button is hidden, so there is one clear glyph, not two.
- The rules are adopted by the element itself, so the buttons are seen whether or not the app wired `@verajs/styles`.
- The shared tokens: `--vera-border-control` (the box's edge, at least 3:1 against the surface in both schemes, as
  WCAG 1.4.11 asks of the edge that shows where a control is), `--vera-radius`, `--vera-surface`, `--vera-fg`, `--vera-fg-muted` (the
  placeholder), `--vera-focus` (the ring), `--vera-hover` (a step part under the pointer) and `--vera-danger`. Set them on `:root` to restyle every component at once;
  dark mode follows the page's `color-scheme` (`:root { color-scheme: light dark }`). The look needs `light-dark()`
  (Chromium 123, Firefox 120, Safari 17.5); below that, a token you have not set is left unset.
- Every rule is keyed on the parts, never the tag, so `defineAs('my-input')` looks the same. A hidden part stays hidden.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these inputs is disabled or refused: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).
- **A rule of yours for every `input`** (a framework's `.form-control`, `input { border: … }`) in no layer draws a box inside the
  box. Put it in a layer named before `vera`, keep it off inputs inside `<vera-input>`, or set `data-vera-look="none"` on the host to
  style the input yourself. In a shadow root ours stays above an ordinary `input` rule. Development warns when a rule of the page
  draws a border on the input inside the box.
- `data-vera-look="none"` on the host or on a part drops our look; the parts stay.
- **With no look of ours.** `import '@vera-components/input/structure'` in place of `@vera-components/input` registers the same element with clearing, revealing and what is said, and none of the look: the clear and reveal buttons and the loading mark are empty until you give them a glyph. `./stepper` keeps its own look; `data-vera-look="none"` on the element drops that. Give it your own CSS, directives and motion, or link ours: `@vera-components/input/input.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough. And the edge of a value that is refused: `:user-invalid` and `[aria-invalid="true"]` on the input.

### Before the script runs

Your input is already a working input with your prefix and suffix text around it: it can be focused, typed in and
submitted before `<vera-input>` is defined, and with no script at all. A default input (when you wrote none) exists
before the script only when a server rendered it.

**On a page that wires light-DOM slots** (`@verajs/renderer/slots`, for another component), `<vera-input>` keeps its children where you wrote them: they are its own, not content for a `<slot>`.

## As one file you can edit

`@vera-components/input/kit` is `<vera-input>` as one readable file, `kit/vera-input.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/input/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

```js
import './wiring.js';
import '@vera-components/input/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-input>` that is in the
page's HTML already would be there without its look, or empty.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/renderer`, `@verajs/styles`, `@vera-components/input/behavior` and `@vera-components/input/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/input` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
