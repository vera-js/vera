/**
 * **Every refusal this package can record, keyed by its code — DEVELOPMENT ONLY.**
 *
 * Two problems, one answer.
 *
 * The first is bytes. `reject()` has always discarded prose in production
 * (`message: __DEV__ ? message : ''`), but the fold happened INSIDE the function, so every caller
 * still built its string and all of them shipped — measured at 1,030 B gzipped, about 3% of the
 * package, for text thrown away microseconds later. Every other package in the tree guards at the
 * call site instead; this one did not. Here the prose lives behind a lookup that only development
 * performs, so the module goes unreferenced when `__DEV__` folds and rollup drops it whole.
 *
 * The second is that a scatter of string literals cannot be READ BY ANYTHING. As one table the
 * codes become a manifest: `tests/diagnostics-table.test.mjs` can insist every code raised in the
 * source has an entry and every entry is actually raised, so an orphan or a typo is a gate failure
 * rather than something nobody notices. It also generates `diagnostics.json`, which is how a code
 * turns into a docs page and how **Vera Studio** shows a full sentence for a rejection while
 * running a production bundle — Studio's author is a developer, and production there is not the
 * end-user context the fold assumes.
 *
 * That manifest earned itself immediately: `every-not-object` and `swipe-not-object` were each
 * doing two different jobs — *the attribute is not an object* and *one ENTRY's value is not an
 * object* — which no reader of either call site would notice and which would have made one docs
 * page and one inspector row wrong for both. They are now four codes.
 *
 * **A third party keeps writing its own prose**: `ctx.reject(code, 'message', 'fix')` passes text
 * through verbatim, because their codes are not in this table and their bytes are not ours to
 * fold. The array form, `ctx.reject(code, [args])`, is what asks this table.
 */
/**
 * Entries are the shared `Prose` (one type for every package's table). Their parameters are typed `string` because
 * that is how they READ, and the sentence is what this file is for. The call path accepts `readonly unknown[]` and
 * casts here: an argument reaches a template literal, which stringifies a number or a null exactly as the console would
 * print it, so demanding `String(...)` at forty call sites would buy nothing but noise.
 */
import type { Prose } from '@verajs/shared-utils';

/**
 * The PARSER's refusals, which arrive differently from every other code here.
 *
 * `parse.ts` throws a `ValueError` carrying its own code and its own already-precise sentence
 * (*"an object entry needs key: value, at 14"*), and the engine converts that to a rejection under
 * the parser's code — so the words are composed at throw time and the table's job is only to frame
 * them. One shared entry rather than thirteen copies of the same wrapper: they differ in what went
 * wrong, and the parser is what knows that.
 */
const parseFailure: Prose = (raw, detail) => [
  `could not parse "${raw}"${detail ? `: ${detail}` : ''}.`,
  'Check the attribute value against the syntax for this directive.',
];

export const PROSE: Record<string, Prose> = {
  /* ── the kernel (`@verajs/directives/core`) ── */
  'kernel-twice': () => [
    'a second kernel is on this page. Each holds its own registry, so a directive wired into one never activates through the other.',
    'Load the kernel once: a one-tag standalone OR the modular files, not both, and one copy of @verajs/directives.',
  ],
  'pack-needs-reactivity': (pack) => [
    `${pack} was wired into the kernel with no engine layer to run it, so its markup does nothing.`,
    `Wire it beside the engine layer: wireDirectives([reactivity, ${pack}]).`,
  ],
  'kernel-namespace-refused': (name) => [
    `namespace('${name}') was refused: it must be called before anything is wired, with lowercase letters, digits and inner dashes, and no 'vd' segment.`,
    'Call namespace() first, then wireDirectives().',
  ],
  'kernel-observe-not-root': (given) => [
    `observe() was given ${given}, not a root.`,
    'Pass a Document or a ShadowRoot. An Element is the usual slip: it answers querySelectorAll like a root and MutationObserver accepts it, so only its node type tells them apart.',
  ],
  'kernel-wire-not-wirable': (given) => [`wireDirectives() was given ${given}.`, 'Pass a directive ({ name, init }), a connector function, or an array of either.'],
  'kernel-wire-no-name': (given) => [`wireDirectives() was given an object whose name is ${given}.`, 'A directive needs a non-empty name: the data-vd-<name> suffix it claims.'],
  'kernel-wire-no-init': (name, given) => [`wireDirectives() was given "${name}", whose init is ${given}.`, 'A directive needs an init(element, value).'],
  'kernel-name-taken': (name) => [`data-vd-${name} is already claimed by another directive; the incumbent keeps it.`, 'Wire one directive per name. Re-wiring the same descriptor is a no-op.'],
  'kernel-seam-taken': (name) => [`the seam "${name}" is already held; a second layer cannot take it.`, 'Two layers claim one seam: wire only one of them.'],
  'kernel-seam-not-callable': (name) => [`the seam "${name}" must be a function.`, 'Contribute a function for this seam.'],
  'wire-directive-name': () => [
    'a directive needs a `name` string or a { match } family.',
    "Name it: { name: 'tooltip', … }, or match a family: { name: { match: (attr) => …, pattern: 'tip-*' }, … }.",
  ],
  'wire-directive-value': (given: string, kernel?: string) => [
    `\`value\` must be literal | expression | object | none — got ${given}.`,
    kernel
      ? `"${kernel}" has an \`init\`, so it is a directive of @verajs/directives/core, as motion's are: wire it with that entry's wireDirectives.`
      : "It says what apply() receives: 'literal' the attribute's text, 'object' a parsed { … }, 'expression' its evaluated value, 'none' nothing.",
  ],
  'prose-duplicate': (code) => [
    `"${code}" already has its text — this engine's own, or a pack registered earlier — so this registration's is ignored.`,
    "Give a pack's codes a prefix of its own: a code reads one way everywhere.",
  ],
  'core-protocol': () => [
    'this @verajs/core and @verajs/directives are from different releases — directives keep their own store machinery, so a directive write will not wake a component.',
    'Update both together.',
  ],
  'array-not-literal': parseFailure,
  'value-bad': parseFailure,
  'number-bad': parseFailure,
  'object-bad-key': parseFailure,
  'object-duplicate-key': parseFailure,
  /** The shared grammar's key-parse refusal of `__proto__`/`constructor`/`prototype`; the expression
   *  tier's own spelling of the same rule is `name-forbidden` below. */
  'object-forbidden-key': parseFailure,
  'object-missing-colon': parseFailure,
  'object-unterminated': parseFailure,
  'path-bad': parseFailure,
  'string-unterminated': parseFailure,
  'value-empty': parseFailure,
  'value-too-deep': parseFailure,
  'value-too-long': parseFailure,
  'value-trailing': parseFailure,
  'value-unexpected': parseFailure,
  /** The expressions tier's own vocabulary, thrown and converted by the same route. */
  'array-unterminated': parseFailure,
  'call-unterminated': parseFailure,
  'expr-empty': parseFailure,
  'expr-too-deep': parseFailure,
  'expr-trailing': parseFailure,
  'expr-unclosed-paren': parseFailure,
  'expr-unexpected': parseFailure,
  'name-forbidden': parseFailure,
  'nullish-mixed': parseFailure,
  'strict-spelling': parseFailure,
  'ternary-missing-colon': parseFailure,
  'untrusted-not-wired': () => [`data-vd-untrusted is on this element, but the untrusted pack is not wired, so nothing under it is refused.`, `Wire the untrusted pack (@verajs/directives/untrusted) before activation: wireDirectives([untrusted, ...]).`],
  'bind-allow-dropped': (feature: string) => [`"${feature}" was removed from a bound allow: a device feature passes only when the iframe's own data-vd-allow-devices names it.`, `Write data-vd-allow-devices="${feature}" on the iframe in markup if the embed should have it.`],
  'bind-refused-target': (target: string) => [`"${target}" is not bindable — it is a navigation/script sink, an instruction to the browser, an animation's value, a directive's attribute, or has its own directive.`, `Use the class/style directives, write it in markup, or bind it in a component's template.`],
  'class-not-object': () => [`data-vd-class takes a braced object of name: expression.`, `Write data-vd-class="{ active: open }".`],
  'copy-refused': () => [`the clipboard write was refused.`, 'The page lacks clipboard permission, or the copy ran outside a user gesture: run it from a click handler.'],
  'copy-unavailable': () => [`the Clipboard API is unavailable here.`, 'The Clipboard API needs a secure context (https or localhost) and a browser that offers it.'],
  'directive-threw': (detail: string) => [`the directive threw: ${detail}`, 'The element keeps what it had; the expression, or the handler it runs, is what to fix.'],
  'doc-class-not-object': () => [`data-vd-doc-class takes a braced object.`, `Write data-vd-doc-class="{ dark: theme == 'dark' }".`],
  'every-bad-interval': (key: string) => [`"${key}" is not a positive whole number of milliseconds.`, `Write the interval as a whole number of milliseconds, like data-vd-every="{ 1000: { tick: tick + 1 } }".`],
  'every-entry-not-object': (ms: string) => [`the value for ${ms} must be a braced assignments object.`, `Write { ${ms}: { key: value } }.`],
  'every-not-object': () => [`data-vd-every takes { interval: { assignments } }.`, `Write data-vd-every="{ 1000: { tick: tick + 1 } }".`],
  'fetch-auto-send': (trigger: string, method: string) => [
    `on: '${trigger}' with ${method} would send with nobody acting, and such a fetch may only read (GET or HEAD).`,
    'Trigger it by a click or a submit, or allow it in the wiring: remote({ allowAutoSend: (url) => … }).',
  ],
  'fetch-auto-send-threw': (message: string) => [
    `the allowAutoSend rule given to remote() threw, so nothing is sent: ${message}`,
    'Answer true to allow the request and anything else to refuse it.',
  ],
  'fetch-bad-cache': (given: string) => [`cache: ${given} is not a positive number of seconds.`, `Write cache: 60 for a minute, or leave it off.`],
  'fetch-bad-debounce': (given: string) => [`debounce: ${given} is not a positive number of milliseconds.`, `Write debounce: 300, or leave it off.`],
  'fetch-bad-every': (given: string) => [`every: '${given}' is not a list of waits, so this asks only on its trigger.`, "Write whole numbers with ms, s, m or h, separated by spaces: every: '30s 2m 5m'."],
  'fetch-bad-idle': (given: string) => [`idle: '${given}' is not a wait, so polling stops after 15 minutes without input.`, "Write a whole number with ms, s, m or h: idle: '5m'."],
  'fetch-poll-method': (method: string) => [`every polls a GET, and this is a ${method}, so it asks only on its trigger: each tick would send it again.`, 'Poll an address that only reads, and send the change on its own trigger.'],
  'fetch-failed': (url: string, status: string) => [`${url} answered ${status}.`, 'Check the URL and what the server answers for it; the element keeps what it had.'],
  'fetch-foreign-markup': () => [`a cross-origin response may only be JSON — markup is never swapped from another origin.`, `Return application/json, or serve the fragment from this origin.`],
  'fetch-json-not-object': () => [`a JSON response must be an object of state keys.`, `Return a JSON object, like { "items": [] }: its keys are the state keys it writes.`],
  'fetch-not-html': (type: string) => [
    `the answer has ${type ? `the content-type ${type}` : 'no content-type'}, so it is neither HTML to swap in nor JSON to patch state with.`,
    'Answer a fragment with content-type: text/html, data with content-type: application/json, or status 204 where there is nothing to show.',
  ],
  'fetch-not-object': () => ['data-vd-fetch takes a braced object.', `Write data-vd-fetch="{ url: '/path', on: 'click' }".`],
  'fetch-place-unknown': (detail: string) => [`place: "${detail}" is not a placement.`, `Use 'append', 'prepend', or omit it for replace.`],
  'fetch-target-missing': (detail: string) => [`"${detail}" matched no element to swap into.`, 'Check the target selector, or add the element it names.'],
  'fetch-threw': (detail: string) => [`the fetch threw: ${detail}`, 'The request did not complete — check the URL, the network, and what the response handling expects.'],
  'fetch-redirect-refused': (detail: string) => [`"${detail}" answered with a redirect, refused because remote({ headers }) is set.`, 'Headers the page sends would reach wherever it redirects. Point the request at the final address, or opt in with remote({ redirects: true }).'],
  'each-bad-value': (name: string) => ['data-vd-each names a list and, after "as", its item; data-vd-each-key starts with that item, and data-vd-each-index is another plain name.', `Write data-vd-each="todos as ${name}" data-vd-each-key="${name}.id".`],
  'each-item-gone': (source: string) => [`this row's item is no longer in "${source}", so nothing was written.`, 'Rows stay on the page while the list is null: write [] to take them away.'],
  'each-key': (key: string) => [`the key "${key}" is missing, no text or number, or an item before this one has it: its row is taken by its place.`, 'Give every item a key of its own, such as an id.'],
  'each-not-list': (source: string) => [`"${source}" is not a list, so nothing is drawn.`, 'Write a list to it: [] for no rows, null while there is none yet.'],
  'each-pattern': () => ['data-vd-each goes on a <template> that holds exactly one element.', 'Write <template data-vd-each="todos as todo"><li>…</li></template>; put several elements in one.'],
  'each-with-list': () => ['data-vd-list is on the parent of this data-vd-each, and both would order the same elements.', 'Use one of them: sort or filter the list itself, or let data-vd-list work on elements that are written out.'],
  'fetch-url-refused': (detail: string) => [`"${detail}" is not a URL this page may request.`, `It must be http(s) and same-origin, unless the origin is in remote({ allowedOrigins }).`],
  'focus-trap-empty': () => [`nothing focusable to trap.`, `Add a focusable child, or remove the trap.`],
  'handler-not-object': () => [`an on-* value is a braced assignments object.`, `Write data-vd-on-click="{ open: !open }".`],
  'key-not-writable': (key: string) => [`"${key}" can't be written: something on the way to it is missing, or is no plain object or list.`, `Declare every object on the path in \`data-vd-state\`, such as \`{ cart: { total: 0 } }\` for \`cart.total\`.`],
  'loader-failed': (suffix: string, src: string) => [
    `the loader claimed "${suffix}" but its import${src ? ` of ${src}` : ''} failed — the error follows.`,
    'Check that the file is at that address and loads on its own (open it directly).',
  ],
  'loader-loaded-nothing': (suffix: string) => [`a module loaded for "${suffix}" but registered nothing by that name.`, `The module must call wireDirectives with a matching directive.`],
  'no-carrier': (key: string) => [`a write to "${key}" found no data-vd-state ancestor.`, `Add one, or use an @page key.`],
  'origin-not-url': (detail: string) => [`allowedOrigins entry ${detail} is not a url; ignoring it.`, `Write the full origin, for example "https://api.example".`],
  'persist-overlap': (key: string) => [`"${key}" overlaps another entry in the same persist list, so it is not persisted.`, `Persist the whole object or its parts, not both.`],
  'persist-unavailable': () => [`storage is unavailable — running live-only.`, 'Storage is blocked here (a private window, or a storage policy); state still works, and is not kept between visits.'],
  'query-no-keys': () => [`data-vd-query needs one or more state keys.`, `Write data-vd-query="q tag page".`],
  'list-bad-selector': (selector: string) => [`"${selector}" is not a selector.`, `Write a CSS selector, like '.card'.`],
  'list-not-object': () => ['data-vd-list takes a braced object.', `Write data-vd-list="{ items: '.card', search: 'q' }".`],
  'stream-foreign-markup': () => [`a cross-origin stream may only push JSON — markup is never swapped from another origin.`, `Push application/json-shaped messages, or serve the stream from this origin.`],
  'stream-json-not-object': () => [`a JSON message must be an object of state keys.`, `Push a JSON object, like { "count": 3 }: its keys are the state keys it writes.`],
  'stream-not-object': () => ['data-vd-stream takes a braced object.', `Write data-vd-stream="{ url: '/live', status: 'link' }".`],
  'stream-queue-full': (cap: string) => [`the socket has been down for ${cap} queued messages — the oldest was dropped.`, `State sync keeps the newest; if every message matters, gate writes on the status key.`],
  'stream-socket-markup': () => [`a WebSocket pushed markup, refused: a socket's messages patch state unless the page opts in.`, `Push JSON state patches, or opt in with remote({ socketMarkup: true }) when this page's ws endpoint is yours end to end.`],
  'stream-socket-send': () => [`send on a WebSocket is refused: a socket's writes stay on the page unless the page opts in.`, `Send with data-vd-fetch on a click or a submit, or opt in with remote({ socketSend: true }).`],
  'stream-sse-send': () => [`an http(s) stream is receive-only — SSE has no client channel.`, `Send with data-vd-fetch, or use a ws:// url and the same send key.`],
  'stream-target-missing': (detail: string) => [`"${detail}" matched no element to swap into.`, 'Check the target selector, or add the element it names.'],
  'stream-unavailable': (api: string) => [`${api} is unavailable here, so the stream never opened.`, 'This environment lacks it; use data-vd-fetch on a timer where a stream cannot open.'],
  'stream-url-refused': (detail: string) => [`"${detail}" is not a URL this page may stream from.`, `It must be http(s) or ws(s) and same-origin, unless the origin is in remote({ allowedOrigins }).`],
  'scroll-to-missing': () => [`the scroll target matched nothing.`, 'Check the selector, or add the element it names.'],
  'scroll-progress-bad-source': (given) => [
    `"${given}" is not something scroll-progress can measure.`,
    'Leave it off for this element\u2019s own travel, or write "document" for the whole page.',
  ],
  'elect-no-id': () => [`this section has no id, so the election has nothing to name.`, `Give the element an id — the state key holds the active id.`],
  'sensor-unknown-suffix': (flag: string, sensor: string, known: string) => [`:${flag} is not a ${sensor} suffix — the key would silently include it.`, `The ${sensor} suffixes are: ${known}.`],
  'sensor-no-key': (attr: string) => [`${attr} needs the name of a state key to write.`, `Write ${attr}="seen" and read it with data-vd-show="seen".`],
  'server-unsettled': (limit: string) => [`state was still changing after ${limit} server passes, so the markup may not be final.`, 'A directive is writing a different value every run — compare before writing.'],
  'state-not-object': () => [`data-vd-state takes a braced object.`, `Write data-vd-state="{ open: false }".`],
  'state-dotted-key': (key: string) => [`data-vd-state declares "${key}", and a name with a dot is read as a path, so nothing reads this key.`, 'Hold an object at the first name, or write the key without the dot.'],
  'state-key-given': (key: string) => [`"${key}" is what data-vd-each gives this row, so data-vd-state on it can't declare it too.`, 'Give the key another name.'],
  'state-reseed-ignored': () => [`the state declaration changed after activation; live state kept.`, 'Write to the state with a handler instead of editing the attribute.'],
  'state-reserved-key': (key: string) => [`"${key}" is reserved.`, 'Rename the key: reserved names belong to the engine.'],
  'style-camel-key': (prop: string, css: string) => [`data-vd-style key "${prop}" is camelCase, which sets nothing: a style key is a CSS property name.`, `Write '${css}'.`],
  'style-not-object': () => [`data-vd-style takes a braced object of prop: expression.`, `Write data-vd-style="{ 'background-color': color }".`],
  'style-url-refused': (prop: string) => [`data-vd-style refused ${prop}: its value can load a URL.`, `If these values are yours, wire interactions({ allowUrls: true }).`],
  'swipe-bad-direction': (name: string) => [`"${name}" is not a direction — use left, right, up or down.`, 'Rename the key to one of the four directions.'],
  'swipe-entry-not-object': (name: string) => [`the value for "${name}" must be a braced assignments object.`, `Write { ${name}: { key: value } }.`],
  'swipe-not-object': () => [`data-vd-swipe takes { left: { … }, right: { … } }.`, `Write data-vd-swipe="{ left: { page: page + 1 } }".`],
  'swap-refused-target': (name: string) => [`a swap into a <${name}> is refused.`, 'Point `into` at the element that shows the answer.'],
  'text-refused-target': (name: string) => [`data-vd-text on a <${name}> is refused: its text is code or is read raw.`, `Write it in markup, or in a component's template.`],
  'sync-not-a-control': () => [`data-vd-sync needs a form control with a value.`, `Put it on an input, select or textarea.`],
  'teardown-threw': (detail: string) => [`a teardown threw: ${detail}`, 'The element was still released; a teardown should only undo what its directive set up.'],
  'undeclared-write': (key: string) => [`"${key}" was not declared by the state it landed in.`, `Declare it in data-vd-state.`],
  'unknown-action': (name, known) => [
    `"${name}" is not a pure function or a registered action.`,
    known ? `Registered actions: ${known}. Add one with wireActions.` : 'Register it with wireActions({ ' + name + ': fn }).',
  ],
  'action-outside-handler': (name) => [
    `${name}() ran where there is no event — actions run only while a handler is firing.`,
    'A reflection re-runs whenever its inputs change, so an action there would fire over and over.',
  ],
  'action-no-element': (name) => [`${name}() had no element to build a context from.`, 'Call it from a directive on an element, such as a data-vd-on-* handler.'],
  'in-view-bad-line': (line) => [
    `"${line}" is not a trigger line.`,
    'Write a fraction or a percentage of the viewport height, like data-vd-in-view="seen 0.3".',
  ],
  'unknown-directive': (suffix: string, declined?: string) => [
    `nothing wired provides "${suffix}".`,
    declined ? 'The loader declined it — check the name, or its alias map.' : 'Wire its pack, or check the name.',
  ],
  'payload-not-walkable': (name) => [
    `${name} is a single value, so it has no properties to read.`,
    'Trigger variables are primitives on purpose — write the whole value, or compute from it.',
  ],
  'payload-outside-handler': (name) => [
    `${name} has no event to read: trigger variables exist only while a handler is running.`,
    'Write it in a data-vd-on-* handler, or put the value into state there and read the key here.',
  ],
  'payload-not-primitive': (name, base) => [
    `a payload getter for ${name}${base ? ` on "${base}"` : ''} returned an object.`,
    'Getters return primitives — a walkable value hands attribute text the DOM API they exist to keep out.',
  ],
  'unknown-payload-var': (name, offered, near) => [
    `${name} is not something this event carries.`,
    `${near ? `Did you mean ${near}? ` : ''}This one offers ${offered}.`,
  ],
  'watch-not-object': () => [
    'data-vd-watch takes a braced object of key: { writes }.',
    'Write data-vd-watch="{ q: { page: 1 } }".',
  ],
  'watch-entry-not-object': (key) => [`the value watched for "${key}" must be a braced assignments object.`, `Write { ${key}: { other: value } }.`],
  'watch-loop': () => [
    'a watch kept changing a key it watches, so it was stopped.',
    'Write to keys the watch does not read, or the two chase each other.',
  ],
  'unknown-key': (head: string) => [`no ancestor state declares "${head}".`, `Reads answer undefined.`],
};
