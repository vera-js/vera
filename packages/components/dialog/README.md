# @vera-components/dialog

Your own `<dialog>`, with what the platform leaves to you: a look, drawers, the page held still behind it, its name, an attribute that opens it. By a mark on it, with no element around it.
The tag, `<vera-dialog>`, does the same around your `<dialog>`.

<!-- recipe -->
```js
import '@vera-components/dialog/plain';

document.body.innerHTML = `
  <button commandfor="edit" command="show-modal">Edit profile</button>
  <dialog id="edit" data-vera-dialog>
    <h2>Edit profile</h2>
    <form method="dialog">
      <label>Name <input name="name" autofocus></label>
      <button value="cancel" formnovalidate>Cancel</button>
      <button value="save">Save</button>
    </form>
  </dialog>`;
```

## On your own `<dialog>`: `@vera-components/dialog/plain`

Link `@vera-components/dialog/dialog.css` too: it is the look, the drawers and the lock of the page. The import listens once on the document. It needs no core, and nothing is set up for a dialog
before it opens.

| `<vera-dialog>` | On your own `<dialog>` |
| --- | --- |
| a `slot="trigger"` button | the platform's: `<button commandfor="its-id" command="show-modal">`, anywhere in the same root. Where the browser knows no invokers the import does it |
| `open` | `data-vera-open`: written, the dialog opens as a modal a frame later; taken off, it closes; a user's close takes it off. `"false"` is not open. Or call `showModal()` |
| `placement`, `placement-narrow` | `data-vera-placement`, `data-vera-placement-narrow`: the same words |
| `dismiss="outside"`, `dismiss="none"` | the platform's `closedby="any"`, `closedby="none"`. Where the browser does not know them the import does it |
| `dismiss="ask"` | `data-vera-dismiss="ask"`, and import `@vera-components/dialog/plain-ask` in place of `plain` |
| `nonmodal` | `data-vera-nonmodal`, and a button with `command="--vera-toggle"`; write `aria-expanded="false"` on it, and it follows from there |
| named by its first heading, described by `data-vera-part="description"`; the page locked; focus back; a handle to drag; the development checks | the same, done as it opens |
| moved while open, it stays a modal; taken out, the page scrolls again | the same |
| `data-vera-look="none"` | the same, on the `<dialog>` |
| works in any shadow root | call `adopt(root)`, from the same import, once for each root, and link `dialog.css` in it. The page's lock is a rule of the document: link it there too |

- `open` on the `<dialog>` itself is HTML's non-modal one; leave it alone.
- A dialog that is closed is drawn unseen for the frame in which `data-vera-open` is heard, by an animation of nothing in `dialog.css`. A page with `animation: none !important` opens it by a button or by `showModal()`.
- `confirm()`, below, asks with a dialog of this kind.

What this page says further down of closing, of names, of drawers and of dialogs beside the page holds for a marked `<dialog>` too.

## The tag, `<vera-dialog>`

`<vera-dialog>`: a modal dialog over your own `<dialog>`.

**Write a `<dialog>`.** Its direct child `<dialog>` is the dialog: your heading, content, form and buttons, left where
you wrote them in light DOM. The platform does the modal work: the top layer, everything outside made inert, Escape,
the first focus (put `autofocus` where it should land) and focus back to what opened it. A `<form method="dialog">`
inside closes it and sets its `returnValue`. The element adds the wiring the platform leaves to you, and renders
nothing of its own.

```js
import '@vera-components/dialog';

document.body.innerHTML = `
  <vera-dialog>
    <button slot="trigger">Edit profile</button>
    <dialog>
      <h2>Edit profile</h2>
      <form method="dialog">
        <label>Name <input name="name" autofocus></label>
        <button value="cancel" formnovalidate>Cancel</button>
        <button value="save">Save</button>
      </form>
    </dialog>
  </vera-dialog>`;
```

**Opening.** A direct child `<button slot="trigger">` opens it: the element gives it the platform's `commandfor` and
`command="show-modal"`, so where the engine has invokers it opens before any script runs; elsewhere a click opens it.
Any `<button commandfor="<the dialog's id>" command="show-modal">` on the page opens it too, but only where the engine
has invokers: without script nothing can wire a button the element was not given. The host's `open` attribute opens it
as a modal (at load too); removing it closes it.

**Added later.** A `<dialog>` that comes after the element is served, with the trigger that is there then. A trigger that comes
after its dialog is not, nor is a `<dialog>` put in another's place: put in a new `<vera-dialog>` instead.

**Bound state stays in step.** `open` goes both ways: an app that binds it sees a user's
close remove it, whether by Escape, a form, an invoker or a press outside, and the `<dialog>` fires the platform's
`close`, so the bound state can follow. An open that a `beforetoggle` listener cancels removes it too, and is not tried
again. Bind it so that a closed dialog has no `open` at all: `?open=${isOpen}` in a template, `open={isOpen ? '' : null}` in JSX, React's too.
`false` written to the element's `open` property opens it. Moving an open `<vera-dialog>` (a portal, a re-keyed list) keeps it open: it is shown as
a modal again where it lands, and the `<dialog>` fires one `close` and `toggle` pair as it does. The `<dialog>`'s own
`open` attribute is HTML's non-modal one; leave it alone, but with `nonmodal`.

**Closing.** Every user close but a form's goes through the platform's cancelable `cancel` on the `<dialog>`: Escape, an
invoker with `command="request-close"`, and a press outside. Cancel it to keep the dialog open, for a form with unsaved
changes. Two platform rules apply: a form submission closes without `cancel` (listen to `submit` too), and a second
Escape always closes, whatever `cancel` did, but with `dismiss="ask"` (below).

**A press outside** closes it only with `dismiss="outside"` (read when the element connects), and only when both the press and its release land outside
the dialog: dragging out of a text field, or using the dialog's own scrollbar, does not close it. Where the engine has
the platform's `closedby`, the element sets `closedby="any"`; elsewhere it applies the same rule itself. It does so on a
`role="alertdialog"` too: leave it off where a stray press must not answer. To be asked at every press outside and every Escape before it closes, as for
unsaved changes, use `dismiss="ask"` with `@vera-components/dialog/ask`, below, in place of listeners of your own.

**One that stays** until the page or a button ends it, such as a first step with nothing behind it: `dismiss="none"`, read at each opening, so take it off once the dialog may be left. Escape does not close it, however often, nor does a phone's back, which may leave the page instead: the browser finds nothing here to close.
Canceling `cancel` is not enough for that, by the rule above. Your script's `close()`, a form in it, the host's `open` taken off, and an invoker with `command="close"` or `"request-close"` do (the last fires `cancel` first,
which you may cancel). So it must have a button that ends it; development says so where it has none. Where the engine has `closedby`, the element sets `closedby="none"`, and gives back what you had there.

**One that asks each time:** `dismiss="ask"`, read at each opening, with its own entry imported in place of the plain one (it registers the same element, with this too):

```html
<script type="module">import '@vera-components/dialog/ask';</script>
```

Every try to leave, by Escape or by a press and release outside, fires one `cancel` on the `<dialog>` that you may cancel, the second in a row too: cancel it to stay, and say
or ask what you like; not canceled, it closes. An app that holds `open` in its own state cancels always, and changes its state. Where the browser has `CloseWatcher` and `closedby`, a phone's back is asked the same way (not tried by hand on a phone yet);
elsewhere it may leave the page. In Chromium before 134, which has no `closedby`, a question that opens with nobody having pressed on the page since the dialog opened is closed by the same Escape as the dialog.
An open popover or menu in the dialog closes first. A form, `close()`, the host's `open` and the invokers do as they do in any other, an alert dialog is asked by a press outside too, and beside the page
(`nonmodal`) Escape asks each time with the plain entry too. With the plain entry a modal goes by the rule above, a second Escape closes it, and development says so.

**Its name.** With no `aria-label` or `aria-labelledby`, the dialog is named by its first heading (or an element marked
`data-vera-part="title"`), and described by an element marked `data-vera-part="description"`. An unnamed dialog makes
development say so. An alert dialog (`role="alertdialog"` on the `<dialog>`) also needs a description and an
`autofocus` on its least destructive button, and development says when either is missing.

**Focus back.** The platform returns focus to what opened the dialog. When that is gone by the time it closes, focus goes
to the trigger.

**The page does not scroll** while a dialog is open, and the dialog's own scrolling does not chain to the page.

**Placement: a drawer.** `placement="end"`, `"start"`, `"top"` or `"bottom"` docks the dialog to that edge, full height (or
full width for top and bottom), sliding in from it. `end` and `start` follow the writing direction: right to
left, an `end` drawer is on the left and slides in from there. The slide is written for horizontal writing modes.
Default: centered. Entry fades or slides in on every engine; the exit animates where the
engine can, and is instant in Firefox. `data-vera-look="none"` on the host drops the look and keeps the scroll lock and
the placement.

**A margin of your own** moves a centered dialog: from any rule in no layer that selects it, from an inline style, or in a document from a
layer named after `vera`, which Tailwind's utilities (`mt-20`) are once your CSS states the order (`@layer theme, base, vera, components, utilities;`).
A reset in no layer (`* { margin: 0 }`) moves it too, into the corner: put it in a layer named before `vera` (`@layer reset, vera;`).
**The page's lock** behind a modal is `!important` and in no layer, so an `html { overflow-y: scroll }` of yours does not undo it.

**On a phone.** `placement-narrow="bottom"` is the placement in a window under 640 pixels wide, in CSS alone; `placement-narrow="center"` centers
it there. For another width, write `placement` from a `matchMedia` of your own.

**Beside the page.** `nonmodal` on the host (read when the element connects) opens it beside the page, which stays in use and scrolls: an inspector,
details, help. The trigger opens and closes it and has `aria-expanded`; it needs the script, since the platform has no command for this. Tab goes on into the page. Escape
closes it through `cancel`, only with the focus inside and after any menu or list open on the page, which the key closes first. A press outside does nothing: for a surface that
goes away then, use a popover. When it closes, the focus goes back only if it was inside.

- Opening moves the focus in, by `open` on the host too, also from where somebody types. To show it and leave the focus alone, serve or write the `<dialog>`'s own `open`; the host's follows.
- It is not in the top layer: put it near the end of `<body>`, out of anything with a `transform`. Its `z-index` is 50, and your own rule wins.
- On a small screen it hides a page that Tab still reaches: use the modal there.
- An alert dialog is modal all the same.

**Drag to dismiss.** `<div data-vera-part="handle"></div>` as the dialog's own child drags a drawer out over its edge. Past a quarter of its
size, or let go in a flick, it closes through `cancel`, so a listener can refuse it; else it goes back, and in a drag Escape puts it back too.
Nothing but the handle drags, and a centered dialog or an alert dialog does not. The handle is looked for once, when the element connects. Give it a close button as well: not everybody can drag.

**A drawer that can be resized** has a bar of `@vera-components/resizer` on its inner edge, which names the dialog:

```html
<vera-dialog placement="end">
  <button slot="trigger">Details</button>
  <dialog id="details" aria-label="Details" style="width:360px;min-width:240px;overflow:hidden">
    <div style="block-size:100%;overflow:auto">… <form method="dialog"><button>Close</button></form></div>
    <div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="360" aria-controls="details"
         aria-label="Details width" style="position:absolute;inset-block:0;inset-inline-start:0"></div>
  </dialog>
</vera-dialog>
```

The bar comes last, or it takes the focus as the dialog opens. A `start` drawer has `inset-inline-end:0`; a `top` or `bottom` one has a horizontal bar, and
its height is what changes. The look's own maximum is 32rem: `max-width` on the dialog is yours. With `placement-narrow`, the dragged width is inline, so the
narrow layout needs `width:100%!important` in its media query, and the bar hidden there.

**Popups above an open dialog.** A modal dialog makes everything outside it inert, including a toast or a select's list
shown on top of it. Render those inside the open `<dialog>`.

Every name is in `custom-elements.json`.

**Theming.** `<vera-dialog>`'s look reads the same `--vera-*` tokens every Vera component reads (`--vera-accent`,
`--vera-radius`, `--vera-surface`, `--vera-fg` and the rest its `custom-elements.json` lists), so one `:root` block
restyles every component on the page. Dark mode follows the page: with `color-scheme: light dark` on `:root` the
defaults switch with the system, and with no `color-scheme` they are the light ones. The look's floor is the engines
with CSS `light-dark()` (Chromium 123, Firefox 120, Safari 17.5); the behavior works below it. Before Chromium 132, Firefox 133 and Safari 26 a `<dialog>` fires no `beforetoggle` and no `toggle`: the element says them itself where it opens one,
by its trigger or the host's `open`; its `beforetoggle` comes right after the dialog is open, so nothing can cancel it. Open one through the element there: a script's own `showModal()` neither locks the page nor writes the host's `open`.

**With no look of ours.** `import '@vera-components/dialog/structure'` in place of `@vera-components/dialog` registers the same element with the keys, the focus, the page's lock, the placement and a handle's drag, and none of the look (an empty handle has no height until you give it one). Give it your own CSS, directives and motion, or link ours: `@vera-components/dialog/dialog.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. It styles the dialog once the element has run and marked its parts. Import one of the two: the first to register the tag is the one the page has. Without our look it also closes at once: to let it fade, give it `transition: opacity .2s, display .2s allow-discrete, overlay .2s allow-discrete` and `:not([open])` an `opacity: 0`. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

## A question from script

`confirm()` is the browser's `confirm()` as a dialog of the page's: it opens a `<dialog data-vera-dialog>` of its own and answers with a promise. It
is an entry of its own, so a page that does not import it carries none of it. The plain dialog is imported as well, and `dialog.css` linked, as above. On a page that has only
`<vera-dialog>` the question is one too:

```js
import '@vera-components/dialog/plain';
import { confirm } from '@vera-components/dialog/confirm';

document.querySelector('#delete').addEventListener('click', async () => {
  const sure = await confirm({
    title: 'Delete this file?',
    body: 'It cannot be restored.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (sure) remove();
});
```

- **True is the confirm button alone.** The cancel button, Escape, a press outside and the `signal` answer false.
- **`title`** is its heading and its name, **`body`** the text under it. Both are text, never markup; a line break in `body` is kept.
  For a list, a field or a third answer, write a dialog.
- **`confirmLabel`** and **`cancelLabel`** are the buttons' words, "OK" and "Cancel" without them. Say what the first one does, and give
  both in the page's language.
- **`danger: true`** is for what cannot be undone: an alert dialog, its confirm button in `--vera-danger`, the first focus on cancel, and a
  press outside leaves it open. Give it a `body`; development asks for one. Without it the first focus is on the confirm button.
- **`wait: 800`** keeps the confirm button from being pressed for that many milliseconds, for a question that may come up under a press meant for something else. The first focus is on cancel, and cancel,
  Escape and the `signal` answer at once. The time runs while the question is on the screen: from the first frame that draws it, and not in a tab in the background. Until then the button is `aria-disabled="true"`, so it can be
  reached and read, and a key pressed on it too early and held does not press it later. Anything but a number over 0 is no wait.
- **The Enter or Space that asked is no answer:** held down, it presses nothing in the dialog until it is let go and pressed again.
- **Focus** goes back to where it was at the call.
- **Two calls at once** are two dialogs, the later one over the first. Each has its own answer, and the later one is answered first.
- **`signal`**, an `AbortSignal`, closes it: when the page moves on, or the file is gone by itself. Aborted already, nothing opens. A page
  that takes the dialog out of the document by itself has no answer, so abort it instead.
- **`parent`** is where the dialog is put while it is open, `document.body` without it: an element of another window, or a shadow root. Call the plain dialog's `adopt()` with that root, or with that window's document, first.
- **On a server** the promise is rejected, as it is where neither the plain dialog nor `<vera-dialog>` is there: an answer nobody gave is not "no".
- **Look:** `[data-vera-confirm]` is the dialog, or the tag around it (`="danger"` for a dangerous one), with the parts `title`, `description`, `cancel` and
  `confirm`. In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.

## As one file you can edit

`@vera-components/dialog/kit` is `<vera-dialog>` as one readable file, `kit/vera-dialog.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/dialog/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/dialog/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-dialog>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/styles`, `@vera-components/dialog/behavior` and `@vera-components/dialog/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/dialog` or the kit file.
`./behavior` (`ASKS`, `options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
