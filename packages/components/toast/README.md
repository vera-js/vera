# @vera-components/toast

`<vera-toast>`: the region for a page's short messages. Each element child is a toast, whether the server wrote it, a
framework rendered it or `toast()` made it.

<!-- recipe -->
```js
import { toast } from '@vera-components/toast';

document.body.innerHTML = '<vera-toast label="Notifications"></vera-toast>';

toast('Draft saved');
toast('Message deleted', { action: 'Undo', onAction: () => {} });
```

```js
const upload = toast('Uploading…', { duration: Infinity });
upload.update('Uploaded', { variant: 'success' });

toast('Saving…', { until: save(), done: 'Saved', failed: (error) => `Not saved: ${error.message}` });
```

A message from the server needs no script call; it shows when the element connects:

```html
<vera-toast><div data-variant="success">Order placed</div></vera-toast>
```

- **`toast(content, options)`** takes text (written as text, never as markup) or a node. Options: `variant` (`neutral`,
  `success`, `warning`, `danger`, or a preset of yours), `duration`, `action`, `onAction`, `onClose`, `id` (a second call updates the first),
  `politeness`, `in` (the region), and `until`, `done`, `failed`. It returns `{ update, close }`. With no region on the
  page it makes one on `body`. On a server it does nothing.
- **How long:** 80 ms a character and at least 5 seconds. A toast with an action, or any control besides close, stays
  until it is answered. `data-duration` on a toast sets its own time; `duration` on the region sets it for every toast that
  asks nothing. `none` is to stay. An app's "longer messages" setting is that one attribute on the region. Put anything a user must not miss on the page as well.
- **Time stops** while a mouse or pen is over the toasts, while focus is inside them and while the tab is hidden, and
  then starts again whole. Behind a modal, a toast with a control waits; one that is only text runs.
- **`max`** (3) timed toasts show at once. The rest wait, unsaid, and come in order. Toasts that stay are not counted.
- **Said once**, politely, through `@verajs/hooks/announce`. A variant never changes that; `politeness: 'assertive'` does.
  Changed text is said, and restarts the time.
- **Keyboard:** F8 moves focus to the newest toast's first control (`hotkey` picks another key, `none` turns it off).
  Escape closes the toast holding focus and nothing else. Focus then goes to the next toast, or back where it was. A
  toast never takes focus by itself. **Limit:** a key pressed inside an `<iframe>` never reaches the page, so the hotkey
  does nothing while focus is in one.
- **The region's name** is your `aria-label` or `aria-labelledby`, else "Notifications"; `label` goes over an `aria-label`. Yours is read when the element is placed and when `label` changes; one you write later stays, and is not taken back. What the element writes on itself goes
  when it does, where it is still as it was written.
- **Frameworks:** a toast you rendered is hidden when it closes, never removed, and `toastclose` fires on it: remove it
  from your list there, and key the list. A node reused for a new message shows again.
- **Events**, on the toast and bubbling: `beforetoastclose` (cancelable) and `toastclose`, with `detail.reason`:
  `timeout`, `close`, `action`, `swipe`, `escape` or `api`.
- **Modals:** put a `<vera-toast>` inside a `<dialog>` and `toast()` uses it while that modal is open. Without one, the
  page's region shows above the modal, to read but not to press (everything outside a modal is inert).
- **A script that looks for an open menu** by `:popover-open` finds the region too: it is a `popover="manual"` while it shows a toast. Leave it out: `:popover-open:not([data-vera-toast])`.
- **Touch:** swipe a toast sideways to close it.
- **Placement:** `top-start`, `top`, `top-end`, `bottom-start`, `bottom`, `bottom-end` (default).
- **Motion:** a toast comes in with a short slide, and a closing one goes out toward its stack's own edge (right from the
  end corner, left from the start, the other way right to left, off the top or bottom edge when centered), then gives back
  its height, so the others close the gap: a bottom stack drops down, a top one falls up. `--vera-toast-duration` (.2s),
  `--vera-toast-easing` (ease) and `--vera-toast-distance` (its own width) tune it. Under reduced motion it changes at once, and so does every toast of a region with `data-vera-motion="none"` on
  it or on any ancestor in its own tree (once on `<body>` for the page; a shadow root stops it, as it stops any selector), which keeps the look and drops only the motion: it then costs what it would with no motion at all.
- **Presets of your own:** `toast.with(defaults)` returns a `toast()` with those options, and a call's own options win:
  `const saved = toast.with({ variant: 'brand', duration: 3000 })`, then `saved('Draft saved')`. Any other `variant` is
  yours, colored by one rule setting `--vera-toast-accent`: `[data-variant="brand"]{--vera-toast-accent:rebeccapurple}`.
- **Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not. `data-vera-look="none"` drops the look.
- **Round as a pill:** not `999px`, which grows with the toast, so a long one loses its first and last words outside its corners. A radius that stops at two lines:
  `[data-vera-toast] > * { border-radius: calc(1lh + .625em) }`.
- **With no look of ours.** `import '@vera-components/toast/structure'` in place of `@vera-components/toast` registers the same element with the stack and its place, the timer, the queue, the keys and what is said, and none of the look: a toast is your own box, with no ground, no edge and no motion. Give it your own CSS, directives and motion, or link ours: `@vera-components/toast/toast.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. Import one of the two: the first to register the tag is the one the page has. **What is yours then:** a ground and an edge for the toast, since it lies over the page. A size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough. A `display` of your own on a toast does not bring back one that waits or is closed.

## As one file you can edit

`@vera-components/toast/kit` is `<vera-toast>` as one readable file, `kit/vera-toast.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/toast/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/toast/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-toast>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/announce`, `@verajs/styles`, `@vera-components/toast/behavior` and `@vera-components/toast/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/toast` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
