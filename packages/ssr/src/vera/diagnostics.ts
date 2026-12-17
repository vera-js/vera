/**
 * **@verajs/ssr's diagnostics, keyed by code — every build** (2026-10-09). ssr runs in Node or a Web Worker and
 * is compiled per file with no `__DEV__`, so its words stay and each line gains its code (`report.ts` formats them),
 * as the jsx compiler's do: a server's log is read by its developer. `PROSE` is ssr's own, published as
 * `packages/ssr/diagnostics.json`. `TWINS` are facts @verajs/shared-utils already states — the renderer says them
 * in the browser — which ssr cannot import (it ships `src` with no dependencies): the SAME text under the same code,
 * held equal by `tests/ssr-shared-twins.test.mjs` on generated text, and never published here (their docs page is
 * shared-utils').
 */
type Prose = (...args: string[]) => readonly [string, string];

export const PROSE: Record<string, Prose> = {
  'ssr-selector-unsupported': (selector, why) => [
    `this DOM cannot answer the selector ${selector} — ${why}.`,
    'It matches on structure and attributes only; rather than return a wrong answer it says so.',
  ],
  'ssr-page-declined': (why) => [
    `parsePage will not parse this page: ${why}.`,
    'It parses a page with an explicit <head>, </head> and <body> and guesses at nothing a browser would infer or move; add the missing tags, or parse the page with a full DOM such as jsdom (new JSDOM(html).window.document).',
  ],
  'ssr-markup-declined': () => [
    "some of this element's markup could not be parsed, so children/querySelector do not see it — they answer emptily, or with only the part that did parse.",
    'This DOM parses markup it can reproduce exactly and declines the rest, rather than building a tree the browser would not — a mismatched or stray closing tag is the usual cause. Make the markup well-formed, or build the children with createElement/appendChild if a component needs to read them back.',
  ],
  'ssr-listener-threw': (type) => [
    `a "${type}" listener threw — the dispatch went on, as in a browser; its error follows.`,
    'The error names what went wrong. This is said once per component and event type for the life of the process.',
  ],
  'ssr-setter-threw': (tag, name, thrown) => [
    `<${tag}> refused the bound property \`.${name}\` — its setter threw ${thrown}.`,
    "The binding's value is the argument it was given; the setter's own error is this one's cause.",
  ],
  'ssr-script-hole': () => [
    'a value in a <script> is code — on a served page it runs — so a script hole is refused, except in a JSON data block (its type ends in `json`, with no character reference).',
    'Give the script a JSON type (`type="application/json"` or `application/ld+json`) for state or JSON-LD, or pass the value another way.',
  ],
  'ssr-unfinished-tag': () => [
    'a template cannot end inside a tag — the client drops an unfinished tag.',
    'Close the tag inside the template.',
  ],
  'ssr-cdata-unknown': () => [
    "a `<![CDATA[` inside an SVG or MathML element whose content is HTML (`title`, `desc`, `foreignObject`, `mtext`, …), or in a template serialized at a bare foreign depth, could end at its first `>` (as a bogus comment, once an HTML element is open) or at `]]>` (in SVG), and the two readings disagree here — so it is refused rather than guessed.",
    'Keep `>` out of the section before its `]]>`, or write the text without a CDATA section.',
  ],
  'ssr-plaintext': () => [
    'a `<plaintext>` never ends — no end tag closes it, so everything after it on the page would be its text.',
    'Remove it; to show markup as text, render it as a string inside a `<pre>`.',
  ],
  'ssr-template-in-text': () => [
    'a template cannot render inside a text-only element (`<style>`, a JSON `<script>`, `<title>`, `<textarea>`, or never-shown content: `<noscript>`, `<iframe>`) — its content is text.',
    'Render a string there; a list of strings is joined.',
  ],
  'ssr-nesting-depth': (max) => [
    `component nesting exceeded ${max} levels. A component that renders itself recurses without bound, and on a server that is a hung request — so this refuses rather than waiting for the stack to go.`,
    'If the tree is genuinely this deep it renders fine in a browser, which has no such limit; that difference is in the @verajs/ssr README.',
  ],
  'ssr-sheet-text': () => [
    'CSSStyleSheet.deleteRule needs a parsed rule list; this sheet is text.',
    'Remove the rule from the text instead, or replace the sheet.',
  ],
  'ssr-font-in-foreign': (name) => [
    `binds \`${name}\` on a <font> inside <svg> or <math>: the client builds that <font> as SVG or MathML, while the browser's parse of the served page leaves the <svg> or <math> at it (HTML's rule for a <font> with \`color\`, \`face\` or \`size\`), so the two pages' trees differ.`,
    "SVG's <font> is obsolete: style text with `fill` and `font-family`, or close the <svg> before an HTML <font>. Said once per template.",
  ],
  'ssr-markup-foreign-end': (name) => [
    `an end tag </${name}> inside <svg> or <math> closes nothing opened there. The browser closes an HTML <${name}> outside them if one is open, and leaves the <svg> or <math> with it; the server does not track HTML elements, so it cannot tell which, and a component after the tag may be left for the client to render.`,
    'Close the <svg> or <math> before the end tag, or remove the stray end tag. Said once per component.',
  ],
  'ssr-select-no-match': (binding, count) => [
    `a bound <select> ${binding} matched none of its ${count} options: the client shows none selected, and the served page shows its first.`,
    'Markup cannot say "none selected". Give every value the select can be bound to an option (`<option value="">` for no choice yet), or mark one `selected` yourself. Said once per template.',
  ],
  'ssr-styles-vary': () => [
    'hoisted different CSS than it did on an earlier render, and the new stylesheet was dropped.',
    "A tag's styles are established once per class for the life of the process, so CSS that varies per request cannot be hoisted — put the varying part in an inline style or a custom property instead.",
  ],
  'ssr-prop-refused': (tag, thrown) => [
    `<${tag}> refused a value from \`props\` — setting it threw ${thrown}.`,
    'A read-only property cannot be set; pass it as an attribute, or give the class a setter. The setter\'s own error is this one\'s cause.',
  ],
  'ssr-async-connected': (tag) => [
    `<${tag}> has an async connectedCallback or an async setup, which cannot be awaited during a synchronous render — its markup would be empty.`,
    'Use renderToStringAsync, or load data first and pass it as attributes.',
  ],
  'ssr-attribute-name': (name) => [
    `\`attributes\` cannot use ${name} as a name — a name written into the served tag may not be empty or hold whitespace, a quote, a backtick, "<", "/", "=", ">" or a control character: the rule a spread's keys follow, on the client and the server.`,
    'Give it a valid attribute name.',
  ],
  'ssr-attribute-handler': (name) => [
    `\`attributes\` cannot serve ${name} — an on… attribute runs its value as code in the browser, and a value bound into one in a template is dropped for that reason.`,
    'Write the handler in the component — a static attribute in its template, or an @event binding.',
  ],
  'ssr-option': (name, expected) => [`\`${name}\` must be ${expected}.`, 'Check the options passed to renderToString.'],
  'ssr-option-unknown': (name, options) => [
    `${name} is not an option of renderToString, so it would configure nothing.`,
    `The options are ${options}.`,
  ],
  'ssr-url-refused': (href, root) => [
    `refused ${href} — it resolves outside ${root}.`,
    'Nothing was imported. A module URL is bounded to `base`; point it at a module inside that directory.',
  ],
  'ssr-no-definition': (url) => [
    `no custom element definition found for ${url}.`,
    "Export the component's class from that module, or pass { tag }.",
  ],
  'ssr-renderer-replaced': () => [
    'the server renderer has been replaced — a renderer was wired that does not know @verajs/ssr is rendering, and every component would render empty.',
    "Import @verajs/ssr BEFORE wiring the renderer: vera's renderer then declines on the server and keeps only its shadow default. A renderer that is not vera's: guard its wiring with `isServer` from @verajs/core (`if (!isServer())`).",
  ],
  'ssr-timeout': (timeout, pendingIn, waitingOn) => [
    `was served after its ${timeout} ms \`timeout\` with a promise still pending${pendingIn ? ` in ${pendingIn}` : ''} (an async setup or connectedCallback, or a promise a frame callback returned), so the page is what had rendered by then.${waitingOn ? ` Still waiting on customElements.whenDefined for ${waitingOn}, which the server never defined.` : ''}`,
    `${waitingOn ? 'If only the browser defines it, return before that wait on the server — `if (isServer()) return;`, `isServer` from @verajs/core — so the server serves what the component shows before the wait, as the browser does first. ' : ''}Raise \`timeout\` if the wait is real, or find the promise that never settles. Said once per component for the life of the process.`,
  ],
  'ssr-named-reference-unwired': (written) => [
    `parsed ${written}, a named character reference this server reads back as written (it decodes six names itself), while a browser decodes it: what a server component reads from that markup differs from what the browser shows. The served markup is unchanged.`,
    "Wire the HTML Standard's whole table before the first render: `wire([namedReferences])`, from @verajs/ssr/named-references. A template rendered before the wire keeps the name as written. Said once per name.",
  ],
  'ssr-process-storage': () => [
    "this process has working web storage — Node 26 gives every process a sessionStorage shared by every request, and --localstorage-file adds a localStorage — and components render against the process's own globals: a `typeof sessionStorage` or `typeof localStorage` guard passes here, and a component can render one visitor's stored state into markup served to everyone.",
    'Guard per-user state with `isServer` from @verajs/core (`if (!isServer()) …`) rather than a `typeof` test of the storage. Said once per process, in every build.',
  ],
  'ssr-static-write': (prop) => [
    `this render declared itself static, so its stores are not reactive and writing ${prop} would change nothing.`,
    'Remove `static: true` from renderToString, or stop writing to the store during the render.',
  ],
  'ssr-render-threw': (tag, others, thrown) => [
    `<${tag}> threw while rendering${others} — its markup would be empty: ${thrown}.`,
    "The component's own error is this one's cause.",
  ],
};

/** The shared-utils facts, word for word — see the header. The export names are shared-utils' (the name IS the code). */
export const TWINS = {
  getterOnlyProp: (key: string) => [
    `received a bound property \`.${key}\` (or \`!${key}\`), but its class declares \`${key}\` as a getter with no setter — the value cannot be delivered and the binding is ignored.`,
    'Add a setter, or stop binding it.',
  ] as const,
  tagHole: () => [
    'an expression in tag position (`<${…}>`) cannot be a tag name — a tag name must be a tag value.',
    "Use `tag`h1`` from @verajs/renderer/tag, with that entry's `html`.",
  ] as const,
  scriptUrl: (name: string) => [
    `\`${name}\` was given a javascript: URL — refused, and the attribute removed.`,
    'A bound URL is data, and data must never become code.',
  ] as const,
  duplicateAttribute: (name: string) => [
    `writes \`${name}\` after an attribute of the same name, so it is dropped: the first one wins, as in HTML.`,
    'Write the name once: a static part and a value share one attribute (`class="a ${x}"`).',
  ] as const,
  duplicateBinding: (name: string) => [
    `writes \`${name}\` after a binding of the same name: each binding is written in order, so the last one wins.`,
    'Bind the name once, choosing its value in the expression (`title=${a ?? b}`).',
  ] as const,
  scriptProperty: (written: string) => [
    `binds \`${written}\` on a <script>, which takes no property binding (its content is code) — refused, a JSON data block's too.`,
    'Bind its attribute instead (`?async=${…}`, `type=${…}`, `nonce=${…}`); for data, a text hole in a JSON block, `<script type="application/json">${data}</script>`, escaped as JSON; for code, load a module.',
  ] as const,
  attributeNameRefused: (written: string) => [
    `the attribute \`${written}\` starts with "=", which the HTML parser accepts as a name but no browser can set, so its value is refused.`,
    'Remove the stray "=" before the name.',
  ] as const,
  nameExpression: (written: string, given: string) => [
    `an attribute name cannot be an expression — \`${written}\` is read by the parser before any value exists.`,
    `A name known only at runtime is a spread: \`\${spread({ [\`${written}\`]: ${given} })}\` (from @verajs/renderer/spread).`,
  ] as const,
  forgedTemplate: () => [
    'is shaped like a template but was not made by html`` — rendered as text.',
    'A template from data (JSON, or html([markup])) is never markup; for trusted markup, bind it: <div .innerHTML=${markup}>.',
  ] as const,
};
