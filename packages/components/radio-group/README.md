# @vera-components/radio-group

Your own fieldset of radios, by a mark on it: arrow keys that wrap and follow the writing direction on every engine, a read-only state, an optional clear, and segmented, button, card and
rating looks. The tag, `<vera-radio-group>`, does the same around it.

<!-- recipe -->
```js
import '@vera-components/radio-group/plain';

document.body.innerHTML = `
  <fieldset data-vera-radio-group role="radiogroup" data-vera-appearance="segmented">
    <legend>View</legend>
    <label><input type="radio" name="view" value="list" checked> List</label>
    <label><input type="radio" name="view" value="grid"> Grid</label>
  </fieldset>`;
```

## On your own fieldset

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/radio-group/dist/vera-radio-group.css" />`, or import `@vera-components/radio-group/radio-group.css` with a
bundler. It needs no script. The import adds the rest, with no core, a frame after the group is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds a plain group until then: call `adopt(document)`, from the same import, after you add one.
Write `role="radiogroup"` on the fieldset yourself, as above, and it is a radio group to a screen reader from the start. Where there is none the import writes it.

| `<vera-radio-group>` | On your own `<fieldset>` |
| --- | --- |
| around it | `data-vera-radio-group` on it |
| `appearance`, `orientation` | `data-vera-appearance`, `data-vera-orientation`: the same words |
| `readonly`, `deselect` | `data-vera-readonly`, `data-vera-deselect`. `"false"` is neither, as a framework writes it |
| `data-vera-look="none"` | the same |
| what is missing named in development | the same |
| works in any shadow root | link `radio-group.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**The radios are yours.** The `<fieldset>`, the `<legend>`, the labels and the radios are read where they are and never
moved, copied or made. With no script they are a working group, and they stay the form participants: submit, reset,
`required` and `<fieldset disabled>` are the platform's. Give every radio the same `name`. A second choice goes in its own
`<vera-radio-group>`. Nothing is checked for you. A radio inside another custom element is left to that element, one of your
own included: it gets no arrows, `readonly` or `deselect` from here.

**Keys.** The arrows choose, wrap at both ends and follow the writing direction, on every engine: WebKit's own stop at the
ends and ignore a right-to-left page (read on 27.2). Home and End choose the first and the last. Disabled radios are passed
over, and an only enabled radio is left alone. An arrow with a modifier, or one the page prevented, is not touched. A move
fires `input` and `change` once, as the platform's does. The arrows move among the radios of the group that are inside the
element; Tab still enters and leaves the group as the engine does.

**A disabled radio that is also checked** makes the whole group unreachable by Tab on WebKit (read on 27.2; Chromium and
Firefox go to the first enabled radio). Check an enabled one, or none.

**`readonly`** (on the element): focus moves and the choice does not, by arrow, press or label, and the value is still
submitted. A script's `radio.click()` is refused too; setting `radio.checked` is not. Never write `readonly` on a radio: it
does not apply there, and it bars the radio from validation. The fieldset is `aria-readonly` while it is there; how each
screen reader says that was not tested, so say it in the legend too.

**`deselect`**: a press on the chosen radio, or Space on it, clears the group and fires `input` and `change` once. Ignored
while a radio of the group is `required`, or while the element is `readonly`.

**The chosen one again.** Space or Enter on the radio that is chosen changes nothing, so it fires no `input` and no `change`, as
on plain radios. Where it should act, to apply a choice or to close a popup, listen to the key, which comes before any change:

```js
group.addEventListener('keydown', (event) => {
  if ((event.key === ' ' || event.key === 'Enter') && event.target.matches('input:checked')) apply(event.target.value);
});
```

**State for assistive technology.** The fieldset is `role="radiogroup"` unless you wrote a role. It is `aria-required` while a
radio is `required`, also one made so later, and `aria-invalid` after a failed
check until the next valid choice or a reset. One you wrote yourself is left as yours. The element writes no error text.

**Look.** `appearance="segmented"`, `"button"`, `"card"` or `"rating"`; absent, the engine's own radio in `--vera-accent`.
`orientation="vertical"` stacks them. In a card, mark the name and the description, so the description is not read as part of
the name:

```html
<label>
  <input type="radio" name="plan" value="pro">
  <span data-vera-part="title">Pro</span>
  <span data-vera-part="description">Unlimited projects</span>
</label>
```

**Rating.** One radio per value, in order, each with its words: `<label><input type="radio" name="stars" value="3"> 3 stars</label>`.
The words are cut off from sight and stay the radio's name. Every glyph up to the chosen one is filled, and under a pointer the
row shows what a press would choose. `--vera-radio-group-glyph` is any CSS shape (`circle(45%)`, `polygon(…)`, `path(…)`), never
an image. An empty glyph is the same shape with a smaller one in `--vera-surface` over it. Add `deselect` to let the rating be
taken back; on a touch screen that is a second tap on the same star. There are no half steps yet.

The looks key on a radio that is a direct child of its `<label>`. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.
`data-vera-look="none"` on the element drops them all. The segmented pill is placed by CSS anchor positioning; where the engine
lacks it the chosen segment fills itself, and Firefox and WebKit move the pill without animating it. In Chrome it slides while the pointer is over the group or the focus is in it; a choice your code makes otherwise moves it at once. Segments do not wrap. A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these radios is chosen or disabled: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).

**With no look of ours.** `import '@vera-components/radio-group/structure'` in place of `@vera-components/radio-group` registers the same element with the keys, the roles, the read-only state and the clear, and none of the look: the radios are the engine's own, in your labels, and `appearance` and `orientation` draw nothing until a rule of yours reads them. Give it your own CSS, directives and motion, or link ours: `@vera-components/radio-group/radio-group.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. The chosen one is `label:has(> input:checked)`. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a size to press: WCAG asks for 24 × 24 CSS px, or room around it. The focus ring, if you hide the radio: `label:has(> input:focus-visible)`. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

## The tag, `<vera-radio-group>`

```js
import '@vera-components/radio-group';

document.body.innerHTML = `
  <vera-radio-group appearance="segmented">
    <fieldset>
      <legend>View</legend>
      <label><input type="radio" name="view" value="list" checked> List</label>
      <label><input type="radio" name="view" value="grid"> Grid</label>
    </fieldset>
  </vera-radio-group>`;
```

## As one file you can edit

`@vera-components/radio-group/kit` is `<vera-radio-group>` as one readable file, `kit/vera-radio-group.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/radio-group/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/radio-group/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-radio-group>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/radio-group/behavior` and `@vera-components/radio-group/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/radio-group` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
