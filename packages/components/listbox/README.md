# @vera-components/listbox

Your own list of checkboxes or radios as a listbox, by a mark on it. The tag, `<vera-listbox>`, does the same around the list.

Tested in Chromium, Firefox and WebKit. **Not tested:** touch, screen readers and the browser's message bubble.

<!-- recipe -->
```js
import '@vera-components/listbox/plain';

document.body.innerHTML = `
  <form>
    <ul data-vera-listbox data-vera-required aria-label="Send to">
      <li><label><input type="checkbox" name="to" value="ann" checked> Ann</label></li>
      <li><span>Support</span>
        <ul>
          <li><label><input type="checkbox" name="to" value="ben"> Ben <small data-vera-part="description">On call</small></label></li>
        </ul>
      </li>
    </ul>
  </form>`;
```

## On your own list

The look is a file: `<link rel="stylesheet" href="/node_modules/@vera-components/listbox/dist/vera-listbox.css" />`, or import `@vera-components/listbox/listbox.css` with a bundler. The import
adds the rest, with no core, a frame after the list is added. Where a rule of the page turns animations off (`animation: none !important`, as a strict one for reduced motion does), it is served only as the focus or a press comes to it, and a screen reader finds no roles until then: call `adopt(document)`, from the same import, after you add one.

| `<vera-listbox>` | On your own `<ul>` or `<ol>` |
| --- | --- |
| around it | `data-vera-listbox` on it |
| `selection`, `layout` | `data-vera-selection`, `data-vera-layout`: the same words |
| `required`, `disabled` | `data-vera-required`, `data-vera-disabled`. `"false"` is neither, as a framework writes it. A `<fieldset disabled>` around it is followed too |
| `required-message` | `data-vera-required-message` |
| `checkValidity()`, `reportValidity()` | `checkValidity(list)`, `reportValidity(list)`, from the same import |
| `form`, `labels`, `validity` and the rest | your controls' own: `required` stays on them |
| a `<label for>` the element | `aria-label` or `aria-labelledby` on the list: a browser gives no list a label |
| the browser's message at a blocked submit | the same words in a line after the list, `data-vera-part="error"`, until the choice is made or the form is reset. Prevent `invalid` on the control, before it gets to the list, to say it yourself |
| `requestSubmit()` from a script | it is blocked with no word, since the browser says the same event for a quiet `checkValidity()`: call `reportValidity(list)` first |
| in a `<vera-field>` | not yet: the field reads no validity from a list |
| the events, on the element | the same, on the list |
| works in any shadow root | link `listbox.css` in it, and call `adopt(root)` from the same import, once for each root |

What follows is written with the tag's names, and holds for both.

**Listbox or radio group?** A long list, one Tab stop and typing to jump are a listbox's. A few choices with descriptions
to compare are a radio group's. A list of actions is a menu or plain buttons.

**The value is your controls.** The direct child `<ul>` or `<ol>` is the listbox and each `<li>` an option, with one checkbox or
radio in it. Checkboxes make it multiple, radios of one name single. With no script they are what they look like, and
submit. The script hides them (a listbox cannot present a control), so submit, `FormData` and reset stay the
platform's, and `aria-selected` mirrors `checked`. Give the element no `name`: it submits nothing of its own. They stay
hidden under a rule of yours that displays every `input`. Everything is put back when the element goes.

**Choosing is a click on the control**, so listen to its `input` and `change`, and cancel its `click` to refuse:

```js
element.addEventListener('click', (event) => {
  if (event.target.value === 'ben') event.preventDefault();
});
```

Ctrl+A or a range is one click per control: several hundred rows are several hundred events. A value a script writes to
`checked` raises none: the look follows at once, `aria-selected` and the validity when focus next enters, at a reset or at a change.
After such a write, call `checkValidity()` on the element: it reads the controls.

**Rows with no control** choose through events, with `selection="single"` or `"multiple"` on the element. `beforelistboxselect` can
be canceled, then `listboxselect` follows; both bubble, with `{ items, reason }`. They have no form value.

**`selection="extended"`**, for rows with no control, is `multiple` with the presses of a file manager: a press alone chooses that row and no other, Ctrl or Cmd with a press
toggles one, Shift with a press is the range, and a press on the empty space of the list chooses none. The keys are those of `multiple`: arrows choose nothing and Space toggles.
Touch has no Ctrl, so there it chooses one at a time: use `multiple` where several must be chosen by touch.

**`layout="grid"`** stands the options in lines of as many as fit, for images. Left and Right go to the option before and after, on from line to line (right to left they swap), and
Up and Down to the nearest of the line above or below, by where they are drawn: your own CSS for the list is followed too. A range runs in the order of the document. It is still a listbox: a
screen reader hears no rows or columns. No screen reader was tried.

**Groups.** An `<li>` holding a nested list is a group, named by its first element or by its own `aria-label`. An `<hr>` or `<li role="separator">` becomes
presentational. An element marked `data-vera-part="description"` in a row describes the option and is left out of its name.
Nothing else that can be pressed belongs in a row.

| Key | Does |
| --- | --- |
| Up, Down, Home, End | move; in a single list they choose too. The ends do not wrap |
| Space | chooses, or toggles in a multiple list; while a word is being typed it is a character |
| Letters | jump to the next option starting with them |
| Shift+Up, Down, Home, End | multiple: extend a range from where focus was; moving back shrinks it |
| Shift+Space, Shift+press | multiple: the range from the last option pressed or toggled |
| Ctrl+Shift+Home, End | multiple: the range to the first or last option (Cmd too) |
| Ctrl+A | multiple: all that can be chosen, or none when all are (Cmd too) |

A press toggles in a multiple list, with no key held, and replaces the choice in an `extended` one. Enter is left alone. Tab lands on the first chosen option, else the first
that can be. Rows chosen before a range stay chosen. Where choosing everything matters, add visible "Select all" and
"Unselect all" buttons: few people know the key.

**Disabled.** A row whose control is `disabled` is passed over. An `<li aria-disabled="true">` can be reached and does nothing. Neither is
changed by Ctrl+A or a range. A `<fieldset disabled>` around the element, or `disabled` on it, disables every control: nothing is
submitted and the list is no Tab stop. Only the fieldset works with no script. Rows you hide are passed over and still submitted.

**Required.** A hidden control cannot show a message, so `required` is taken off your controls and the element carries it, as a
native control does (`validity`, `checkValidity()`, `reportValidity()`). A required checkbox must be checked; a required
radio asks for one of its name; `required` on the element asks for at least one, and only with the script. The message is
`required-message`, else the browser's own, in the browser's language and not the page's. To stop requiring a control later, use
`required` on the element instead: once off the control, taking it off again is nothing to see.

**Its name** is `aria-label` or `aria-labelledby` on the element or the list, or a `<label for>` the element. A `<fieldset>` and `<legend>` around it
do not name it. Development says so.

**In a `<vera-field>`** mark the element `data-vera-part="control"`: without it the field takes your first checkbox, which is hidden. The
field's label names the list, its hint and error describe it, and its error replaces the browser's bubble.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. Shared tokens only, and `data-vera-look="none"` drops it. The list scrolls past 20em; set
`max-block-size` on your list to change that. A `:has()` of your own on the body, as `body:has(dialog:modal) .x`, makes Chrome restyle all that it names each time one of these options is chosen or disabled: let it name few elements, or put a class on the body ([why](https://github.com/vera-js/vera/blob/main/docs/features/performance.md#a-has-of-your-own-on-the-body)).

**With no look of ours.** `import '@vera-components/listbox/structure'` in place of `@vera-components/listbox` registers the same element with the keys, the roles, the groups and the form value, and none of the look: your list, with your controls hidden in it as before. Give it your own CSS, directives and motion, or link ours: `@vera-components/listbox/listbox.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** the chosen row, since nothing else shows it: `[role="option"]:has(:checked)`, or `[role="option"][aria-selected="true"]` for a row with no control. A row that cannot be used: `:has(:disabled)` or `[aria-disabled="true"]`. A height for the list, with `overflow: auto`, if it is to scroll, and the columns of `layout="grid"`: the arrows go by the columns they find. Rows at least 24 CSS px high, or with room between them. Under forced colors a background is not drawn, so show the chosen row by a mark or an edge too.

**Not yet:** a virtual list, dragging to reorder, a mode where a press replaces the choice for rows with checkboxes.

## The tag, `<vera-listbox>`

```js
import '@vera-components/listbox';

document.body.innerHTML = `
  <form>
    <vera-listbox aria-label="Send to" required>
      <ul>
        <li><label><input type="checkbox" name="to" value="ann" checked> Ann</label></li>
        <li><span>Support</span>
          <ul>
            <li><label><input type="checkbox" name="to" value="ben"> Ben <small data-vera-part="description">On call</small></label></li>
          </ul>
        </li>
      </ul>
    </vera-listbox>
  </form>`;
```

## As one file you can edit

`@vera-components/listbox/kit` is `<vera-listbox>` as one readable file, `kit/vera-listbox.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/listbox/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/listbox/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-listbox>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/hooks/typeahead`, `@verajs/styles`, `@vera-components/listbox/behavior` and `@vera-components/listbox/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/listbox` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
