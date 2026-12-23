---
title: With JSX
entry-id: verajsx001
status: published
position: 4
summary: Write a component's markup as JSX, compiled to templates before it ships.
---
JSX is a choice. It compiles to the same templates you would write by hand, and adds almost nothing to your files.

## Set it up with Vite

```sh
npm install -D @verajs/jsx
```

```js
// vite.config.js
import { veraJsx } from '@verajs/jsx';

export default { plugins: [veraJsx()] };
```

Files that end in `.jsx` or `.tsx` are compiled. The plugin adds the import for `html` itself.

## Write a component

```jsx
import { init, createStore, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { keyed } from '@verajs/renderer/keyed';
wire([renderer]);

const state = createStore({ n: 0 });

const Row = ({ label, onPick }) => <li onClick={onPick}>{label}</li>;

class TallyBadge extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => () => <b>picked: {String(this.count)}</b>);
  }
}
customElements.define('tally-badge', TallyBadge);

class MyApp extends HTMLElement {
  connectedCallback() {
    init(this, () => () => (
      <ul>
        {[1, 2, 3].map((i) => keyed(i, <Row label={`row ${i}`} onPick={() => state.n = i} />))}
        <tally-badge count={state.n} />
      </ul>
    ));
  }
}
customElements.define('my-app', MyApp);
```

There are two kinds of tag here:

- **`<tally-badge>`** has a dash, so it is a real element with its own state.
- **`<Row>`** has a capital, so it is a function that returns markup. It has no state and no hooks. What you write inside it arrives as `children`, an array.

## Pass a value to a component

On a tag with a dash, `count={state.n}` sets a property. A list stays a list. On an ordinary HTML tag, the same form sets an attribute, which is always text.

Names with a dash, such as `data-id` and `aria-label`, are always attributes. So are `className` and `htmlFor`, which become `class` and `for`.

## Know what differs from a template

- **Events** are written `onClick={fn}`.
- **`value` and `checked`** are written back on each draw. Add `onInput` or `onChange` to keep what someone types, or use `defaultValue` for a first value.
- **`key={id}`** goes on the root of what a list callback returns.
- **`{open && <p>Hi</p>}`** draws nothing when `open` is `false`. In a template it draws the word "false".
- **A boolean inside an array** is still drawn. Use `rows.filter(…)` before `map`.
- **`style`** takes text, never an object: ``style={`color: ${c}`}``.
- **Other attributes** keep their HTML names, such as `xlink:href`.

SVG needs nothing extra. Shapes draw wherever they land inside an `<svg>`.

## Use TypeScript

Add both lines to `tsconfig.json`.

```json
{ "compilerOptions": { "jsx": "preserve", "types": ["@verajs/jsx"] } }
```

Without `types`, every element is an error (TS7026). Event handlers on built-in elements are typed. Other props are not checked, so a misspelled one compiles.

## Use it without a build

Map three modules, load the compiler, and mark your script as `text/vera-jsx`.

```html
<script type="importmap">
{ "imports": {
    "@verajs/core":     "https://cdn.jsdelivr.net/npm/@verajs/core@0.5.3/dist/vera.min.js",
    "@verajs/renderer": "https://cdn.jsdelivr.net/npm/@verajs/renderer@0.3.6/dist/vera-renderer.min.js",
    "@verajs/jsx":      "https://cdn.jsdelivr.net/npm/@verajs/jsx@0.4.2/dist/vera-jsx-standalone.min.js"
} }
</script>
<script type="module">import '@verajs/jsx';</script>
<script type="text/vera-jsx" src="/app/main.jsx"></script>
```

- The script can also hold the code itself, in place of `src`.
- It reads JavaScript with JSX, not TypeScript.
- Two files can't import each other in a circle. The Vite plugin allows that.
- Compiled code is kept in `localStorage`. To keep nothing, add `<meta name="vera-jsx-cache" content="off">`.
