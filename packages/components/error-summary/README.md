# @vera-components/error-summary

GOV.UK's error summary over your own form: when a submit is refused, your container lists a link to each invalid field with its
message, and takes focus.

<!-- recipe -->
```js
import { adopt } from '@vera-components/error-summary';

const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
adopt(root);
root.innerHTML = `
  <form>
    <section data-vera-error-summary hidden tabindex="-1" aria-labelledby="problem">
      <h2 id="problem">There is a problem</h2>
      <ul></ul>
    </section>
    <label>Email <input type="email" name="email" required></label>
    <button>Send</button>
  </form>`;
```

**In the document** importing the package is enough; `adopt(root)` is for a shadow root. A panel popped out to another window needs `adopt(win.document)` there too: a window has its own sheets. There is no element. The container and its
heading are yours; the list is its `<ul>` or `<ol>` (one is added when there is none), and its items are ours: they are
replaced at each refused submit, so a framework must not render them. Outside the form, give the container the form's id: `data-vera-error-summary="checkout"`.

**What happens on a submit button**, or Enter in a field, which presses the form's first one:

- The platform's own validity decides. An invalid form is not sent and shows no browser bubble (`native-messages` on a
  `<vera-field>` included); the list is filled and focus moves to the container. A link focuses its field and brings
  the label or legend above it into view (under a sticky header, give those a `scroll-margin-top`).
- **The message** is the error part that `<vera-field>` shows, or any visible `[data-vera-part="error"]` the field names with
  `aria-describedby` or `aria-errormessage`; else your `setCustomValidity` text; else the browser's sentence after the field's
  label ("Email: Please fill out this field."). It is written as text, never HTML. Without `<vera-field>`, show the message beside
  the field yourself: the summary repeats errors, it does not replace them.
- **A radio group** is one entry, at its first radio that is not disabled, named by its `<legend>`.
- **After a field is fixed** the list stays as it was until the next submit, so nothing moves while someone works through it. A
  valid submit or a form reset hides it.
- **A disabled field** is not validated and not listed. **A field that is invalid and not displayed** still refuses the form, as it
  does natively: disable it while it is hidden. Development warns. One in a closed `<details>` is listed, and the link leaves it
  to the browser to open it; which browsers do was not tested. A link to a field disabled or removed since does nothing.
- A form with no submit button is summarized too when Enter sends it (one text field, as the browser's rule is). `requestSubmit()`
  from a script gets the browser's own bubble.

**`novalidate`**, on the form or `formnovalidate` on the button, means what it says: nothing is checked and the form is sent. To
check it yourself, or from a script:

```js
import { summarize } from '@vera-components/error-summary';

form.addEventListener('submit', (event) => {
  if (!summarize(form)) event.preventDefault();
});
```

**Errors from your server** go in the markup: leave out `hidden`, write the items as `<li><a href="#email">…</a></li>`, and add
`autofocus` to the container, so the browser moves focus there with no script. The links work without one too. At the next
refused submit, a server's error that still shows at its field (`aria-invalid="true"` and its error part) stays in the list.

**There is no live region**: focus moves to the summary. GOV.UK and NHS.UK focus it and also put `role="alert"` on a child of it. Which
is heard better was not tested with a screen reader; to match them, write that role yourself on a `<div>` inside the container,
around the heading and the list.

**Where it goes**: at the top of `<main>`, above the `<h1>`, as GOV.UK does. When your server sends the page with errors, start its
`<title>` with "Error: "; nothing here touches the title. For a date in three fields, mark one field, so there is one message.

**Look.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` on the container drops it and keeps the behavior.

**The look as a file.** `@vera-components/error-summary/error-summary.css`, in a `<link rel="stylesheet">` or a bundler's `import`, gives a
served page the look at its first paint, before any script. It is the look alone.

## The tag, `<vera-error-summary>`

The same as a component in one file you can read and edit, with its CSS in `static styles`. `<vera-error-summary>` is the box: serve it `hidden`, and name it by its heading.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/error-summary/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-error-summary>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/error-summary/behavior` and `@vera-components/error-summary/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

```html
<form>
  <vera-error-summary hidden aria-labelledby="refused">
    <h2 id="refused">There is a problem</h2>
    <ul></ul>
  </vera-error-summary>
  <label>Name <input name="name" required></label>
  <button>Send</button>
</form>
```

Outside the form, `for` is the form's id.

What it does comes from `@vera-components/error-summary/behavior`: this package without the look, and the tag's setup. That entry can change in a minor version while this
package is below 1.0. The tag needs `@verajs/core` and `@verajs/styles`; without the tag this package needs neither. A page that `@verajs/ssr` serves has the look with
no script; in Safari before 17.4 and Firefox before 128, which have no `@scope`, it has it once the script has run.
