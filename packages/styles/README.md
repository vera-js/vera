# @verajs/styles

Styles for VeraJS components (<!--size:styles.gzip-->1.56 KB<!--/size:styles.gzip--> gzip): the `css` tag, and
`static styles` adopted into every component as it comes to life — constructed stylesheets in a shadow
root, `@scope`-wrapped hoisting for light DOM (in `@layer vera` in the document), in whatever window the component
lives in.

<!-- recipe -->
```js
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';

wire([renderer, styles]);
```

Once, at your app entry, alongside the renderer. From then on every component's `init()` adopts its
class's `static styles`. Forget the wiring and a component with `static styles` renders unstyled —
development says so, once.

## Your own look on our components

Keep the import that has the look, and put your CSS in a layer named after `vera`. Your rules then win, whatever their specificity, and what you do not write stays ours: the sizes, the focus ring, what a disabled or refused control shows.

```css
@layer vera, app;
@layer app {
  .toolbar button { border-color: transparent; background: none; }
}
```

- **`border-color: transparent`, not `border: 0`**: under forced colors the browser draws a border in its own color and leaves a background out, so the edge comes back there.
- **Write a border's color where you write its width.** A color of ours stays under your `border-width: 0`, and shows once a later class gives a width with no color: `border: 1px solid` and a color, not `border-width: 1px`.
- **24 × 24 CSS px at least** for what is pressed, or room around it (WCAG 2.5.8). Our looks keep to it, so write no smaller size over them.
- **No `outline: none`**, unless your rule draws another ring on `:focus-visible`.
- **Your own hover and chosen colors go in `@media (forced-colors: none)`**: there a background of yours takes the place of our `Highlight`, and our text on it stays `HighlightText`, which may not be seen on yours.
- With a `./structure` entry, which has no look, all of these are yours to write.

This is for the document. In a shadow root our CSS is in no layer: see [Cascade layers](#cascade-layers--your-css-beats-the-defaults).

## Writing styles

```js
import { init, html } from '@verajs/core';
import { css } from '@verajs/styles';

class Card extends HTMLElement {
  static styles = css`
    :host { display: block; padding: 1rem; }
    h2 { margin: 0; }
  `;
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      return () => html`<h2>Title</h2><slot></slot>`;
    });
  }
}
customElements.define('x-card', Card);
```

`css` returns `{ styleSheet, cssText }`: a constructed sheet for the engines that adopt one, and its
text for everything that cannot (a `<style>` element, a server render, jsdom). Interpolated values are
joined as text — `0` stays `0`, and `''` or `undefined` add nothing. They are CSS source, not escaped: a value
can add a declaration or a rule (`red; background: url(…)`), so interpolate constants only and put a user's value in a
custom property (`el.style.setProperty('--accent', value)`, below). Only a `</style` sequence is neutralized, where
text is written into a `<style>` element.

`static styles` takes one `css` result, a string of CSS, or an array of either. A falsy member is
skipped, so conditional styles read naturally: `static styles = [base, compact && compactSheet]`.

**Or the `styles` option**, the same values, for a component with no class of its own: `define({ tag:
'x-card', styles: css`…` }, setup)`, or `init({ host: this, styles })`. When both are given the option
wins, and `styles: null` means no styles at all (the class's are not used). A `define` tag's option is
remembered once for its tag, so it costs a component's creation nothing. (A class used both with and
without the option is re-styled, after a move into another window, with the option it remembered.)

## Shadow DOM

Constructed sheets are adopted by the shadow root, which scopes them. Plain strings become one
`<style data-vm-sheet="styles">` in the root. Re-`init` is safe: a component reconnecting reuses that
element rather than adding another, and when every style is an adopted sheet, the copy a server render
wrote (markup cannot carry a constructed sheet, so `@verajs/ssr` serializes one as a `<style>`) is
removed, so the rules are not applied twice.

A **closed** shadow root is styled too — `element.shadowRoot` is null for one, so the root `init()`
created is used.

## Light DOM — one stylesheet for both modes

With no shadow root, styles are **hoisted to the document once per component class**, wrapped in
`@scope (tag-name) { … }` so they apply only inside that component's subtree — scoping without a shadow
root, done by the platform — inside `@layer vera` (see [Cascade layers](#cascade-layers--your-css-beats-the-defaults)). A `<style>` inside the element would be wiped by the first render; hoisting
survives renders.

**Hoisted into the element's root.** A light component rendered inside someone's shadow root is styled there: its
block is adopted by that shadow root (the document's sheets stop at the boundary), once per class per root (every root of one document adopts the class's one constructed sheet), after that
root's own sheets (as in the document, where adopted sheets follow the page's), the block alone with no layer, and kept when the root's component
writes its own list again. A host that is not a Vera component and replaces its root's `adoptedStyleSheets` after its
light children render drops their styles: spread the existing list (`[...root.adoptedStyleSheets, sheet]`). A move into another document hoists it again there. A custom element moved in one
step into ANOTHER root of the same document is hoisted there too (a built-in host given to `init` is not). Server-rendered, the same
holds: `@verajs/ssr` writes the block into each declarative shadow root the component renders in, so it is styled at
first paint, as `<style data-vm-sheet="light">`; at hydration the adopted sheet replaces that served copy in the same
task, so the root is never without the block and never keeps two. A light child slotted into a shadow host is in the page's light DOM, so its block goes to the page.

**`:host` works in light DOM.** Inside that `@scope` block the scoping root is the element, so `:host`
is translated to `:scope` and `:host(.a)` to `:scope.a`. The same sheet styles the element in both
modes — which matters most for a component you installed rather than wrote, since it will use `:host`
and cannot know how you render it. Only selectors are translated: a `:host` in a value
(`content: ":host"`, `url(/x/:host.png)`) and an escaped identifier (`.md\:host`) are left as written.

**`::slotted()` has no light-DOM equivalent**, and cannot: slotted nodes are ordinary descendants there,
and matching "assigned to this slot" would mean marking your own markup. Page CSS already reaches them,
so an ordinary descendant selector does the job. Development says so if a light component's sheet uses
`::slotted()`. `:host-context()` is not translated — Firefox and WebKit never shipped it.

**On an engine with no `@scope`** (Safari before 17.4, Firefox before 128) the block is hoisted
**unscoped** rather than dropped — dropped would leave the component unstyled — so a rule
like `p { … }` applies page-wide on that engine; one that starts at `:host` stays with the component, whose tag stands there in
place of `:scope`, with the same weight. Development says so, once. Attach a shadow root, or write selectors that start at `:host` or carry the tag, to
scope them everywhere.

A subclass hoists its own copy for its own tag (it inherits the base's CSS, but `@scope (base-tag)`
does not match it), and two copies of this package on one page hoist a class once, not twice.

## Cascade layers — your CSS beats the defaults

In the document a light component's block is `@layer vera { @scope (tag-name) { … } }`, and a layered rule loses to an
unlayered one, so **any rule you write without a layer beats a component's default**, whatever its specificity:
`.title { color: teal }` overrides the component's own `.title` rule. (Before this release the scoped default won at
equal specificity.)

**With a layered framework (Tailwind v4), state the order first in your CSS**, before the framework's import:

```css
@layer theme, base, vera, components, utilities;
@import "tailwindcss";
```

The defaults then beat Tailwind's preflight (`base`) and its utilities beat the defaults. Without it, `vera` is
declared by the component's adopted sheet, which comes after every document sheet, so it comes last and outranks
`utilities`; development warns (`layer-order`) when a page holds layers and states no place for `vera`. Nothing is
inserted for you, so a Content-Security-Policy has nothing of ours to refuse.

- **Server-rendered**, `@verajs/ssr`'s `styles` opens with the same statement: serve that `<style>` first in `<head>`,
  before the framework's CSS, and there is nothing to add.
- **In a shadow root** the block is the block alone, as before: no layer, so a root's own CSS overrides a default by
  specificity.
- **Names.** A page's own layer named `theme` or `base` sorts below the defaults, and an unlayered reset (Tailwind v3's
  preflight, Bootstrap's reboot, a `* { padding: 0 }`) beats them. To keep a reset of your own below the defaults, put it in
  a layer you state first: `@layer reset, vera;`.
- **The `@vera-components` packages do the same**, with or without this module: in the document all of a component's CSS is in
  `@layer vera`, so your own CSS overrides everything of ours, a Tailwind utility too once the order above is stated. Only our
  few `!important` rules are in no layer: a layer turns importance around, and in one they would beat your own `!important`. An
  attribute package's linked `.css` file holds the same layer, so state the order before that link.
- **An old reset in no layer** (`* { margin: 0; padding: 0 }`) now wins over the components too, in the document. It takes their
  margins and paddings, and also the places of popups, dialogs and dragged parts. Put it in a layer named before `vera`:

  ```css
  @layer reset, vera;
  @layer reset { * { margin: 0; padding: 0; box-sizing: border-box } }
  ```
- **A theme of a CodeMirror editor** (`<vera-code-editor>`, `<vera-markdown-editor>`) stays in no layer, as
  CodeMirror's own does. Change what is inside the editor through the `--vera-*` tokens.

An engine without cascade layers (Chrome before 99, Firefox before 97, Safari before 15.4) ignores the whole block.

## Popped-out windows and iframes

A component works in whatever window its element is in. Styles go into **the element's own
document**, built with **that window's** stylesheet constructor; a component moved into a popped-out
window or an iframe is hoisted there too (per class, per document). A constructed sheet can only be
adopted by documents of its own window — the engine refuses — so a `css` sheet created in the opener
reaches a shadow root in another window as a `<style>` element instead. Verified on real engines in
`tests/browser/styles-realm.test.js`.

## Dynamic styles

`static styles` is adopted **once**: per element for shadow DOM, per class per document for light DOM.
Reassigning `MyComponent.styles` afterwards changes nothing, and the sheet is **shared by every
instance** — mutating it restyles all of them:

```js
a.shadowRoot.adoptedStyleSheets[0] === b.shadowRoot.adoptedStyleSheets[0]   // true
```

**What changes goes in custom properties**, which need no help from this package: `var()` resolves
against the element's inherited custom properties at computed-style time, re-resolves the moment one
changes, and custom properties inherit through the shadow boundary.

<!-- recipe -->
```js
import { init, createStore, html, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { css, styles } from '@verajs/styles';

wire([renderer, styles]);

customElements.define(
  'x-tinted',
  class extends HTMLElement {
    static styles = css`p { color: var(--accent, blue); }`;

    connectedCallback() {
      init({ host: this, shadow: 'open' }, () => {
        const state = createStore({ accent: 'blue' });
        return () => html`
          <div style="--accent: ${state.accent}">
            <p>tinted</p>
            <button @click=${() => (state.accent = 'red')}>Redden</button>
          </div>
        `;
      });
    }
  }
);

document.body.append(document.createElement('x-tinted'));
```

Clicking writes `state.accent`, which re-renders the binding, and the adopted sheet re-resolves
`var(--accent)`; the sheet itself is never touched. `el.style.setProperty('--accent', 'red')` and an
inherited value from an ancestor work the same way, on both paths. Verified in a real browser in
`tests/browser/styles-dynamic.test.js`.

## Scoped CSS in markup — `data-vd-css`

`@verajs/styles/css` is a directive: CSS written on one element, in its markup, styling that element and what is
inside it, nothing else. `:scope` is the element.

```js
import { wireDirectives } from '@verajs/directives';
import { scopedCss } from '@verajs/styles/css';

wireDirectives([scopedCss]);
```

`wireDirectives` of `@verajs/directives/core` takes it too, beside `@verajs/motion`.

```html
<article data-vd-css=":scope { padding: 1rem } h2 { margin: 0 }">
  <h2>Title</h2>
</article>
```

The directive sanitizes the text, hashes it, writes the hash back into the attribute, and delivers the rules once
per hash into the tree the element renders in (the document, or its shadow root) wrapped in
`@scope ([data-vd-css="<hash>"])`. Two elements with the same text share one sheet. The rules go a frame after the
last element using them leaves, so a keyed list that moves an element out and back in costs no restyle.

- **Parent styling.** `:wrapper` names the element's parent when the parent is a part (`data-vd-part`), and the
  element itself otherwise: `:wrapper:hover > .label { … }`. Siblings (`~`, `+` after `:wrapper`), a
  compound before it (`.card:wrapper`) and an unknown character after it are refused, and development names the
  selector (`css-refused`); the rest of the text is still delivered.
- **Names stay yours.** `@keyframes pop` becomes `vd-<hash>-pop`, and so do the `animation` references to it, so two
  blocks never clash. Name keyframes with your own words: one named by a keyword (`@keyframes none`, `ease`,
  `infinite`) is renamed too, and so is that keyword in `animation`, which changes its meaning; development says so
  (`css-keyframes-keyword`). An `@property` in the `--vd-` namespace is renamed the same way; any other registration stays
  plain and page-wide.
- **Query tokens.** `scopedCssWith({ tokens: { '--bp-wide': '80rem' } })` lets `@media (width >= var(--bp-wide))`
  resolve; an unknown token is left as written.
- **What is stripped**: `@import`, `</style`, and the script-carrying forms old engines ran (`expression(`,
  `behavior:`, `-moz-binding`, `javascript:`), outside strings and comments, to a fixed point.
- **A hash is trusted only for rules already in the tree**: ones this directive delivered, or a server's
  `<style data-vera-css="<hash>">` arriving with the page, which hydration takes over. An authored hash styles
  nothing.
- **A styled element moved into a shadow root or another document** carries its rules, and is restyled there once
  its attribute is written again (`el.setAttribute('data-vd-css', el.getAttribute('data-vd-css'))`): the directives
  engine does not restart a directive on a move across trees.
- **An engine without `@scope`** gets no rules (they would style the whole page), and development says so once.

**Rules that arrive with the page** (a server, a build step, an editor wrote each hash and its
`<style data-vera-css="<hash>">`) need no pipeline: `@verajs/styles/css-served` (`servedCss`, CDN
`dist/vera-styles-css-served.min.js`) counts the elements using them and removes them a frame after the last one
leaves. It shares the record with the full entry, so a page may load both; CSS text written there styles nothing.

The grammar and its output are shared with another engine and pinned, case by case, by
[`docs/scoped-css-spec/`](../../docs/scoped-css-spec/SPEC.md). From a CDN: `dist/vera-styles-css.min.js`.

## API

| Export | |
| --- | --- |
| `styles` | the module: `wire([renderer, styles])` |
| `css` | the tagged template — `{ styleSheet, cssText }` |
| `adoptStyles(element)` | what `styles` registers on `'init'`: adopts `element.constructor.styles` |
| `applyStyles(styles, element)` | the adoption step alone, for an element whose `init()` this package never sees |

`wire({ on: 'init', fn: adoptStyles, priority: 50 })` is the same registration as `styles`, written out
— for a priority other than the default 50.

**Take `wire` from `@verajs/core`, never from `@verajs/inserts`.** A production `.min.js` inlines the
registry into every bundle, so registering through your own copy writes to a map core never reads —
working in development and silently doing nothing in production.

**Security.** A `</style>` in CSS text is written as `<\/style>` wherever this package puts text into a
`<style>` element. No engine executes it from there, but the element's *serialization* would otherwise
carry a breakout into anything that re-parses the markup — a server round trip, a copied `innerHTML`.

Styles lived in `@verajs/core` until 0.2.0, and `css` until the lean-core rebuild; most apps do not use
`static styles`, and every app was paying for it.

## For AI assistants — and anyone who wants the whole API on one page

The repository root's [`llms.txt`](../../llms.txt) is the complete, hand-maintained API
reference for every package, written to be pasted into a model's context window: full export
tables, the buildless CDN and JSX recipes, semantics that differ from other frameworks, and the
mistakes that come up most. Its recipes are executed by the test suite, so they stay honest.
