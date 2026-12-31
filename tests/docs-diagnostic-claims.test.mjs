/**
 * **Every sentence in the docs that promises a diagnostic is accounted for** — it cites the code that keeps the
 * promise, or it says why it does not have one yet.
 *
 * The class this exists for (found 2026-10-08): the core README and llms.txt promised a self-feeding `'sync'` effect
 * is "stopped and named at depth 50", and nothing did that — the rebuild had removed the guard and every suite stayed
 * green, because prose is the half no recipe or import check reaches. A one-time pass over every such sentence
 * (2026-10-09) found more of the same: a promised warning with no code (unwired `static styles`), and promises whose
 * code had moved under them (a warning said to be development-only that every build prints; a late hook said to be
 * "ignored with a console warning" that now throws).
 *
 * So each promise sentence — found by PATTERN below, in the files the recipes suite executes — is keyed by its file and
 * a hash of its text, and must appear in CLAIMS with one of:
 * - a CODE: it must exist in a package's generated `diagnostics.json`, and some test must assert it — a code no test
 *   names is a promise nothing checks;
 * - `pinned by tests/<file>: …` — a promise of BEHAVIOR, not of a message (an error routed through the `'error'`
 *   chain, a report's own text): no code can keep it, so the named test does, and that file must exist;
 * - a reason starting `not a promise:` — the pattern matched a sentence that promises nothing (it says there is NO
 *   warning, or names one in passing).
 *
 * A new or reworded sentence fails until it is entered — deliberately: writing "development warns" is the moment to
 * check that something does. An entry whose sentence is gone fails too, so the list stays exact.
 *
 * To see the current sentences with their keys: `VERA_CLAIMS_PRINT=1 node --test tests/docs-diagnostic-claims.test.mjs`
 * (`VERA_CLAIMS_PRINT=full` for whole sentences).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { packageFiles } from '../scripts/packages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8');

/** The recipes suite's set: what a reader copies from. */
const FILES = ['README.md', 'llms.txt', ...packageFiles('README.md').sort()];

/**
 * A promise of a message. Deliberately BROAD: an anchored first version (subject + verb) found 47 sentences and missed
 * 55 real promises ("`render()` warns once in development", "the warning names the path") — a narrow pattern fails
 * unsafe, so the false positives are paid for below with reasons instead. A sentence citing `verajs.dev/e/` promises a
 * page — it matches too (2026-10-09), and is pinned by the test that holds the pages' content.
 */
const PATTERN =
  /\b(?:warns?|warned|warning|says so|is named|names (?:it|the|both|which|any|one)|refused by name|reported|reports it|development (?:only )?(?:says|names|warns|throws|reports|catches|flags|tells)|(?:vera|it|the (?:framework|renderer|runtime|engine|router|compiler))\s+(?:names?|reports?|throws a \w*Error|refuses)|is (?:refused by name|said once)|names the (?:mistake|cause|binding|component|attribute)|gives? every line a code)\b|verajs\.dev\/e\//i;

/** Sentences, block-aware: a blank line, a heading or a table row ends a block, and code fences are not prose. */
const sentences = (text) =>
  text
    .replace(/```[\s\S]*?```/g, '\n\n')
    .split(/\n\s*\n|\n(?=#)|\n(?=\|)/)
    .map((block) => block.replace(/\s*\n\s*/g, ' '))
    .flatMap((block) => block.split(/(?<=[.!?])\s+(?=[A-Z`*(])/))
    .map((sentence) => sentence.trim());

/** A size marker's number moves with every size regeneration; the promise does not. */
const normalize = (sentence) => sentence.replace(/<!--size:([^>]*)-->[\s\S]*?<!--\/size:\1-->/g, '<size>').replace(/\s+/g, ' ');
const key = (file, sentence) => `${file}#${createHash('sha256').update(normalize(sentence)).digest('hex').slice(0, 10)}`;

const found = new Map();
for (const file of FILES)
  for (const sentence of sentences(read(file)))
    if (PATTERN.test(sentence)) found.set(key(file, sentence), sentence);

/**
 * key → code | `pinned by tests/<file>: why` | 'not a promise: …'. The excerpt after `//` is for the reader; the key is
 * the identity. (A PENDING value existed while packages migrated; it reached 0 when ssr moved onto codes, 2026-10-09,
 * and went — a new promise is entered with its code or its pin.)
 */
/** The components whose `./kit` file has a look to lose, each with one sentence on it in its README. */
const LOOKED_KITS = globSync('packages/components/*/kit/vera-*.js', { cwd: root }).filter((file) => !/static styles = css`\s*:host \{\s*\}\s*`/.test(read(file))).map((file) => file.split(/[\\/]/)[2]);

const CLAIMS = new Map([
  ...LOOKED_KITS.map((name) => [`packages/components/${name}/README.md#2441d2f897`, 'unwired-styles']), // A page that loads the file and does not wire `styles` shows the component without its look, …
  ['packages/components/sortable-list/README.md#bff45deec1', 'not a promise: which names the text below uses'], // What follows holds for both, and names the tag's attributes.
  ['packages/components/radio-group/README.md#466d3b2cb7', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/inline-edit/README.md#a1a09e93ef', 'pinned by tests/inline-edit-plain.test.mjs: a menu that names the field too, opened from its toolbar, keeps it open'], // A menu that one of these opens …
  ['packages/components/file-input/README.md#81e5a71938', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/color-swatch/README.md#bc19ea35b4', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/chip/README.md#93b60f9cb0', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/code-editor/README.md#37bcfc018e', 'code-editor-no-live'], // where it cannot load, development warns
  ['packages/components/code-editor/README.md#48034d77f2', 'not a promise: how it is mapped, and how a language is given'], // With no bundler, map those …
  ['packages/components/code-editor/README.md#69423c2f58', "not a promise: what an extension says by CodeMirror's Prec"], // One that must come before ours says so …
  ['packages/components/markdown-editor/README.md#4c7a338086', 'pinned by tests/markdown-editor-uploads.test.mjs: one that fails says so and may be tried again'], // What fails says so in its place
  ['packages/components/markdown-editor/README.md#f053e81398', 'not a promise: how an item is written'], // `spaces: true` lets a name have spaces …
  ['packages/components/markdown-editor/README.md#d765492ce4', 'markdown-editor-no-cells'], // without the entry a table shows its signs at the caret, and development says so
  ['packages/components/markdown-editor/README.md#5d3b16e008', "not a promise: what the page's own `opens` answers, not a message"], // `linkCard({ opens })` says which of the others do …
  ['packages/components/markdown-editor/README.md#1897e59116', 'markdown-editor-no-live'], // where it cannot load the textarea stays, and development warns
  ['packages/components/rich-text-editor/README.md#048aea03bf', 'pinned by tests/rich-text-editor-live.test.mjs: aria-controls names the list and aria-activedescendant the chosen row; and by tests/rich-text-editor-recent.test.mjs: a bare list opens with the last three made, newest first, a refused one not among them'], // Focus stays in the editor, which names the list … Recently used: a bare / list opens with …
  ['packages/components/rich-text-editor/README.md#3e919a4ac6', 'rich-text-editor-held'], // Development names what for …
  ['packages/components/rich-text-editor/README.md#4f534edfc5', 'rich-text-editor-unanswered'], // Once the page has loaded, development names one …
  ['packages/components/rich-text-editor/README.md#3062519ff6', 'rich-text-editor-refused-drawing'], // A drawing that fails is drawn as a plain box …
  ['packages/components/rich-text-editor/README.md#aec432909b', 'rich-text-editor-own-popover'], // A toolbar that is already a popover of the page's stays the page's …
  ['packages/components/rich-text-editor/README.md#663707d8c6', 'pinned by tests/rich-text-editor-image.test.mjs: a pasted image file reaches upload and its address comes back through image, asked; a refused upload puts nothing in and the next file still comes; an answer after the editor went is dropped'],
  ['llms.txt#c6051d8abb', 'computed-cycle'], // a computed that reads itself: development throws computed-cycle; production does not check
  ['packages/core/README.md#294203e4a8', 'computed-cycle'], // the same sentence in core's README
  ['llms.txt#0954025b39', 'define-prop-shared-default'], // declared props: a Set, Map or class instance cannot be copied — development warns
  ['llms.txt#82f94baff5', 'define-attribute-type'], // attributes: a non-string default changes type — development warns
  ['packages/core/README.md#c81209e1a0', 'define-prop-shared-default'], // declared props: a Set, a Map or a class instance cannot be copied — development says so
  ['packages/core/README.md#399bbdb6d8', 'define-attribute-type'], // attributes: a non-string default changes type — development says so
  ['packages/core/README.md#6c59b7f008', 'define-attribute-reflected'], // attributes: observing a reflected platform attribute replaces its property — development says so
  ['packages/core/README.md#e10620ebc8', 'define-method-ignored'], // methods: connectedCallback and constructor are core's own — development says so
  ['packages/core/README.md#4074c25222', 'define-shadows'], // methods: a platform name replaces it — development says that too
  ['packages/lite/README.md#c765eb013f', 'tier-needs-core'],
  ['packages/static/README.md#0e6fd7794e', 'script-url'], // the item-by-item URL bullet's "Development says so in core's words (`script-url`)" — tests/tier-parity-fixes.test.mjs; the removal itself: tests/static.test.mjs' item-by-item URL row
  ['packages/directives/README.md#36eac113b5', 'fetch-poll-unwired'], // Without the module `every` does nothing, and development says so — tests/directives-poll.test.mjs
  ['packages/directives/README.md#e8adb01ff1', 'each-key'], // A key that is missing or comes twice is said, and the row still drawn — tests/directives-each.test.mjs
  ['packages/directives/README.md#9ef44238b4', 'not a promise: where a name may be read, no diagnostic'],
  ['llms.txt#326a999849', 'fetch-poll-unwired'], // the same, in the AI-facing spec
  ['packages/directives/README.md#001555e7fe', 'remote-swapped-refresh'], // swapped markup's meta refresh navigates; "development warns once per element" — tests/directives-remote.test.mjs
  ['packages/renderer/README.md#f6390335c5', 'script-property'], // a <script> takes no property binding, "development names it" — tests/script-property-binding.test.mjs
  ['llms.txt#2f0218bffe', 'duplicate-attribute'], // a repeated attribute name: the first wins over a static, two bindings the last; development names each — tests/duplicate-attribute.test.mjs
  ['packages/renderer/README.md#e8167f7b50', 'duplicate-attribute'], // the same rule in the renderer's README — tests/duplicate-attribute.test.mjs
  ['packages/renderer/README.md#43c7497b77', 'duplicate-binding'], // two bindings of one name: the last wins, and development names it — tests/duplicate-attribute.test.mjs
  ['packages/ssr/README.md#a9d628f703', 'duplicate-attribute'], // the server serves the first over a static, the last of two bindings, and names each — tests/ssr-duplicate-attributes.test.mjs
  ['packages/ssr/README.md#78d8336744', 'script-property'], // the server serves no property on a script and "says so once, in every build" — tests/script-property-binding.test.mjs
  ['packages/inserts/README.md#9d7964ee5e', 'pinned by tests/core-flush-after-throw.test.mjs: a rethrown hook error inside a write, a sync effect, an at-once scheduler and a two-channel write each still reach the later subscriber, reported uncaught; flush() still throws it, and the chain hears an error from an at-once flush once'], // a handler that rethrows leaves the flush, never a write
  ['packages/motion/README.md#4dc4f796bb', 'motion-setting-number'], // A `play` that is no number from 0 to 3600 counts as not written … — tests/motion-host.test.mjs
  ['packages/motion/README.md#480fafaaa4', 'pinned by tests/motion-host.test.mjs: a preset name, a spring and a stagger with their modules unwired are each refused, and development names the module (motion-pack-unwired)'], // Without its module, a preset name, a spring or a `stagger` is refused by name …
  ['packages/motion/README.md#2e2f7a8b6b', 'pinned by tests/motion-host-driver-kind.test.mjs: a scroll driver\'s key on a played element reads motion-key-other-driver in development, inertia reads motion-play-with-inertia, and scroll and anchor wait for the scroll driver'], // A scroll driver's key (pin, progress, the inertia rates) on an element without play: 'scroll' is named …
  ['packages/directives/README.md#02db4b1070', 'style-url-refused'], // style refuses a URL-loading value and names the property; interactions({ allowUrls: true }) lifts it
  ['packages/directives/README.md#962a9bb622', 'style-camel-key'], // a camelCase style key styles nothing (browser or server-rendered markup); development warns with the dashed name
  ['packages/directives/README.md#d3d2cb5142', 'bind-allow-dropped'], // a bound iframe allow keeps a device, credential or privacy feature only when the iframe's markup-written data-vd-allow-devices names it; any other is removed and reported
  ['packages/directives/README.md#cae13fcd9a', 'untrusted-not-wired'], // the engine refuses under the marker only with the untrusted pack wired; development warns when it is not
  ['llms.txt#02049805cb', 'untrusted-not-wired'], // the same, in llms.txt
  ['llms.txt#b404140b00', 'style-camel-key'], // interaction pack: a camelCase style key styles nothing (browser or server-rendered markup); development warns with the dashed name
  ['packages/motion/README.md#04c74d2729', 'motion-when-blind'], // On an element `./kinetics` drives, these states gate a plain play …; elsewhere they are refused by name — tests/motion-ssr.test.mjs
  ['packages/motion/README.md#1d1f0acc19', 'motion-needs-keyframes'], // Either plays them as written …; with neither, development names each — tests/motion-host-ssr.test.mjs
  ['packages/motion/README.md#5a9bf03a18', 'motion-needs-keyframes'], // Without ./keyframes such a list is named in development — tests/motion-keyframes.test.mjs
  ['packages/ssr/README.md#7489cf3d7a', 'pinned by tests/ssr-parse-page.test.mjs: a page it cannot place exactly throws ssr-page-declined with its reason'], // What it refuses, throwing `ssr-page-declined` …
  ['packages/motion/README.md#0eec32a9ab', 'motion-ease-misaligned'], // properties that write one value together can't split under one ease, run linear, and the curve they lost is reported (motion-ease-misaligned)
  ['packages/motion/README.md#2d7fd72346', 'pinned by tests/motion-scroll-classic.test.mjs: with kinetics wired the host neither compiles nor key-checks the element it hands over (no motion-key-other-driver, motion-scroll-not-yet, motion-needs-kinetics or motion-held-for-kinetics line on it), and kinetics reports its own refusals'], // Kinetics' problems are reported once, in its own words.
  ['packages/motion/README.md#34e245d43f', 'motion-kinetics-without-driver'], // Kinetics wired with no scroll or pointer driver plays nothing, and development says which to wire
  ['packages/motion/README.md#bd69ad90bc', 'pinned by tests/motion-host-driver-kind.test.mjs: without kinetics the small scrub driver plays an inertia scrub on CSS and says motion-needs-kinetics once, holds a pinned scrub unnamed with motion-held-for-kinetics, and kinetics wired later takes both'], // ./scroll: without ./kinetics a key only kinetics plays is named and the element plays without it …
  ['packages/motion/README.md#24a4a50316', 'pinned by tests/motion-scroll-lean.test.mjs: shadow, path, a band and a frames object beside opacity: the opacity is written, nothing else is on the sheet, development says motion-needs-kinetics once; beside kinetics the element is kinetics\' whole'], // A keyframe only kinetics can write … the element plays its other keys …
  ['llms.txt#7faaa84fec', 'pinned by tests/motion-host-driver-kind.test.mjs: without kinetics the small scrub driver plays an inertia scrub on CSS and says motion-needs-kinetics once, holds a pinned scrub unnamed with motion-held-for-kinetics, and kinetics wired later takes both; and by tests/motion-scroll-lean.test.mjs: shadow, path, a band and a frames object are never written, in either build, and beside kinetics the element is kinetics\' whole; a preset scrubs over its own range'], // ./scroll in llms.txt: without ./kinetics …
  ['llms.txt#7e92c10341', 'pinned by tests/motion-host-pointer-css.test.mjs: (the view()-less end before it is read as its own branch in tests/browser/motion-scroll-css.test.js) a pointer element is the pointer driver\'s, a chain falls to its first available source, and an anchor has its own scope'], // An engine without view timelines shows the end, unmoving. - **`./pointer`** is the small pointer driver …
  ['packages/motion/README.md#a4fa888e52', 'pinned by tests/motion-host-pointer-css.test.mjs: without kinetics, pin holds the element (motion-held-for-kinetics) and each of progress, a scroll range, when, run-once, a stagger, inertia-ease and the per-property rates is named once (motion-needs-kinetics) while the element plays without it'], // ./pointer: without ./kinetics …
  ['packages/motion/README.md#e297a81f93', 'pinned by tests/motion-host-pointer-css.test.mjs: without the tilt module a fine-pointer chain past its tilt token runs, and a chain of tilts alone is held unnamed (motion-setting-pointer in development); wired, the same element runs'], // Without ./tilt a chain skips its tilts …
  ['packages/motion/README.md#6232a907f1', 'motion-tilt-permission'], // Safari sends orientation only after the page asks in a tap; … (development names it, `motion-tilt-permission`)
  ['packages/motion/README.md#25b3b95abf', 'pinned by tests/motion-host-ssr.test.mjs: the whole-page call serves the host\'s and kinetics\' elements in one report; the lean call leaves kinetics\' unmarked, writes no kinetics sheet, and names @verajs/motion/ssr once (motion-ssr-kinetics-unwired) in both builds'], // Import it from ./host-ssr for a lean page; a page that wires ./kinetics imports it from ./ssr …
  ['packages/motion/README.md#d7fe9a11c1', 'pinned by tests/motion-server-declarations.test.mjs: a value, an ease, a perspective or a key that is not one declaration leaves the motion unserved, skipped and unmarked, and development names each text once'], // … is not served: it counts as skipped, development names the text (`motion-invalid-css`)
  ['packages/motion/README.md#508d830d57', 'pinned by tests/motion-host-ssr.test.mjs: renderHostMotion then renderMotion and the reverse: the second call writes nothing and names the first (motion-ssr-served-twice) once; each call re-run on its own output converges byte for byte'], // renderHostMotion for a page; renderMotion only for its own options … never both on one document …
  ['packages/ssr/README.md#61d5273f03', 'pinned by tests/ssr-named-references.test.mjs: unwired, the table is never split into a Map, a name outside the six reads back as written in text, an attribute and a bound select, and each name written with its `;` is said once'], // A server that does not wire it never loads the table …
  ['packages/static/README.md#efe2267f00', 'pinned by tests/tier-parity-fixes.test.mjs: static says boolean-child and attribute-value where core says them, a control says nothing, production silent'], // **Development says core's warnings in core's words**
  ['packages/static/README.md#799991a53e', "pinned by tests/tier-parity-fixes.test.mjs: static's warnings are said once per site and value, never twice for one value"], // Each is said once — …
  ['llms.txt#329425cf39', 'pinned by tests/tier-parity-fixes.test.mjs: static says boolean-child and attribute-value where core says them, production silent'], // static's iframe/noscript sentence, run on by the sentence splitter into "**Development says core's warnings in core's words**, once each"
  ['packages/static/README.md#057802d34c', 'static-needs-renderer'], // a function value renders nothing; tests/static.test.mjs' development row // @verajs/lite: an option or a value only core handles — development names it
  ['packages/ssr/README.md#71a369d622', 'ssr-select-no-match'], // a bound select value matching no option is said once per template, the value never printed — tests/ssr-select-no-match.test.mjs
  ['packages/ssr/README.md#12d6999af1', 'ssr-font-in-foreign'], // a bound color/face/size on a <font> in SVG or MathML is said once per template — tests/ssr-font-in-foreign.test.mjs
  ['packages/ssr/README.md#8251938f47', 'ssr-markup-foreign-end'], // an end tag in SVG or MathML that may close an HTML element around it is said once per component and once for the page — tests/ssr-component-scan.test.mjs
  ['packages/ssr/README.md#72f0b30ee1', 'ssr-template-in-text'], // **A template in an HTML `<title>` or `<textarea>` is refused here** (`ssr-template-in-text`), while core's renderer places it and warns
  ['packages/ssr/README.md#22e66ee19b', 'pinned by tests/ssr-coded-diagnostics.test.mjs: every code ssr raises has its entry, each line ending on its code'], // **What ssr says, and how.** Every line ends with its code
  ['packages/ssr/README.md#616e1b6d69', 'pinned by tests/ssr-coded-diagnostics.test.mjs: the same key twice is one line, a second key a second; outside text arrives JSON-quoted'], // Two rules make it safe on a server
  ['packages/ssr/README.md#12068394f6', 'pinned by tests/ssr-coded-diagnostics.test.mjs: the refused javascript: value is never printed; a forged template warns once per component'], // A refused `javascript:` URL is reported without its value at all
  ['packages/autoloader/README.md#040a91dcf5', 'pinned by tests/directive-import-one-report.test.mjs: one failed import is exactly one line, the URL-named Error beside it, and a direct caller gets that rejection with nothing printed'], // **A failed import is reported once, by the engine** — one line naming the directive and the URL
  ['llms.txt#fbe3ae57cf', 'priority-not-finite'], // `effect(fn, { priority })` … a non-finite one registers nothing — development says why
  ['llms.txt#9ffa401764', 'priority-not-finite'], // `effect` (for modules) `(fn, { owner, priority }) => Effect` … `undefined` if refused — a priority that is not a finite number
  ['packages/store/README.md#1232752db6', 'not a promise: a reserved option read by nothing; it states that no behavior exists yet'], // `key` is **reserved** for it: it names a resource for that handoff and does nothing yet.
  ['packages/inserts/README.md#d14e7dacd0', 'not a promise: error routing of a throwing effect, not a message'], // **Nothing catches it, and that is deliberate — but it is not the same as a hook.** An `effect` that throws
  ['llms.txt#31ffcc8893', 'portal-no-renderer'], // Without a renderer of the same release wired, it draws nothing and says so once
  ['packages/core/README.md#f5f35dd95f', 'pinned by tests/core-hook-order.test.mjs: a non-finite priority registers nothing from effect and wire in both builds; development\'s line ends on its code'], // … a non-finite priority registers nothing, in both builds, and development says why, as for `wire`
  ['llms.txt#304378b23d', 'pinned by tests/jsx-coded-errors.test.mjs: the production compiler says exactly position + docs link'], // **On this map a compile error names its position and its code** — `app.jsx:1:15 — https://verajs.dev/e/…`
  ['llms.txt#54eedc2489', 'jsx-uncontrolled'], // While developing, map `@verajs/jsx` to …/dist/development/vera-jsx-standalone.js instead
  ['llms.txt#115c248679', 'pinned by tests/diagnostics-through-tables.test.mjs: every package that prints or throws is MIGRATED, its exceptions counted (ROUTING, IMITATIONS, NAMED); the forwarded line\'s code by tests/diagnostics-line-forms'], // … and every package gives every line a code — including the forwarded line
  ['packages/core/README.md#115c248679', 'pinned by tests/diagnostics-through-tables.test.mjs: every package that prints or throws is MIGRATED, its exceptions counted (ROUTING, IMITATIONS, NAMED); the forwarded line\'s code by tests/diagnostics-line-forms'], // … and every package gives every line a code — including the forwarded line
  ['llms.txt#7bfdec7278', 'pinned by tests/diagnostics-line-forms.test.mjs: the printed production forms, each a documented form the formatters write'], // Production prints a short line instead — the subject and a link …
  ['llms.txt#9a24b2214b', 'pinned by tests/diagnostics-line-forms.test.mjs: the thrown forms — the link, the bare code — each one form, misuse() asserted to write them'], // A thrown error names its function and then the link …
  ['llms.txt#f803f7a757', 'pinned by tests/jsx-coded-errors.test.mjs: a compile error names its position and its code'], // A JSX compile error names its position …
  ['llms.txt#abc9affc7d', 'pinned by tests/diagnostics-docs-pages.test.mjs: every code has a page to generate at that address (the hosting is the docs-site release item)'], // Whichever form you hold, the full explanation of a code is at …
  ['packages/core/README.md#7bfdec7278', 'pinned by tests/diagnostics-line-forms.test.mjs: the printed production forms, each a documented form the formatters write'], // Production prints a short line instead — the subject and a link …
  ['packages/core/README.md#9a24b2214b', 'pinned by tests/diagnostics-line-forms.test.mjs: the thrown forms — the link, the bare code — each one form, misuse() asserted to write them'], // A thrown error names its function and then the link …
  ['packages/core/README.md#f803f7a757', 'pinned by tests/jsx-coded-errors.test.mjs: a compile error names its position and its code'], // A JSX compile error names its position …
  ['packages/core/README.md#abc9affc7d', 'pinned by tests/diagnostics-docs-pages.test.mjs: every code has a page to generate at that address (the hosting is the docs-site release item)'], // Whichever form you hold, the full explanation of a code is at …
  ['README.md#53f9cc96eb', 'no-renderer'], // `@verajs/core` ships **no renderer of its own** — a component without one warns (in every build) and displays nothing.
  ['README.md#b0878705a3', 'slots-unwired'], // It is <!--size:module.renderer-slots.kb-->4.08 KB<!--/size:module.renderer-slots.kb--> gzi
  ['llms.txt#01ce1a2ab3', 'no-renderer'], // **Core ships no renderer.** A component with none registered paints nothing and warns once
  ['llms.txt#342b08b81b', 'no-renderer'], // **Order matters.** A component that defines itself before `wire([renderer])` renders with nothing on the chain
  ['llms.txt#8dddb34e3f', 'setup-rejected'], // An async setup is atomic: … a rejection is reported once through the error chain and draws nothing.
  ['llms.txt#2f0d102cd1', 'nested-flush'], // Inside a running flush (a hook, a render, an event one fired) it does nothing; the DOM upd
  ['llms.txt#039251dcd1', 'sync-loop'], // Development stops and names the recursion at depth 50.
  ['llms.txt#bef8ab79bd', 'render-loop'], // Development **warns without stopping it** after 50 consecutive held frames, naming the hoo
  ['llms.txt#01566eba01', 'render-loop'], // | `allowRenderLoop` | `(element) => void` | Marks a component's self-feeding loop as delib
  ['llms.txt#e6ce0bc198', 'wrong-namespace'], // It stays silent where the content is correct: inside `<foreignObject>`, `<desc>` and `<tit
  ['llms.txt#18c739df33', 'wrong-namespace'], // A HAND-WRITTEN template without the module wired is the same story: ``Frame(html`<path/>`)
  ['llms.txt#44ed44511d', 'wrong-namespace'], // lite's svg/mathml bullet (2026-11-18): lite says it too, tests/lite-namespaces.test.mjs
  ['llms.txt#7225915698', 'no-scope'], // **Light DOM:** hoisted to the element's root (its document, or the shadow root it renders in) once per class per root (server-rendered too … a custom element moved in one step to another root is hoisted there too) … inside `@scope (tag-name) { … }` (and `@layer vera` around it in the document) … unscoped (and warned about in development) where `@scope` is unsupported
  ['llms.txt#c2ab01db54', 'layer-order'], // A page using a layered framework states the order FIRST … without it `vera` is declared last … and development warns (`layer-order`)
  ['packages/styles/README.md#9f5c89ca86', 'layer-order'], // Without it, `vera` is declared by the component's adopted sheet … development warns (`layer-order`) when a page holds layers and states no place for `vera`
  ['packages/hmr/README.md#cce9016fb4', 'pinned by tests/hmr.test.mjs: the class hmr registers carries the mark and an unregistered one does not'], // a registration guard reads Symbol.for('vera.hot') to tell a swap from a second copy
  ['llms.txt#bc2964b69a', 'unwired-styles'], // Omit the wiring and a component with `static styles` renders unstyled — core warns once, i
  ['llms.txt#08c76e5a7f', 'slot-attributes'], // Development builds warn, naming the attribute. - A node added AFTER the first render joins
  ['llms.txt#e425a4f952', 'not a promise: points back to the insertBefore warning, which is entered where it is promised'], // What light has fewer of is POSITIONS you can name (a distributed child is no longer a dire
  ['llms.txt#fceb605423', 'not a promise: says no warning is possible'], // Wire `slots` on the SERVER too: without it the server states no light tree, and every comp
  ['llms.txt#807497a5bc', 'not a promise: says there is no warning'], // No error, no warning, no accessible name.
  ['llms.txt#a9a4b2f023', 'hydration-fallback'], // An attribute is READ and written only on a difference (a wrong one is repaired, a right on
  ['llms.txt#c11efabddf', 'event-name-typo'], // Every other prop is permissive (every element accepts it), so `key` and bare props type-ch
  ['llms.txt#ecc227eaa1', 'jsx-uncontrolled'], // `onWarning` hears what compiles but is probably a mistake (`file:line:col — message (code)`; …
  ['llms.txt#1a9e8d22a3', 'router-relative-param'], // The one surprise — a relative word from a path ENDING in a param replaces it (`navigate('e
  ['llms.txt#f58d360591', 'router-no-outlet'], // If the parent renders no matching outlet the route does not apply (and warns in developmen
  ['llms.txt#51b7fd8199', 'router-href-base'], // **Write hrefs relative or with the base** — a route-space `href="/users"` works when click
  ['llms.txt#52f6fe43e7', 'fetch-feed-depth'], // Keep a FEED's depth out of `data-vd-query` — an accumulating view's middle pages are DOM, 
  ['packages/directives/README.md#bcaabba3a4', 'pinned by tests/state-prototype-injection.test.mjs: `__proto__` is refused by name as a key, bare and quoted, and `constructor`/`prototype` seed as ordinary keys on a carrier that inherits nothing'], // **Two object keys are refused, in every `data-vd-*` value and in motion's attribute.**
  ['llms.txt#347dad05df', 'attribute-value'], // On an HTML tag, `rows={data}` is still an attribute, and the renderer names any non-primit
  ['llms.txt#461d362f95', 'boolean-child'], // A **hand-written** `html` template has the identical hazard with no compiler in front of i
  ['llms.txt#c23d8dc6f5', 'tag-inner-html'], // **`key` and `ref` work on a runtime `tag` component exactly as on a written element** (`<H
  ['llms.txt#52f968bc4d', 'no-renderer'], // Defining a component before `wire([renderer])` → … it warns once (in every build) and draws nothing.
  ['llms.txt#b9de104cbe', 'wire-replaced'], // Registering at an **occupied** priority replaces that entry (this is how a renderer is swa
  ['llms.txt#1a3f259341', 'setup-returned-value'], // Returning a TEMPLATE from the setup instead of a function → drawn once, never updated (development says so).
  ['llms.txt#307971fff7', 'init-options'], // The old `init(this, { mode })` → the object is ignored in every build … development names the fix once
  ['llms.txt#bf52103f92', 'autoloader-not-defined'], // An autoloaded file that loads and defines a different tag than its name → reported via `ve
  ['llms.txt#7fae901481', 'boolean-child'], // Development names it.
  ['llms.txt#9d82b4cb6b', 'attribute-value'], // Development names any non-primitive that reaches an attribute sink. 13.
  ['llms.txt#ebf4968a15', 'upgrade-clobber'], // For an element that never calls `init()`, nothing drains the record either, so the clobber
  ['packages/autoloader/README.md#2c0b84874a', 'loader-url-refused'], // Discovery catches the throw, reports it once and moves on, so a hostile attribute costs a 
  ['packages/core/README.md#bf064fe7d3', 'no-collections'], // Without it core says so the first time one is read.
  ['packages/core/README.md#7508f63a9f', 'not a promise: says there is no warning'], // There is no warning for this.
  ['packages/core/README.md#0182a20510', 'not a promise: explains why there is no warning'], // A `Date` read to format it is far more common than a `Date` read to mutate it, so a warnin
  ['packages/core/README.md#1881b70b2d', 'store-refused'], // In development the error names the rule that refused — *"the object is frozen, so `n` cann
  ['packages/core/README.md#477de3b835', 'render-loop'], // So development **warns and does not stop it**, after 50 consecutive frames in which the pa
  ['packages/core/README.md#aad1748cf2', 'render-loop'], // `allowRenderLoop(element)` silences the warning for that component, and is a no-op in prod
  ['packages/core/README.md#a7abca6089', 'render-loop'], // | An update loop throws "Maximum update depth exceeded" | It never freezes the page: a sel
  ['packages/core/README.md#922a99a86a', 'nested-flush'], // Inside a running flush (a hook, a render, or an event one of them fired) it does nothing —
  ['packages/core/README.md#f8bddc3085', 'setup-returned-value'], // Return a template itself instead of a function and it is drawn once, never updated, and development says so
  ['packages/core/README.md#7c694968c1', 'setup-near-miss'], // Development names a near-miss spelling (`setUp`, `Setup`, `set_up`) once.
  ['packages/core/README.md#4490c41be0', 'setup-rejected'], // An async setup is atomic: … a rejection is reported once through the error chain
  ['packages/core/README.md#e8129f5cea', 'not a promise: says nothing can warn'], // Without the guard the component still renders, because a custom-element reaction that thro
  ['packages/core/README.md#b9d5123713', 'not a promise: says there is no warning'], // **Every ID-based ARIA relationship resolves within a single tree, so a shadow root breaks 
  ['packages/core/README.md#10b78df7ea', 'upgrade-clobber'], // An element that never calls `init()` (a plain custom element a vera template binds) keeps 
  ['packages/check/README.md#d30cbc1aea', 'pinned by tests/check-command.test.mjs: a finding has its file, its line and its sentence'], // Reads a folder that uses VeraJS and names the mistakes it finds …
  ['packages/check/README.md#22bb67d087', 'pinned by tests/check-command.test.mjs: without the parser it reads the pages and the lockfile, says what it did not read and the command that adds it'], // **`@babel/parser` is optional.** …
  ['packages/check/README.md#c689ee9a3c', 'check-import-map'], // A warning where only an `import()` asks for it.
  ['packages/check/README.md#9f61be898c', 'check-wire-order'],
  ['packages/check/README.md#3f393ae69d', 'check-no-renderer'],
  ['packages/check/README.md#fd78e0d492', 'check-unknown-option'], // A warning where nothing says which version the app uses.
  ['packages/check/README.md#9d6afc5f0b', 'unknown-option'], // … but not in `init()` or `define()`, which a wired module may add options to: development names those on the page.
  ['packages/check/README.md#5457fc25c0', 'check-old-init'], // A warning where nothing says core's version.
  ['packages/check/README.md#44c0b9ae1f', 'check-two-cores'],
  ['packages/directives/README.md#df9dcc1592', 'kernel-twice'], // A second kernel on one page (a one-tag standalone beside the modular files, or two copies of the package) shares
  ['packages/directives/README.md#bcea86b39f', 'unknown-directive'], // The engine asks the page before it reports a name it does not know, so one the kernel runs is not reported; a name nobody runs is, once the page has loaded
  ['packages/directives/README.md#d23452afc6', 'pinned by tests/directives-two-kernels.test.mjs: a kernel wired after load, one that answers only the old question, and the starters, which hold no answer'], // Two cases are still reported although the directive runs
  ['packages/directives/README.md#4332c0dcec', 'kernel-namespace-refused'], // The name is lowercase letters, digits and inner dashes, with no `vd` segment (`data-vd-vd-x` would read as the default kernel's directive `vd-x`); a late call o
  ['packages/directives/README.md#5aefec2268', 'pinned by tests/directives-kernel-namespace.test.mjs: kernels in other namespaces are not reported, a second kernel in the same namespace is, and a second default kernel is (the control)'], // Two kernels in different namespaces are not reported as two kernels; two in the same one still are.
  ['packages/directives/README.md#ca0553e04b', 'stream-socket-markup'], // A socket's markup is refused (`stream-socket-markup`) unless the page opts in with `remote({ socketMarkup: true })` …
  ['packages/directives/README.md#bc8584566e', 'fetch-feed-depth'], // A feed shares a POSITION — an item fragment (`#id`), or a server cursor the establishment 
  ['packages/inserts/README.md#a56509b716', 'not a promise: a return-value protocol, not a message'], // An insert that wants to change what core does — rather than merely watch — says so through
  ['packages/inserts/README.md#e2d3f2559a', 'not a promise: what an insert may do, not a message'], // `'init'` is where per-element setup hooks in, so one throwing module keeps the rest from i
  ['packages/jsx/README.md#a886d0d774', 'jsx-uncontrolled'], // | `onWarning` | the plugin: Vite's own `warn` | `(message) => …`, … as `file:line:col — message (code)`.
  ['packages/components/command-palette/README.md#68c11eda14', 'command-palette-no-name'], // Development says so where a `<div>` has none: a popover that is a <div> with no role has no name — tests/command-palette.test.mjs
  ['packages/jsx/README.md#5a8aa12e19', 'jsx-helper-missing'], // If the renderer's helper files are missing from beside it, the error names the file, where
  ['packages/jsx/README.md#5f9c8908e7', 'jsx-circular-import'], // **One thing it cannot do is a circular import** — it is reported, naming the loop; the Vit
  ['packages/jsx/README.md#482f6562e1', 'jsx-late-change'], // | `value` / `checked` | `!value=` / `!checked=` | controlled, as React's are: compared wit
  ['packages/jsx/README.md#63768c1671', 'boolean-child'], // A **hand-written** template has the same hazard and no compiler to fix it, so `@verajs/ren
  ['packages/jsx/README.md#83e11d96f6', 'boolean-child'], // A hand-written template renders the word **"false"** there, matching lit — and `@verajs/re
  ['packages/jsx/README.md#c448649b3c', 'boolean-child'], // Development names each one, and `{rows.filter((r) => r.ok).map(…)}` is the fix.
  ['packages/jsx/README.md#2331fe9023', 'not a promise: design rationale'], // **This is where vera and React deliberately part**, and the reason is measured: React filt
  ['packages/jsx/README.md#47c79cbe8e', 'not a promise: a heading; the sentences under it are entered'], // ## What it refuses, and where
  ['packages/jsx/README.md#b7967e9cd2', 'pinned by tests/jsx-coded-errors.test.mjs: every refusal in the list, position first and its code, in each build'], // Every mistake below is reported with the file, line and column and its code — the full explanation
  ['packages/jsx/README.md#1254da39bf', 'pinned by tests/jsx-coded-errors.test.mjs: production is exactly position + docs link, and the node build says the sentence'], // **A buildless page on the `.min.js` loader gets the position and the code**
  ['packages/jsx/README.md#724b1c3ce0', 'not a promise: says the bundler reports it, not vera'], // The cost is that a genuinely unclosed element (`<p>x` with no `</p>`) reaches your bundler
  ['packages/jsx/README.md#f816cb75b4', 'event-name-typo'], // TypeScript cannot refuse it beside the permissive props, so the renderer names it instead 
  ['packages/jsx/README.md#0b7d099fba', 'not a promise: TypeScript names the misspelling, not a vera message'], // Custom event names, including ones that extend a real event (`onChanged`), are left alone.
  ['packages/renderer/README.md#7388d9e0a4', 'foreign-dropped'], // Foreign nodes … are left alone by an ordinary re-render, and cleared with everything else when the template changes …; development says so the first time.
  ['packages/renderer/README.md#ecc9b2cec7', 'observe-slots-option'], // A value it does not have reads as `'lazy'` — the built-in default, even where the app's is `'eager'` … — and development says so.
  ['packages/renderer/README.md#aa475410bc', 'owns-children-slot'], // One that declares ownsChildren and renders a <slot> anyway gets that slot's fallback only, and development says so once.
  ['packages/renderer/README.md#953b888443', 'no-renderer'], // Without it, core has no renderer at all: a component warns once (in every build) and puts nothing on the page.
  ['packages/renderer/README.md#24226b7ae7', 'not-a-listener'], // Anything else that cannot listen — a string, a number, an object with no `handleEvent` — i
  ['packages/renderer/README.md#c3769d8d67', 'select-multiple'], // Development says so.
  ['packages/renderer/README.md#a75ef39c09', 'boolean-child'], // | `true`, `false` | as text — **and development says so**; see below |
  ['packages/renderer/README.md#53f8bf9cf7', 'boolean-child'], // The value is legitimate and nothing throws, so **development names it** at the binding rat
  ['packages/renderer/README.md#bc33e32558', 'boolean-child'], // That is the **one** value semantic on which JSX and a hand-written template differ, and th
  ['packages/renderer/README.md#084ad57ff0', 'not a promise: a heading; the next sentence is entered'], // ### A template committed into the wrong namespace is named
  ['packages/renderer/README.md#e10a13490e', 'wrong-namespace'], // Without it, **development names it**, once per host namespace, host name, content namespac
  ['packages/renderer/README.md#bee0271268', 'wrong-namespace'], // It is silent where the content is correct: inside `<foreignObject>`, `<desc>` and `<title>
  ['packages/lite/README.md#a5ce40a492', 'wrong-namespace'], // lite's SVG and MathML paragraph (2026-11-18), tests/lite-namespaces.test.mjs
  ['packages/renderer/README.md#af7465ba0c', 'not a promise: a measurement'], // **Never mix it with `@verajs/renderer` in one app** — that loads two renderers with two te
  ['packages/renderer/README.md#f3d555ed7b', 'pinned by tests/renderer-profiler.test.mjs: the report\'s own text, not a diagnostic'], // `formatReport` says so when it observed nothing, because a zero report is otherwise indist
  ['packages/renderer/README.md#78e9e20a99', 'not a promise: error routing of a throwing claim (the ref rule), not a message'], // **`hold()` is not teardown** … A throwing `create`, `mount` or `unmount` is reported, never raised
  ['packages/renderer/README.md#bf5ee4fc44', 'not a promise: error routing of a throwing claim (the ref rule), not a message'], // Every throw is reported.
  ['packages/renderer/README.md#1b81f4a6ef', 'not a promise: error routing of a throwing claim (the ref rule), not a message'], // A claim whose `create` threw is dropped for that instance
  ['packages/renderer/README.md#0a3da5a8b5', 'late-template-module'], // - **`@verajs/jsx` wires it for you**, from every file it compiles — JSX cannot write `` sv
  ['packages/renderer/README.md#62e6dacab5', 'late-template-module'], // Development names it when it happens, but the rule is cheaper than the diagnostic: wire it
  ['packages/renderer/README.md#36df9b936f', 'not a promise: says no warning is possible'], // **Wire `slots` on the server too:** a server without it writes no light-tree statement, so
  ['packages/renderer/README.md#0ea1b3bb42', 'hydration-protocol'], // The light-tree statement carries a format number, so render and hydrate with matching rele
  ['packages/renderer/README.md#d30b698f07', 'hydration-unwired'], // The one case that can be: with slots wired, the server states every component host it rend
  ['packages/renderer/README.md#a7973b11a7', 'hydration-fallback'], // **A fallback warns in every build, naming the first place the two renders disagreed** — de
  ['packages/renderer/README.md#149cd7ec21', 'hydration-fallback'], // It is said once per kind of disagreement per hydration pass, so a list whose every row dis
  ['packages/renderer/README.md#53e2a71297', 'hydration-fallback'], // **A fallback costs one container, not the page.** Adoption is decided per container, so co
  ['packages/renderer/README.md#3c840615a5', 'hydration-fallback'], // Measured in `tests/hydrate-mismatch.test.mjs` — three containers, one mismatch, one warnin
  ['packages/renderer/README.md#731e71d32f', 'not a promise: history of the wording'], // Worth stating because the warning used to imply otherwise and sent the reader hunting for 
  ['packages/renderer/README.md#40e8320f1f', 'spread-unsafe-name'], // **A key that cannot be written into markup is skipped**, with a warning in development.
  ['packages/renderer/README.md#5a81e4d78c', 'upgrade-clobber'], // Elements that never call `init()` keep the development warning and the `declare` advice in
  ['packages/renderer/README.md#f8471d54c4', 'forged-template'], // Data shaped like a template (an API field an attacker turned into `{"strings": [...]}`, a 
  ['llms.txt#72e51db381', 'pinned by tests/tier-parity-fixes.test.mjs: lite renders iterables, writes undefined, renders a template-shaped object as [object Object], and says core\'s four warnings; and by tests/lite.test.mjs: a value under an attribute name starting with = is refused, coded tier-hole-position'], // **Values as core renders them:** … development says core's warnings; **The parser judges every template once:** … a value under an attribute name starting with `=` … `tier-hole-position`
  ['packages/lite/README.md#5718756be0', 'pinned by tests/tier-parity-fixes.test.mjs: a forgery says forged-template, a wrapper says template-wrapper, both render [object Object] unconverted'], // An object shaped like a template that is not one … renders as the text `[object Object]`
  ['packages/lite/README.md#44c943fa74', 'pinned by tests/tier-parity-fixes.test.mjs: lite says boolean-child, attribute-value, not-a-listener and event-name-typo where core says them, production silent'], // **Values render as they do in core:** … development says core's warnings in core's words
  ['packages/static/README.md#8baa45c110', 'static-needs-renderer'], // A `.prop`, `!live` or `@event` binding, and a function in any attribute value, write nothing … development names what does it
  ['packages/renderer/README.md#058e6441eb', 'pinned by tests/api-misuse-sweep.test.mjs: a catalog of a dozen messages — every refusal it lists is thrown by the sweep, every warning has its own coded claim'], // **Development tells you; production pays nothing.** Misuse the renderer can see in a templ
  ['packages/renderer/README.md#a077650d77', 'template-in-text'], // In an HTML `<title>` or `<textarea>` the renderer places a template, as it always has, and development warns that it is never shown there
  ['packages/renderer/README.md#5ae4ff86c0', 'tag-key'], // `key` never reaches the component: `@verajs/jsx` consumes it into `keyed(…)` for both spel
  ['packages/renderer/README.md#57d42dee7e', 'not a promise: a size'], // <!--size:tag.gzip-->2.19 KB<!--/size:tag.gzip--> gzipped, which includes `/spread` — the f
  ['llms.txt#631b1b94ea', 'template-in-text'], // A template in a style or JSON block is REFUSED (`template-in-text` / `ssr-template-in-text`); in an HTML `<title>`/`<textarea>` the renderer places it with a development warning
  ['llms.txt#464a79271c', 'built-in-host-unwired'], // A BUILT-IN element given to `init` … never released when removed (development warns).
  ['packages/renderer/README.md#ff3b8e7750', 'native-host-unsupported'], // elements that cannot hold a shadow root — `ul`, `li`, `table`, `button` …
  ['packages/renderer/README.md#0e3f427925', 'native-host-slot-attribute'], // a DIRECT child carrying a `slot` attribute … renders nowhere … — development says so
  ['packages/router/README.md#fa48cfe868', 'router-no-match'], // **A path that matches nothing does nothing, and development says so.** `navigate` returns 
  ['packages/router/README.md#7fc72a994a', 'router-no-match'], // The warning names the path.
  ['packages/router/README.md#d53c74196e', 'router-no-outlet'], // If the parent's template renders no matching outlet the route does not apply, and says so 
  ['packages/router/README.md#3ffe99b021', 'router-history-throttled'], // a development build checks each history write and warns once when the browser did not keep it
  ['llms.txt#929db7cd9c', 'router-history-throttled'], // the same, in the AI-facing spec
  ['packages/router/README.md#95c3d548e0', 'router-two-windows'], // One window at a time: with routers connected in two, all follow one of them for as long
  ['packages/router/README.md#7b892d775b', 'router-no-outlet'], // Those levels fall back to searching inside the level above for a bare `<div view>`, and a 
  ['packages/router/README.md#f7348f4d9d', 'router-string-guard'], // Development warns when a guard returns a string.
  ['packages/router/README.md#5c763d362b', 'not a promise: history: what no longer warns'], // `navigate('login')` from `/shop/items` now goes to `/shop/login` rather than dead-ending w
  ['packages/router/README.md#12b42ba1c2', 'router-duplicate-name'], // Two routes claiming one name warn in development.
  ['packages/router/README.md#23c2747b14', 'router-navigate-threw'], // - **`navigate()` rejects**, so a caller that awaits it can handle the failure itself. - **
  ['packages/ssr/README.md#68aad5823e', 'pinned by tests/renderer-shadow-default.test.mjs: on a server the shared wire call declines the render insert, keeps the shadow default, and says so once'], // … A process that has loaded `@verajs/ssr` is a server …
  ['packages/ssr/README.md#2f37875801', 'not a promise: says no warning is possible'], // **Wire `slots` on the client AND here:** without it this server writes no light-tree state
  ['packages/ssr/README.md#8e83430b17', 'hydration-fallback'], // An HTML minifier that strips comments removes them, and hydration then treats that compone
  ['packages/ssr/README.md#dc1c1f67b9', 'ssr-prop-refused'], // A `__proto__` key is skipped, and a read-only property is refused by name |
  ['packages/ssr/README.md#1894c72248', 'ssr-timeout'], // | `timeout` | how long `renderToStringAsync` waits on promises a component starts, in mill
  ['packages/ssr/README.md#8fe5946dd0', 'ssr-timeout'], // When the budget runs out the render serves what it has and warns, in every build, naming t
  ['packages/ssr/README.md#07eca03e44', 'ssr-timeout'], // The warning names the component waiting and the child it waits on.
  ['packages/ssr/README.md#5c6d0c11ff', 'pinned by tests/ssr-stale-render-writes.test.mjs: a late title write and frame request from a timed-out render are dropped; live ones in their own render are kept'], // What a served-at-its-budget render left running still resolves later, but it cannot touch the next render …
  ['llms.txt#1abd3357ae', 'ssr-timeout'], // | `timeout` | … When it runs out the render serves what it has and warns (`ssr-timeout`); work it left running cannot write a later render's title
  ['packages/ssr/README.md#b7dd238da1', 'not a promise: says it prints no warning'], // That serves the component's state from before the wait, which is exactly what the browser 
  ['packages/ssr/README.md#e9098ce0e5', 'pinned by tests/ssr-instance-marker-reads.test.mjs: what each DOM read answers about a child holding the marker'], // Code reading the DOM never sees it: `getAttributeNames()`, `attributes`, `hasAttributes()`, `innerHTML` and `outerHTML` answer as a browser's element does
  ['packages/ssr/README.md#a9129bfab9', 'ssr-styles-vary'], // A sheet a component adopts on the document itself warns when its text varies; @verajs/styles is per class, the first CSS kept; the consequence is t
  ['packages/core/README.md#06311ae242', 'pinned by tests/computed.test.mjs: error routing through the \'error\' chain, not a message'], // (moved from the store README, 2026-10-22) An evaluation that throws is reported through the `'error'` insert rather than escaping, e
  ['llms.txt#32ada3c499', 'pinned by tests/core-store-refused-same.test.mjs: a same value onto a locked key is no change; same-onto-locked in development'], // createStore's row: D14b
  ['packages/core/README.md#2837d89c1e', 'pinned by tests/core-store-refused-same.test.mjs: no throw, reported once per key in development, a change still throws'], // the same-value-onto-locked paragraph
  ['llms.txt#718a14a1c7', 'pinned by tests/core-store-wired-late.test.mjs: a pre-read unclaimed value stays as it was; wired-late in development'], // createStore's row: wire store modules first
  ['packages/core/README.md#56dbd738da', 'pinned by tests/core-store-wired-late.test.mjs: wired-late said once in development, never in production'], // the wire-store-modules-first paragraph
  ['llms.txt#6b693ad9fb', 'pinned by tests/core-store-subclass-mutator.test.mjs: a subclass override\'s own field untracked, and the warning said once per class'], // createStore's row: a subclass's own mutator
  ['packages/core/README.md#a550049eea', 'pinned by tests/core-store-subclass-mutator.test.mjs: subclass-mutator said once per class, in development only, for a list held in a store'], // the subclass-mutator paragraph
  ['llms.txt#abff1f3801', 'pinned by tests/computed.test.mjs: error routing through the \'error\' chain, not a message'], // computed's API row: a throw is reported and the last good value kept
  ['packages/renderer/README.md#fd75b53ed5', 'renderer-two-cores'],
  ['packages/renderer/README.md#429e90ba53', 'lists-unwired'],
  ['packages/renderer/README.md#20569868f4', 'lists-no-renderer'], // `lists` needs the FULL renderer: wired beside a bare `{ on: 'render', fn: renderInto }` … development says so once (D28).
  ['packages/core/README.md#5b4674d9a1', 'setup-outlived-removal'], // removed while its async setup is pending: up to 5 s, then torn down — development says so
  ['packages/core/README.md#8b63863740', 'persist-not-seconds'], // persist takes seconds; anything else is 0 — development says so // an unwired store-array .map of templates: development says so once // one renderer wired into two cores: the production warning by code
  ['packages/styles/README.md#48e9ab9c5a', 'unwired-styles'], // Forget the wiring and a component with `static styles` renders unstyled — development says
  ['packages/styles/README.md#ab7656278f', 'slotted-light'], // Development says so if a light component's sheet uses `::slotted()`.
  ['packages/styles/README.md#b5c13c2241', 'no-scope'], // Development says so, once.
  ['packages/styles/README.md#11305688d2', 'not a promise: the engine refuses, not vera'], // A constructed sheet can only be adopted by documents of its own window — the engine refuse
  ['packages/hooks/README.md#91d68a13ba', 'roving-focus-none'], // a group with no reachable item — development warns, once until one is reachable again
  ['packages/hooks/README.md#8eed053ed6', 'roving-focus-foreign'], // focus() on a skipped or foreign item — development warns
  ['packages/hooks/README.md#c27c37ff08', 'pinned by tests/hook-labeled.test.mjs: label[for] for a labelable control, aria-labelledby otherwise, an error described only while shown — each its own row'], // **Named the native way.** A labelable control … is named by `label[for]`
  ['packages/hooks/README.md#fc06e32758', 'pinned by tests/hook-labeled.test.mjs: a token the page already had stays at release; a form-associated element wired before its upgrade stays named through aria-labelledby'], // Wiring that was already there when the hook ran … stays. - **Wire a form-associated element after its upgrade**
  ['packages/hooks/README.md#6523851129', 'labeled-id-token'], // **Development warns**: a part in another root, an id with whitespace, a control with no name (cross-root and unnamed are asserted by their rows too)
  ['packages/components/field/README.md#a4ea6d13e0', 'pinned by tests/field.test.mjs: data-when chooses the error by its ValidityState key, "server" stands until the first edit, an empty catch-all shows validationMessage — each its own row'], // `data-when` names the ValidityState key it is for …
  ['packages/components/field/README.md#28ab022f68', 'field-unknown-when'], // Development warns for a `data-when` no key matches.
  ['packages/components/select/README.md#4eec04f653', 'select-window-failed'], // Where it cannot load, the select draws every option and says so once, with the code `select-window-failed`.
  ['packages/components/select/README.md#824caeeb0f', 'pinned by tests/select-window.test.mjs: the active row is drawn after End, at an open on a row chosen far down, and before the window loads'], // The active option is always drawn, so `aria-activedescendant` always names one.
  ['packages/components/select/README.md#04a7f836ff', 'defined-twice'], // Two library versions on one page warn instead of silently forking — and `@vera-components/select/elemen
  ['packages/components/tabs/README.md#10207baee7', 'tabs-until-found-blocked'], // A page rule giving hidden elements `display: none` blocks this, and development says so.
  ['packages/components/carousel/README.md#6cbbea515c', 'carousel-no-pause'], // **Your pause button is needed** …: without one it does not play, and development says so.
  ['packages/components/dialog/README.md#c70b13a873', 'dialog-no-label'], // **Its name.** … An unnamed dialog makes development say so.
  ['packages/components/dialog/README.md#ea422d327c', 'pinned by tests/dialog.test.mjs: an alertdialog without autofocus warns dialog-alert-no-autofocus, without a description dialog-alert-no-description, once each'], // An alert dialog … development says when either is missing.
  ['packages/components/dialog/README.md#da4efd3658', 'dialog-stays-no-button'], // dismiss="none" with no button in it: development says so as it opens — tests/browser/dialog.test.js
  ['packages/components/dialog/README.md#bf1e236513', 'dialog-no-ask'], // dismiss="ask" with the plain entry: development says so as it opens — tests/dialog-package.test.mjs
  ['packages/components/dialog/README.md#b77204dae5', 'not a promise: the markup of a resizer bar, which names the dialog by aria-controls'], // **A drawer that can be resized** has a bar of `@vera-components/resizer` on its inner edge, which names the dialog:
  ['packages/components/menu/README.md#81ba35f604', 'menu-no-label'], // Give the container an `aria-label`, since no trigger names it.
  ['packages/components/icon/README.md#87b616288b', 'icon-two-sources'], // both a child <svg> and src: the child wins — development says so
  ['packages/components/icon/README.md#fe276a1ee1', 'pinned by tests/icon.test.mjs: the decorative default and the label mode switch, both ways'], // naming: aria-hidden by default, role=img + aria-label with label
  ['packages/components/spinner/README.md#883ead8029', 'pinned by tests/spinner-element.test.mjs: a busy owner keeps the spinner silent, read when the window closes; in a pending button with no pending-label both are said'], // the owner speaks; one that does not leaves the load unspoken
  ['packages/components/checkbox/README.md#a764b2c6f6', 'pinned by tests/checkbox-element.test.mjs: a host with no input warns checkbox-no-control, an input whose labels give no text checkbox-no-name, every labeled one nothing, production silent'], // In development, a host with no checkbox input warns …
  ['packages/components/format-number/README.md#6dd4cac429', 'format-number-wrong-element'], // what is written wrong is named in development | the same, and a mark on another element is named
  ['packages/components/local-time/README.md#6dd4cac429', 'local-time-wrong-element'],
  ['packages/components/relative-time/README.md#6dd4cac429', 'relative-time-wrong-element'],
  ['packages/components/progress/README.md#2b2708c419', 'progress-no-value'], // the name and the value text checked in development | the same, and …
  ['packages/components/spinner/README.md#db7ee8f3fd', 'spinner-silent'], // one with no words and no busy owner is named in development
  ['packages/components/switch/README.md#8ccb43e1a0', 'switch-no-role'], // the name checked in development | the same, and a missing role or a mark on something that is no checkbox is named
  ['packages/components/switch/README.md#395a0270d3', 'not a promise: it says why the label, which is the author\'s, should name the setting rather than the state; the element changes no label'], // Some screen readers announce a switch as a checkbox …
  ['packages/components/switch/README.md#df59672a33', 'pinned by tests/switch-element.test.mjs: a host with no input warns switch-no-control, an input whose labels give no text switch-no-name, every labeled one nothing, production silent'], // In development, a host with no checkbox input warns `switch-no-control` …
  ['packages/components/badge/README.md#4f11fbc3d0', 'not a promise: warning is a tone, not a message'], // **The tone** is the attribute's value: … warning …
  ['packages/components/badge/README.md#162f91934c', 'not a promise: warning is a tone, not a message'], // `variant` is the tone (… `warning` …)
  ['packages/components/badge/README.md#82bb6f9c0f', 'not a promise: --vera-warning is a token the page sets'], // They are the shared tokens (… --vera-warning …)
  ['packages/components/lightbox/README.md#b3c837cf59', 'not a promise: a picture that does not load says so on screen, pinned by tests/browser/lightbox.test.js'], // One that does not load says so, with a link to it and a button to try again.
  ['packages/components/meter/README.md#bc13bc39fa', 'not a promise: --vera-warning is the fill one region from the optimum'], // in the optimum region --vera-success, one region away --vera-warning …
  ['packages/components/input/README.md#954d2fa9a0', 'input-bad-shortcut'], // Development says so when it cannot read one, …
  ['packages/components/input/README.md#66aa381822', 'input-no-name'], // Development warns when the input has no accessible name.
  ['packages/components/input/README.md#0d3725c949', 'input-size-on-host'], // not size (development warns on a host size)
  ['packages/components/input/README.md#a94af9870c', 'input-reveal-not-password'], // reveal on another type does nothing, and development says so
  ['packages/components/input/README.md#45934f79f9', 'pinned by tests/browser/input.test.js: the glyph is shown, hides with the part, and another component of the same part name gets none'], // glyphs as generated content with empty alt text; named by the label
  ['packages/components/input/README.md#e45ec267c2', 'input-inner-border'], // Development warns when a rule of the page draws a border on the input inside the box.
  ['packages/components/input/README.md#3618adbe74', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/button/README.md#9fc16c6466', 'button-no-control'], // development warns when there is no control inside
  ['packages/components/checkbox/README.md#f131d840fc', 'checkbox-wrong-element'], // the name checked in development | the same, and a mark on something that is no checkbox is named
  ['packages/components/button/README.md#2debc73c63', 'button-unknown-word'], // the name checked in development | the same, and a mistyped word is named
  ['packages/components/button/README.md#e4fcc98a6f', 'button-href-on-host'], // an href on <vera-button> does nothing, and development says so
  ['packages/components/button/README.md#8d06cec0ca', 'pinned by tests/button-element.test.mjs: the accessible-name corpus says exactly its codes, and production says nothing'], // computes the accessible name and warns, once per cause
  ['packages/components/button/README.md#26cf88c09e', 'button-no-name'], // an icon button needs a name, and development warns without one
  ['packages/components/alert/README.md#db3cab0820', 'pinned by tests/browser/alert.test.js: the heading carries the severity word, and with no heading the box does'], // said as "Information:", "Success:", "Warning:" or "Error:"
  ['packages/components/alert/README.md#0131fcfc9a', 'pinned by tests/browser/alert.test.js: served is silent, added after is said once with its severity once'], // Added later, it is said once, politely
  ['packages/components/copy-button/README.md#f523894e07', 'pinned by tests/browser/copy-button.test.js: "Copied" is said once, and the feedback keeps the box and the name, and ends'], // Feedback: … "Copied" is said once
  ['packages/components/menubar/README.md#b4a6944a6a', 'menubar-navigation'], // Development warns when a bar holds links only.
  ['packages/components/popover/README.md#3deb80f61b', 'popover-no-name'], // development warns when it opens without one
  ['packages/components/repeater/README.md#788f454585', 'repeater-flat-box'], // several fields in a row need an index. Development warns.
  ['packages/components/select/README.md#c8b912d233', 'layer-order'], // Without it development warns (layer-order), and the component's defaults outrank your utilities.
  ['packages/components/toolbar/README.md#fbc4b2ce01', 'pinned by tests/toolbar.test.mjs: toolbar-no-label and toolbar-few, each raised once and quiet where it should be'], // Development warns (once, with a code) when the toolbar has no label, and when it holds fewer than three controls
  ['packages/components/signature-pad/README.md#812c92eb32', 'signature-pad-required-drawing'], // Nobody can draw from a keyboard …; development warns
  ['packages/components/toast/README.md#90cb9cd38d', 'not a promise: `warning` is the name of a variant'], // Options: variant (neutral, success, warning, danger, or a preset of yours) …
  ['packages/components/icon/README.md#4910d24a5b', 'icon-scheme'], // every scheme but relative and same-origin http(s) is refused — development says why
  ['packages/components/select/README.md#c8b912d233', 'layer-order'], // Without it development warns (layer-order), and the component's defaults outrank your utilities.
  ['packages/components/toolbar/README.md#fbc4b2ce01', 'pinned by tests/toolbar.test.mjs: toolbar-no-label and toolbar-few, each raised once and quiet where it should be'], // Development warns (once, with a code) when the toolbar has no label, and when it holds fewer than three controls
  ['packages/components/rating/README.md#57678f82de', 'rating-no-text'], // Development warns where there are none.
  ['packages/components/chip-group/README.md#f2c3e9af89', 'chip-group-no-label'], // Development warns (once, with a code) when the group has no aria-label or aria-labelledby.
  ['packages/components/icon/README.md#eaa0a70d8b', 'pinned by tests/icon-plain.test.mjs: icon-cross-origin and icon-scheme, on a <use> of the page\'s own'],
  ['packages/components/icon/README.md#ac84d828b3', 'icon-untold'],
  ['packages/components/avatar/README.md#b444dd2299', 'pinned by tests/avatar.test.mjs: who speaks, for an alt, an empty alt and no picture'], // An <img> with an alt names the avatar, …
  ['packages/components/avatar/README.md#db91c1167c', 'pinned by tests/avatar.test.mjs: avatar-no-name, avatar-no-alt and avatar-status-silent, each raised and quieted'], // In development, an avatar with no <img> and no name warns …
  ['packages/components/calendar/README.md#ce8bfe2da1', 'calendar-bad-date'], // Anything else is no date, and development says so.
  ['packages/components/calendar/README.md#7f594c424a', 'hydration-fallback'], // If the server's and the browser's language data differ, hydration renders afresh and says so.
  ['packages/components/calendar/README.md#f8492291c0', 'hydration-fallback'], // The other way round it is drawn again as the page wakes, and the console says so.
  ['packages/components/data-grid/README.md#7a4ffb86d2', 'data-grid-spans'], // colspan and rowspan: such a table is left a plain one, and development says so.
  ['packages/components/error-summary/README.md#694c6f933b', 'pinned by tests/browser/error-summary.test.js: error-summary-unreachable, for a field that is not displayed'], // disable it while it is hidden. Development warns.
  ['packages/components/format-number/README.md#c84ad9e279', 'format-number-bad-option'], // An attribute Intl refuses is left out, …
  ['packages/components/listbox/README.md#c3769d8d67', 'listbox-no-label'], // A <fieldset> and <legend> around it do not name it. Development says so.
  ['packages/components/listbox/README.md#6565d50e1f', 'not a promise: how a <vera-field> names and describes the list'], // The field's label names the list, …
  ['packages/components/listbox/README.md#600eb80dc6', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/local-time/README.md#bed4c21039', 'local-time-no-offset'], // A time with no offset names no zone, …
  ['packages/components/local-time/README.md#7c82e4efe9', 'local-time-bad-option'], // An attribute Intl refuses is left out, …
  ['packages/components/notification-center/README.md#8e5427199e', 'pinned by tests/notification-center.test.mjs: a row that arrives is said once, by its own text'], // A row that arrives is said once, politely, …
  ['packages/components/progress/README.md#4bafa57bea', 'pinned by tests/progress-element.test.mjs: progress-no-control and progress-no-name, with well-formed spellings silent'], // In development a host with none warns …
  ['packages/components/progress/README.md#643717d23e', 'progress-bad-unit'], // Its text is the element's to fill: …
  ['packages/components/progress/README.md#4f9ecdaa24', 'progress-live-value'], // Keep it out of a live region …
  ['packages/components/progress/README.md#8a6044d879', 'progress-value-markup'], // The text is written into the text node that is there, …
  ['packages/components/progress/README.md#6d6c978821', 'pinned by tests/progress-element.test.mjs: done-label is said once when a bar seen incomplete completes, one removed in that task too'], // Then it is said once, …
  ['packages/components/range/README.md#b120a840f4', 'pinned by tests/range.test.mjs: range-no-control, range-no-name and range-third-input'], // In development a host with none warns …
  ['packages/components/range/README.md#caeaf08dc6', 'range-two-scales'], // Different ones are not supported, …
  ['packages/components/range/README.md#ed5eb13c65', 'range-bad-unit'], // Its text is the element's to fill: …
  ['packages/components/range/README.md#d9940d2e4b', 'range-live-value'], // Keep the text out of a live region …
  ['packages/components/range/README.md#5ecf290288', 'pinned by tests/range-plain.test.mjs: a mark on another element, and an id nothing has'], // what is written wrong is named in development …
  ['packages/components/relative-time/README.md#8f24c47e78', 'relative-time-no-offset'], // A time needs its offset. …
  ['packages/components/relative-time/README.md#f9a934342d', 'relative-time-live'], // Keep the element out of a live region …
  ['packages/components/table/README.md#a56f50fbea', 'not a promise: what browsers are reported to do with no script'], // Without the script the browser decides …
  ['packages/components/table/README.md#f9bfb03f1f', 'table-sort-rowspan'], // A table with a rowspan in its body is refused …
  ['packages/components/table/README.md#0597fd1a8f', 'not a promise: what Chrome restyles, not a message'], // A `:has()` of your own on the body …
  ['packages/components/virtual-list/README.md#4376fa608a', 'virtual-list-too-high'], // Development says so where a list is higher.
  ['packages/components/scheduler/README.md#23537a7df3', 'pinned by tests/scheduler.test.mjs: one that goes, is hidden or is not on show is let go, and schedulerpick says so once with the reason script'],
  ['packages/components/kanban/README.md#ef90d2f581', 'pinned by tests/kanban.test.mjs: over its limit a column is marked and the move says so'], // data-limit="3": a whole number of cards; over it …
  ['packages/components/kanban/README.md#7130eae2fd', 'kanban-bad-limit'], // Any other value is no limit, and a development warning says so.
  ['packages/hooks/README.md#0048e2c212', 'pinned by tests/kanban.test.mjs: a page whose framework makes the card anew, the one with its id is said'], // Where the page cancels and its framework makes the item anew, …
  ['packages/components/tree/README.md#2c228a1f40', 'pinned by tests/tree-verbs.test.mjs: leaving keeps a valid, changed name, and puts an invalid one back and says so'], // leaving it | keeps a name that is valid …
  ['packages/components/tree/README.md#2a9f7d8e18', 'tree-rename-label'], // A label with text in two places, or none, is not renamed: …
  ['packages/components/tree/README.md#1e92309088', 'tree-value-twice'], // Values in a form tree must be unique, since the form submits values, not items …
  ['packages/components/tree/README.md#6084e6db7d', 'tree-value-from-text'], // Give items a `data-value`: a rename, a translation or an edited label changes the text …
  ['packages/components/tree/README.md#7fdf1c5677', 'tree-form-too-late'], // **Import the form entry before any other tree import**: …
  ['llms.txt#c5ee82cf78', 'pinned by tests/renderer-until.test.mjs: a rejection is the platform\'s unhandled rejection, with the fallback kept (the child-process row)'], // A rejection keeps the fallback and the BROWSER reports it (unhandled: console + `unhandledrejection`); …
  ['packages/components/select/README.md#07690d6ba3', 'pinned by tests/docs-recipes.test.mjs: the page with the select imported before wire() prints one no-renderer and draws nothing (the CONTROL row of select\'s CDN page)'], // The select is loaded by `await import()` because … draws nothing (core warns once, `no-renderer`).
  ['packages/renderer/README.md#4f2635a426', 'pinned by tests/renderer-until.test.mjs: continuity, a dropped late answer, removal, a non-promise, and a rejection reported by the platform — each its own row'], // Make the promise in the setup, as above; … - **A rejection** keeps the fallback, and the browser reports it …
  ['llms.txt#0c95a412f0', 'css-no-scope'],
  ['llms.txt#92b9422c54', 'css-refused'], // `:wrapper` = the parent when it is a part …: refused, the rest delivered, development names it
  ['llms.txt#e7d5a164fe', 'css-keyframes-keyword'], // a keyword as the name is renamed too, with that keyword in `animation` (development warns)
  ['packages/styles/README.md#b5672cc5a1', 'css-keyframes-keyword'], // one named by a keyword is renamed too …; development says so
  ['packages/styles/README.md#30ca257004', 'css-refused'], // Siblings …, a compound before it and an unknown character after it are refused, and development names the selector // No `@scope` in the engine: nothing delivered, one development warning
  ['packages/styles/README.md#3556d11db2', 'pinned by tests/browser/styles-scoped-css.test.js: :wrapper styles the part parent and not the element under it; with no part parent it styles the element itself (CONTROL)'], // - **Parent styling.** `:wrapper` names the element's parent when the parent is a part …
  ['packages/styles/README.md#2ffbc7e4d7', 'pinned by tests/styles-scoped-css.test.mjs: an authored hash, an empty and a blank text deliver nothing (a real text, the CONTROL, does); an element moved into a shadow root is restyled there once its attribute is written again, and the document\'s copy goes at the frame'], // An authored hash styles nothing. - **A styled element moved into a shadow root or another document** carries its rules …
]);

const codes = new Set(
  packageFiles('diagnostics.json').flatMap((file) => JSON.parse(read(file)).entries.map((entry) => entry.code))
);
/** The motion spec's fixtures count: `motion-spec-corpus` asserts every code they list, in order. */
const testSources = [
  ...globSync('tests/*.test.mjs', { cwd: root }),
  ...globSync('tests/browser/*.test.js', { cwd: root }),
  ...globSync('docs/motion-spec/fixtures/*.json', { cwd: root }),
]
  .filter((file) => !file.endsWith('docs-diagnostic-claims.test.mjs'))
  .map(read)
  .join('\n');

if (process.env.VERA_CLAIMS_PRINT)
  for (const [k, sentence] of found) console.log(`  ['${k}', ${JSON.stringify(CLAIMS.get(k) ?? '?')}], // ${(process.env.VERA_CLAIMS_PRINT === 'full' ? sentence : sentence.slice(0, 110))}`);

test('the pattern still finds promises — a silent extractor would pass everything below', () => {
  assert.ok(found.size > 50, `found only ${found.size}`);
  assert.ok([...found.values()].some((s) => s.includes('static styles') && s.includes('renders unstyled')), 'the styles README promise that started the pass');
});

test('every promise sentence is entered — a new or reworded one is checked against the code before it lands', () => {
  const missing = [...found].filter(([k]) => !CLAIMS.has(k)).map(([k, s]) => `${k} — ${s.slice(0, 160)}`);
  assert.deepEqual(missing, [], 'enter each with its code, "pinned by tests/<file>: why", or "not a promise: why"');
});

test('every entry still has its sentence', () => {
  assert.deepEqual([...CLAIMS.keys()].filter((k) => !found.has(k)), [], 'a sentence was reworded or removed: re-enter it under its new key');
});

test('every cited code exists in a diagnostics table and some test asserts it; every pinning test exists', () => {
  for (const [k, value] of CLAIMS) {
    if (value.startsWith('not a promise:')) continue;
    /** A pin may name a browser row (`tests/browser/<file>`): the look is only readable in an engine. */
    const pinned = value.match(/^pinned by (tests\/(?:browser\/)?[\w.-]+): ./);
    if (pinned) {
      assert.ok(existsSync(root + pinned[1]), `${k} is pinned by ${pinned[1]}, which does not exist`);
      continue;
    }
    if (value.startsWith('pinned by')) assert.fail(`${k}: "pinned by tests/<file>: why" — ${value}`);
    assert.ok(codes.has(value), `${k} cites \`${value}\`, which no diagnostics.json defines`);
    assert.ok(testSources.includes(value), `${k} cites \`${value}\`, which no test names — a promise nothing checks`);
  }
});

