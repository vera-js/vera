# @vera-components/tabs

`<vera-tabs>`: tabs over your own buttons and panels.

**Write buttons and sections.** A direct child marked `slot="tabs"` holds the tab `<button>`s; the host's other
children are the panels. Before the script runs it is buttons and sections (serve the inactive panels with `hidden`).
After it, the element sets the roles, the ids and the `aria-*` wiring, makes the tabs one tab stop moved by the arrow
keys (Home and End too), and shows one panel. It renders nothing of its own and never moves your nodes.

<!-- recipe -->
```js
import '@vera-components/tabs';

document.body.innerHTML = `
  <vera-tabs>
    <div slot="tabs">
      <button type="button" value="overview">Overview</button>
      <button type="button" value="specs">Specs</button>
    </div>
    <section data-value="overview">The overview.</section>
    <section data-value="specs" hidden>The specs.</section>
  </vera-tabs>`;
```

**Pairing.** A panel is found by key: its `data-value` matching a tab's `value`, or the id a tab's `aria-controls`
names. With no keys, panels pair with tabs in order, skipping headings, and a pair stays together when others come or
go. A tab without `value` is keyed by its position. A panel elsewhere on the page, named by a tab's `aria-controls`, is yours to
show and hide, at `tabchange`.

**Selecting.** A press, or an arrow key (with `activation="manual"`, arrows only move focus and Enter or Space
selects), fires `beforetabchange`, cancelable, then `tabchange`, both bubbling, with
`detail: { value, previous, reason }`. They are not `change`, which a form control inside a panel already fires through
the host. Writing `value` (the attribute or the property) selects that tab and fires nothing. If the selected tab is
disabled or taken out later, the first enabled tab takes over and `tabchange` says `reason: 'disabled'`. A natively `disabled` tab
is skipped by the arrows; an `aria-disabled="true"` tab stays reachable and cannot be chosen.

**Added later.** The list, its tabs and the panels may come after the element, and the page may put another list in the
first one's place: the selected `value` stays selected where the new list has it, and
is otherwise a tab taken out.

**Find in page.** Inactive panels are `hidden="until-found"` where the engine has it, so the browser's find reaches
their text, reveals the panel, and the element selects its tab (`reason: 'find'`, not cancelable: the browser has
already shown it). `findable="false"` hides them fully, written with the markup or later. It is the word "false", as a property too (`el.findable = 'false'`): without the attribute they can be found. A page rule giving hidden elements `display: none` blocks
this, and development says so.

**The shown panel alone** has `role="tabpanel"` and its tab's name: a closed one with them would be an empty tab panel to a screen reader. Style a
panel by its `data-value`.

**A panel takes focus** when it holds nothing Tab stops on (`tabindex="0"`; a disabled control or one
with `tabindex="-1"` does not count), so a keyboard user reaches its text. Once you put a control in the shown panel, the
panel is no Tab stop any more; while it has the focus itself, that waits until the focus leaves it. The other way is not watched: a shown panel whose
last control you take out becomes a Tab stop when it is next shown. Give one that loses its controls while it shows a `tabindex="0"` of your own.

**The indicator** under the selected tab is the tablist's own `::after`, anchored to that tab with CSS anchor
positioning: it follows a tab's resize with no measurement, and slides from tab to tab in every engine
(not under reduced motion). Without anchor positioning and `anchor-scope` both, the selected tab draws its own
underline and nothing slides. Your own rules for that `::after` restyle it, and it still slides; `content: none` takes it away. `orientation="vertical"` makes the tablist a column and
runs the rule and the indicator down its inline-start side, the labels aligned to it. `data-vera-look="none"` on the host drops the look.

**Your rules win.** In a document a rule of yours in no layer wins, a `:where()` one too, except over an `!important` of ours. In a shadow root it wins by specificity, so a `:where()` one does not.

Every name is in `custom-elements.json`.

**With no look of ours.** `import '@vera-components/tabs/structure'` in place of `@vera-components/tabs` registers the same element with the keys, the roles and the panels, and none of the look. Give it your own CSS, directives and motion, or link ours: `@vera-components/tabs/tabs.css`. A `<link>` in the document does not reach into a shadow root: put one in the root. It styles the tabs once the element has run and marked its parts. Import one of the two: the first to register the tag is the one the page has. A `display` of your own on something the element hides shows it: add `:not([hidden])`. **What is yours then:** a size to press: with a reset and no padding of yours a button is as small as its text, and WCAG asks for 24 × 24 CSS px, or room around it. An edge under forced colors, which draw a border and not a background: `border: 1px solid transparent` is enough.

**With directives**, bind `value` (`data-vd-bind-value="tab"`), and none of what the element writes itself: `aria-selected`, `hidden`, `tabindex`. Two writers of one attribute take turns, and the element's is right again at the next choice.

**Theming.** `<vera-tabs>`'s look reads the same `--vera-*` tokens every Vera component reads (`--vera-accent`,
`--vera-radius`, `--vera-surface`, `--vera-fg` and the rest its `custom-elements.json` lists), so one `:root` block
restyles every component on the page. Dark mode follows the page: with `color-scheme: light dark` on `:root` the
defaults switch with the system, and with no `color-scheme` they are the light ones. The look's floor is the engines
with CSS `light-dark()` (Chromium 123, Firefox 120, Safari 17.5); the behavior works below it.

## As one file you can edit

`@vera-components/tabs/kit` is `<vera-tabs>` as one readable file, `kit/vera-tabs.js`: a class with its CSS in `static styles`, and what it does imported from
`@vera-components/tabs/behavior`. Import it as it is, or copy it into your project and change it there.

```js
// wiring.js
import { wire } from '@verajs/core';
import { styles } from '@verajs/styles';

wire([styles]);
```

```js
import './wiring.js';
import '@vera-components/tabs/kit';
```

The `wire` line is in a file of its own, imported first: imports run before the lines under them, and a `<vera-tabs>` that is in the
page's HTML already would be there without its look.

**What the page loads for it** is in the file, as `static dependencies`: the packages that have to be on the page for the tag once it is
published, not what npm installs. `static hydrationOptional = true` beside it means that a tag a server drew needs no script at all, not even this file. It speaks for the tag
alone: a script or a directive of your own that uses the element still needs the element's script.

**With no build**, the page's import map names all that is imported here, or the browser stops with "Failed to resolve module specifier":
`@verajs/core`, `@verajs/hooks/roving-focus`, `@verajs/styles`, `@vera-components/tabs/behavior` and `@vera-components/tabs/kit`.

**A reset of your own that is in no cascade layer** (Tailwind 3's is one) takes its part of this look away. Put it in one, and state the order first:
`@layer reset, vera;`. Tailwind 4 has its own in a layer.

A page that loads the file and does not wire `styles` shows the component without its look, and only the development build says so.

It needs `@verajs/styles`, an optional peer that nothing else here needs. A page has one of the two: `@vera-components/tabs` or the kit file.
`./behavior` (`options`, `setup`) registers nothing and has no look; what it exports can change in a minor version while this package is below 1.0.
