# @verajs/lite

## 0.1.4

### Patch Changes

- 1b71a77: A name written twice in one tag, a static among them: the first one wins, as in HTML (compared by ASCII case, so `onClick` is `onclick`). A binding written after a static of its name (`class="a" class=${x}`) or `onClick=${fn}` after a static `onclick="…"` no longer applies, and a static after a binding of its name is dropped, on the client and the server alike. Before this, the binding replaced the static on the client while a later static stayed, so a template could render differently from how it is written. Two bindings of one name still both write, in order, so the last wins, as before; development now names it (`duplicate-binding`). Development names each dropped attribute (`duplicate-attribute`); lite renders no differently and names the same repeats. Put a static part and a value in one attribute instead: `class="a ${x}"`.
- cecf761: In development, lite refuses a binding inside an SVG or MathML `<title>` or `<style>` beside an element there (`foreign-raw-text`), as core's renderer does: lite used to render a template core refuses. Both now run one shared check. In development the check no longer refuses a binding after a self-closed `<style/>` or `<title/>` inside SVG, which the browser reads as an empty element. Production bundles are unchanged.
- 641edd4: A bound value no longer reaches a `<meta>`'s instruction. An `http-equiv` makes a `<meta>` an instruction to the browser,
  and its `content` is then the instruction: a refresh's `0;url=…` navigates with no click. A bound `http-equiv`
  (`.httpEquiv`) is refused, and so is a bound `content` on a `<meta>` whose tag has an `http-equiv`, written before or after
  it, in any case. The renderer and `spread` ignore the binding, `@verajs/lite` and `@verajs/static` do not write it, and
  `@verajs/ssr` never serves it, from a template or a spread; development names it `meta-instruction`. The directives pack
  already refuses the same. `@verajs/lite` refuses a little more, to stay small: any `.`/`!` binding on a `<meta>`, any bound
  attribute on one with an `http-equiv`, and a bound `http-equiv` on any element; its bundle is a few bytes smaller, not larger. `<meta name="description" content=${…}>` still binds, and an instruction written in the template
  is the author's own. What this takes away: a refresh target computed in a template. Redirect from the server, or navigate
  from code.
- 7d37d42: A value in an attribute whose name starts with `=` (tag soup such as `<p =x=${value}>`) is now refused with a code,
  `static-hole` in static and `tier-hole-position` in lite, as other unplaceable holes are. Until now every browser
  threw an uncoded `InvalidCharacterError` there: browsers do not accept such a name back through `setAttribute`.

## 0.1.3

### Patch Changes

- 2bfc82c: Development only: two warnings name the fix that works today. `lists-unwired` says to key each row (`keyed(key, row)`, or `key={id}` in JSX) or to map a plain copy, and names automatic lists as experimental. `srcdoc-attribute` also names the JSX and TSX spellings of the property binding. Production bundles are unchanged.

## 0.1.2

### Patch Changes

- 4dce381: A bound `href` on a `<base>` is refused, as a bound `<script>` URL is: every relative and path-absolute URL after a
  `<base>` resolves against it, a module script's `src="/assets/app.js"` included, so a value there chooses where the
  page's code loads from (measured in Chromium, Firefox and WebKit, served and client-rendered). The renderer and `spread`
  ignore the binding, `@verajs/lite` and `@verajs/static` do not write it, and `@verajs/ssr` never serves it; development
  names it `base-href`. A `<base href>` written in the template is the author's own and untouched, and `<base target>`
  still binds. What this takes away: a base computed per request in a template. Write the base for each deployment, or
  give `@verajs/router` its prefix with its `base` option (`router({ base: '/app' })`).
- 41113e5: The client's template scanners read whitespace as HTML does: tab, line feed, form feed, carriage return and space, and
  nothing else, as `@verajs/ssr` does. U+000B, U+00A0 and JavaScript's other non-HTML spaces are part of a name or an
  unquoted value to a browser. Development now refuses a hole one of them joins to an attribute name
  (`name-expression`), as the server does, and the scanners read tag and attribute names where a browser ends them.
- 85f12ac: A `<script>` no longer takes a property binding. Its properties include its code (`.textContent`, `.innerHTML`,
  `.innerText`, `.text`, `.outerHTML`, `.outerText`), so `.name=${…}`, `!name=${…}` and a `.`/`!` spread key on a script —
  a JSON data block's included — are now refused: the renderer and `spread` ignore the binding, `@verajs/lite` writes
  nothing, and `@verajs/ssr` no longer serves `.textContent` or `.innerHTML` there (it served no other property on a
  script already). Development says so (`script-property`), and the server says so once in every build. This changes what
  such a template does: a bound `.textContent` used to write the value, and a page the server rendered ran it. Every
  script property has an attribute form: bind `?async=${…}`, `?defer=${…}`, `type=${…}`, `nonce=${…}` instead. To hand
  data to the client, write a text hole in a JSON data block, `<script type="application/json">${data}</script>`, which
  escapes `<` as `\u003c` (JSON reads it back unchanged). An object kept on the script element itself, or a customized
  built-in script's own property (`<script is="…">`), has no binding any more; for code, load a module.
- 044fb04: A `<script>`'s URL can no longer be bound. `src` (and an SVG script's `href` or `xlink:href`) chooses the code the
  script runs, so `<script src=${url}>`, `.src=${url}` and a spread `src` key on a script are now refused: the renderer
  and `spread` ignore the binding, and `@verajs/lite`, `@verajs/static` and `@verajs/ssr` never write the attribute.
  Development says so (`script-source`). This changes what such a template does: it used to write the URL, and a page
  the server rendered ran that script on load (as WebKit does on the client for an SVG script). Write the URL into the
  template, where it is the author's own (`<script src="/app.js">`), or load the module with `import()`. A written `src`
  beside a spread one stays.

## 0.1.1

### Patch Changes

- 71b9d17: `isServer` is now a function, `isServer()`, read when it is called. As a constant computed when core loaded, it answered
  `false` for the whole process whenever core was imported before `@verajs/ssr`, so per-user state guarded by it was
  rendered into server markup. **Code written as `if (!isServer) …` must become `if (!isServer()) …`**: a function is
  always truthy, so the old spelling no longer throws, it silently takes the server branch everywhere, in the browser
  too. TypeScript (strict, 6.0.3) reports `if (isServer)`, `isServer ? … : …` and `isServer && …` as TS2774, but not
  `if (!isServer)`, the guard's usual spelling: search for `isServer` not followed by `(` (`grep -rnE 'isServer($|[^(])'`).
  `@verajs/lite` gains the same `isServer()`, so a component guarding per-user state runs unchanged on either tier.

## 0.1.0

### Minor Changes

- 922e014: New package `@verajs/lite`: `define`, `signal` and the `html`, `svg` and `mathml` tags, with a renderer built in and
  nothing to wire. A render patches values in place (events, properties, live and boolean bindings, nested templates,
  unkeyed lists and any iterable). It is reactive, shares `@verajs/core`'s refusals and development warnings in core's
  words, and runs on `@verajs/core` after changing the import and wiring a renderer. The HTML parser judges each template
  once, so a value it would move or drop is refused. The text of `<title>`, `<textarea>` and `<style>`, and a JSON data
  block, take a value as text. Lite components render on the server through `@verajs/ssr`. It runs core's applicable
  test suites in every build.
