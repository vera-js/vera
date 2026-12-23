/**
 * **`@verajs/motion`'s refusals, keyed by code — DEVELOPMENT ONLY** (2026-10-09). Referenced only
 * behind `__DEV__`, so a production bundle drops it whole. Motion's prose lived in the directives engine's table until
 * now, so `@verajs/motion` used on its own — the embedders it was cut out for — printed a bare code with no sentence
 * even in development. Two readers now: motion's own fallback reporter (`schema.ts`, before any engine is wired), and
 * the directives engine, which a first-party embedder hands this table at wiring (`seams.prose`) so a refusal reads the same
 * sentence through either route. `scripts/sync-diagnostics.mjs` publishes it as `packages/motion/diagnostics.json`.
 */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  /**
   * Motion arrived from the retired motion package with a different convention: every refusal
   * funneled through one `motion-refused` code carrying a composed sentence, with a shortened
   * production variant beside it that still shipped. So its words could not fold and none of them
   * could be addressed — one docs page and one inspector row for the whole pack. `where` is the key
   * path a nested refusal accumulates (`opacity`, then `opacity: [0 50%]`), rendered here so no
   * caller composes the prefix itself.
   */
  'motion-no-value': () => [
    'motion: no value — name a preset or write an object.',
    "Give it a preset's name, or a braced object such as { keyframes: { opacity: '0% 0, 100% 1' } }.",
  ],
  'motion-ssr-not-a-page': () => [
    'renderMotion takes the rendered page as a full document, and this one has no <head> — the server DOM\'s ' +
    'global document is not the page (a render returns a string), and an XML document has none.',
    "Parse the rendered page into a document first — parsePage(html) from @verajs/ssr, or new JSDOM(html).window.document for a page it declines — and pass that.",
  ],
  'motion-not-object': () => [
    'motion: the braced form must be an object of keys.',
    'Wrap the keys in braces — { keyframes: { … }, ease: … }; a list or a bare value is not the braced form.',
  ],
  'motion-keyframes-not-object': () => [
    'motion: keyframes takes an object of properties.',
    "Write keyframes: { opacity: '0% 0, 100% 1' }.",
  ],
  'motion-property-at-top-level': (key) => [
    `${key} is a property, and properties are written inside keyframes.`,
    `Move it: keyframes: { ${key}: … }. The top level holds settings — ease, anchor, scroll, play.`,
  ],
  'motion-setting-in-keyframes': (key) => [
    `${key} is a setting, and settings are written outside keyframes.`,
    `Move it up one level, beside keyframes rather than inside it.`,
  ],
  'motion-not-html': (tag) => [
    `motion is on a <${tag}>, which this library cannot measure — it reads offsetTop and ` +
    'offsetHeight, which only HTML elements have.',
    'Animate a wrapper around it instead.',
  ],
  'motion-parse-failed': (detail) => [
    `motion: could not parse — ${detail}.`,
    'If a value is text (keyframes, lengths, easings) it has to be quoted.',
  ],
  'motion-preset-unknown': (where, text) => [
    `${where ? `${where}: ` : ''}"${text}" is not a preset any wired pack knows.`,
    'Presets are a pack, so this list is whatever you wired — check that one, not a built-in list.',
  ],
  'motion-progress-property-taken': (name) => [
    `${name} is already registered with a different type, so progress written to it will not ` +
    'interpolate — a play on this element snaps instead of easing.',
    'Pick an unregistered name in progress:, or align your own @property registration to <number>.',
  ],
  'motion-pack-unwired': (where, key, pack) => [
    `${where ? `${where}: ` : ''}"${key}" belongs to the ${pack} pack, which is not wired.`,
    `Wire it: wireDirectives([motion, ${pack}]).`,
  ],
  'motion-presets-unwired': (where, text) => [
    `${where ? `${where}: ` : ''}"${text}" needs a preset pack, and none is wired.`,
    "Wire one beside motionHost: wireDirectives([motionHost, presets]) — or your own (motion and motionLite carry presets).",
  ],
  'motion-preset-pack-broken': (where, text) => [
    `${where ? `${where}: ` : ''}a preset pack failed while resolving "${text}".`,
    'The pack is at fault, not the name — the other wired packs were still asked.',
  ],
  /** A motion module wired through the full `@verajs/directives` (`host/kernel.ts`). */
  'motion-needs-kernel': () => [
    'motion is wired through a wireDirectives that is not the kernel\'s: the full @verajs/directives has none of what motion is built on.',
    "Import wireDirectives from '@verajs/directives/core'. Where the page uses directives too, wire their packs beside motion there: wireDirectives([motion, expressions, reactivity, interactions]), each from its own entry.",
  ],
  /** The lean host (`@verajs/motion/host`): an element with no `play` and no page default, which only the scroll
   *  driver could read; a host with no driver wired; a value that can fetch, refused unless the page allows URLs. */
  'motion-no-play': () => [
    'motion: no play and no page default, so nothing says how long this plays.',
    'Give it play: 0.6, or set the page default with motion({ play: 0.6 }) (motionHost on ./host).',
  ],
  /** A lean server pass (`@verajs/motion/host-ssr`) on a page whose wire holds kinetics: its elements are left unserved. */
  'motion-ssr-kinetics-unwired': (entry) => [
    `motion: this page wires kinetics, and this server pass serves none of its elements, so they are left for the client.`,
    `Import renderHostMotion from ${entry} to serve them with the rest.`,
  ],
  /** Two server calls on one document: the second leaves what the first served. */
  'motion-ssr-served-twice': (other) => [
    `motion: this document was already served by ${other}, so this call left those elements as they were.`,
    'Serve a page with one call: renderHostMotion, or renderMotion for its own options.',
  ],
  'motion-ssr-no-host': () => [
    'motion: renderHostMotion was given no lean host in its wire, so it served nothing.',
    'Pass the array the page wires: renderHostMotion(document, { wire: [motion] }).',
  ],
  'motion-no-driver': (module: string) => [
    `motion: no ${module} driver is wired, so this element waits.`,
    `Wire it beside the host: wireDirectives([motionHost, ${module}]), or wire motion, which carries every driver.`,
  ],
  'motion-positioning-refused': (key) => [
    `${key}: this key positions the element, which is refused by default — it could take the element out of the flow.`,
    'Pass motion({ allowPositioning: true }) (motionHost on ./host) if this markup is yours.',
  ],
  'motion-url-refused': (key) => [
    `${key}: this value can load a URL, which is refused by default — an attribute that fetches can report that a page was viewed.`,
    'Pass motion({ allowUrls: true }) (motionHost on ./host) if this markup is yours.',
  ],
  'motion-no-such-key': (where, meant) => [
    `${where}: no such key.`,
    meant ? `Did you mean ${meant}?` : 'Check the spelling, or wire the module that provides it.',
  ],
  /* The scroll driver's own refusals (`@verajs/motion/kinetics`), carried from the retired September motion pack. */
  'motion-sensor-self-feed': (when) => [
    `this element senses its own position (in-view) while "when: '${when}'" gates an animation that MOVES it; if the sensor feeds that gate, the trigger line can sit inside the element's own travel and it wiggles at frame rate.`,
    'Put data-vd-in-view on an untransformed wrapper; the box then animates without ever crossing its own line.',
  ],
  'motion-group-on-member': () => [
    'motion-group configures a REGION for descendants; the element carrying it animates in the region above.',
    "Move motion-group to an ancestor of the animated elements, or move this element's motion to a child inside the region.",
  ],
  'motion-group-not-object': () => [
    'motion-group takes a braced object.',
    "Write the keys inside braces, such as { axis: 'horizontal' }.",
  ],
  'motion-group-parse-failed': (detail) => [
    `motion-group could not parse: ${detail}`,
    'Check the braces, quotes and commas in the motion-group value.',
  ],
  'motion-group-axis': (key) => [
    `motion-group ${key}: is 'vertical' or 'horizontal'.`,
    "Write 'vertical' or 'horizontal', or leave it out for vertical.",
  ],
  'motion-group-scroller': (key) => [
    `motion-group ${key}: is a selector matching one element on the page.`,
    "Write a selector that matches exactly one scrolling element, such as '#main', or leave it out to follow the window.",
  ],
  'motion-group-duration': (key) => [
    `motion-group ${key}: must be a number from 0 to 3600.`,
    'Write a plain number from 0 to 3600, without units, or leave it out for the default.',
  ],
  'motion-group-unknown-key': (key) => [
    `motion-group has no key ${key}; it is ignored.`,
    'A group takes axis, scroller, inertia, inertia-ease, ease and translate-z-fix.',
  ],
  'motion-group-translate-z-fix': (key) => [
    `motion-group ${key}: is true or false; using the page's value.`,
    "Write true or false, or leave it out to use the page's value.",
  ],
  'motion-breakpoint-unusable': (name) => [
    `breakpoint ${name} is not a usable [min, max]; ignoring it.`,
    'Give each breakpoint a [min, max] pair of numbers with min at most max; null as max means no upper end.',
  ],
  'motion-option-not-boolean': (key, given) => [
    `${key} must be true or false, not ${given}; using the default.`,
    'Pass true or false, or leave the option out for its default.',
  ],
  'motion-option-unusable': (name, given, fallback) => [
    `${name} ${given} is not usable; ${fallback ? `using ${fallback}.` : 'ignoring it.'}`,
    "Check the value against the option's documented values, or leave the option out.",
  ],
  'motion-onprogress-not-fn': () => [
    'onProgress is not a function; ignoring it.',
    'Pass a function, or leave onProgress out.',
  ],
  'motion-onprogress-threw': () => [
    'onProgress threw, so it is being ignored from here on.',
    'Fix the error inside onProgress and reload; the motion keeps running without the callback.',
  ],
  /* `@verajs/motion/split`'s refusals, carried from the retired September motion pack. */
  'split-no-animation': () => [
    'split needs an animation to give the pieces.',
    'Put a data-vd-motion on this element.',
  ],
  'split-pin-dropped': () => [
    'pin would move to each piece when the text is split, and a piece cannot hold the container.',
    'Put it on a wrapper around this element instead. It is dropped here.',
  ],
  'split-bad-mode': (mode) => [
    `split takes chars, words or lines — not "${mode}".`,
    'Write split="chars", split="words" or split="lines".',
  ],
  'split-has-comments': () => [
    'split needs plain text, not comments.',
    'A comment is how other libraries anchor themselves in a page, so splitting would destroy it.',
  ],
  'split-has-markup': () => [
    'split needs plain text, not nested markup.',
    'Put split on an element whose content is text only, or on each child that holds the text.',
  ],
  'split-bidi-opposed': () => [
    "split: this text runs against the paragraph's direction, and split pieces keep source order — " +
    'the bidi reordering that makes it read correctly is lost.',
    'Split an element whose direction matches the text instead.',
  ],
  'split-too-many': (mode, count, cap) => [
    `split="${mode}" would make ${count} pieces, over the ${cap} limit.`,
    'Split by a coarser unit (words or lines instead of chars), or put split on a shorter text.',
  ],
  /** Said for a key only the full scroll driver runs, on a played element (the host) and on one ./scroll-css scrubs
   *  (it refuses the full driver's keys): true for both, as the element HAS `play: 'scroll'` in the second. */
  'motion-key-other-driver': (key) => [
    `"${key}" belongs to a scrub, run by @verajs/motion/kinetics on an element with play: 'scroll'; this element is played once.`,
    `To use it, give the element play: 'scroll' and wire @verajs/motion/kinetics beside the scroll driver; otherwise remove "${key}".`,
  ],
  /** A key the CSS driver cannot play, on a page without kinetics: the element plays without that key. */
  'motion-needs-keyframes': (key) => [
    `"${key}" has steps a transition cannot pass through, so this element plays without them.`,
    'Wire @verajs/motion/keyframes in the same call as the host (@verajs/motion/kinetics plays them too).',
  ],
  'motion-loop-value': (text) => [
    `loop: '${text}' is not a repeat, so this element plays once.`,
    "Write a whole number or infinite, then alternate, then gap and its seconds, in that order: 'infinite alternate gap 0.5'.",
  ],
  'motion-loop-with': (key) => [
    `"loop" cannot run beside ${key}, so this element plays without it.`,
    `Take out one of the two: a loop repeats a timed play, which ${key} is not.`,
  ],
  'motion-needs-kinetics': (key) => [
    `"${key}" is played only by @verajs/motion/kinetics, which is not wired, so this element plays without it.`,
    `Wire kinetics beside the driver to play "${key}"; an element already playing moves to it when it is wired.`,
  ],
  /** Kinetics wired with no scroll or pointer driver: it only adds to one, so the element waits for it (Brian, 2026-12-20). */
  'motion-kinetics-without-driver': (module) => [
    `kinetics is wired, but it plays an element only through a ${module} driver, and none is wired, so this element waits.`,
    `Wire the driver beside it: wireDirectives([motion, kinetics]), or [motionHost, ${module}, kinetics].`,
  ],
  /** `pin` and `anchor` change where the element is, so without kinetics it is held rather than played elsewhere. */
  'motion-held-for-kinetics': (key) => [
    `"${key}" is played only by @verajs/motion/kinetics, which is not wired, and without it the element would move in the wrong place, so it waits.`,
    `Wire kinetics beside the driver; the element starts when it is wired.`,
  ],
  'motion-unusable-value': (where) => [
    `${where}: not a value this key can use.`,
    "Check the key's documented values; the key is ignored until its value is one of them.",
  ],
  /** Said where the engine gates device orientation behind a permission (Safari): the drivers never ask for it. */
  'motion-tilt-permission': () => [
    'a tilt source (tilt-x, tilt-y) gets no readings here until the page asks for them: this browser sends device orientation only after DeviceOrientationEvent.requestPermission() is called in a tap, and motion never asks. Until then the element rests at its center.',
    "Ask in a tap the visitor makes for it, e.g. button.addEventListener('click', () => DeviceOrientationEvent.requestPermission()).",
  ],
  'motion-quote-the-value': (where, key) => [
    `${where}: quote the value — keyframe strings are text.`,
    `Like ${key}: '0% 0, 100% 1'.`,
  ],
  'motion-nested-needs-frames': (where) => [
    `${where}: the nested form needs frames.`,
    "Like { frames: '0% 0, 100% 1', ease: 'ease-in' }.",
  ],
  'motion-nested-unknown': (where) => [
    `${where}: not part of the nested form.`,
    "Check the key's spelling against the nested form's keys, or move it to the level it belongs to.",
  ],
  'motion-setting-not-plain': (where) => [
    `${where}: a setting takes a plain value.`,
    'Write one string, number or boolean here, not an object or a list.',
  ],
  'motion-setting-boolean': (where) => [
    `${where}: must be true or false.`,
    'Write true or false.',
  ],
  'motion-setting-easing': (where) => [
    `${where}: is not an easing name or a cubic-bezier().`,
    "Use a named easing such as 'ease-out', or cubic-bezier(x1, y1, x2, y2).",
  ],
  'motion-setting-origin': (where) => [
    `${where}: is not a transform-origin.`,
    "Write it as CSS transform-origin takes it, such as 'center', 'top left' or '50% 0'.",
  ],
  'motion-setting-offset': (where) => [
    `${where}: is not a length or a percentage.`,
    "Write a length such as '80px' or a percentage such as '20%'.",
  ],
  'motion-setting-selector': (where) => [
    `${where}: is not a selector this library will use — :has() and a few others are refused.`,
    'Use ids, classes, attributes and tag names, with every quote and bracket closed. Only when: takes a list with commas.',
  ],
  'motion-setting-alignment': (where) => [
    `${where}: is not "<edge> <viewport position>".`,
    'One token means the leading edge: \'70%\' is \'start 70%\'.',
  ],
  'motion-setting-range': (where) => [
    `${where}: is not one or two comma-separated positions.`,
    "scroll: '70%, 50%' scrubs between them; with play: they are the in and out thresholds.",
  ],
  'motion-setting-length': (where) => [
    `${where}: is not a length — use px, rem, em, %, vh or vw.`,
    "Write a number with one of those units, such as '40px' or '10vh'.",
  ],
  'motion-setting-number': (where, range) => [
    `${where}: must be a number${range}.`,
    'Write a plain number, without units or quotes.',
  ],
  'motion-setting-progress': (where) => [
    `${where}: is not a custom property name (--like-this).`,
    "Name a custom property that starts with two dashes, such as '--progress'.",
  ],
  'motion-setting-perspective': (where) => [
    `${where}: must be a positive length — zero and negatives are invalid CSS, and an invalid ` +
    'perspective() silently kills the whole transform.',
    "Write a positive length such as '800px', or leave perspective out.",
  ],
  'motion-setting-function': (where) => [
    `${where}: is not a registered function's NAME — bare identifier, no parentheses, never code.`,
    'Register the function from page code with wireFunctions({ name: fn }) and write only its name here.',
  ],
  'motion-setting-hold': (where) => [
    `${where}: is not a rest point — use 'start', 'end' or a progress from 0 to 1.`,
    "Write 'start', 'end' or a number between 0 and 1, such as 0.5.",
  ],
  'motion-hold-transition-number': () => [`a played transition rests at its start or its end, not between: there are no keyframes to stop at.`, `Use hold: 'start' or 'end'.`],
  'motion-setting-module-refused': (where) => [
    `${where}: was refused by the module that owns it.`,
    'Check the value against the documentation of the module that registered this key.',
  ],
  'motion-band-suffix-retired': (property, band) => [
    `a \`-${band}\` key suffix is no longer read — write the band in the value instead.`,
    `keyframes: { ${property}: '…; [${band}]: …' }`,
  ],
  'motion-band-bad': (where, segment) => [
    `${where ? `${where}: ` : ''}${segment} is not a usable band.`,
    'Write a band as [min-max]: keyframes, or [name]: keyframes for a named breakpoint, with nothing between the ] and the colon.',
  ],
  'motion-second-base': (where, segment) => [
    `${where ? `${where}: ` : ''}${segment} — an unbracketed segment is the base, and there is already one.`,
    'Keep one unbracketed segment as the base and put every other segment in a [range]: band.',
  ],
  'motion-duplicate-position': (where, position) => [
    `${where ? `${where}: ` : ''}two keyframes at ${position} — the later one is used.`,
    'Either a position is written twice, or a positionless stop landed on an explicit 100%. ' +
      'An ALL-positionless list spreads evenly instead, so give every stop a position or none.',
  ],
  'motion-mixed-units': (where, first, used) => [
    `${where}: ${first} and ${used} in one animation; ${used} is used throughout.`,
    'Write every keyframe of this property in one unit.',
  ],
  'motion-bad-position': (where, segment, min, max) => [
    `${where ? `${where}: ` : ''}${segment} — the position must be ${min} to ${max}% or a length in vh, vw, px or rem.`,
    'Write a percentage inside that range, such as 50%, or a length such as 40vh.',
  ],
  'motion-bad-unit': (where, segment, key, unit, takes) => [
    `${where ? `${where}: ` : ''}${segment} — ${key} does not take ${unit}.`,
    `It takes ${takes || 'a plain number'}.`,
  ],
  'motion-out-of-range': (where, segment, key, low, high) => [
    `${where ? `${where}: ` : ''}${segment} — ${key} takes ${low} to ${high}.`,
    'Use a value inside that range.',
  ],
  'motion-past-bound': (where, segment, value, bound) => [
    `${where ? `${where}: ` : ''}${segment} — ${value} is past the bound this library writes; values stop at ${bound}.`,
    'Use a value within the bound, so the keyframe says what is drawn.',
  ],
  'motion-bad-value': (where, segment) => [
    `${where ? `${where}: ` : ''}${segment} is not a value this property can use.`,
    "Check the property's documented values and units.",
  ],
  'motion-no-keyframes': (where) => [
    `${where ? `${where}: ` : ''}no keyframes.`,
    "Write a keyframe list, such as '0% 0, 100% 1'.",
  ],
  'motion-too-many-bands': (where, cap) => [
    `${where ? `${where}: ` : ''}more than ${cap} bands.`,
    'Merge bands that share keyframes; the bands past the limit are dropped.',
  ],
  'motion-too-many-keyframes': (where, cap) => [
    `${where ? `${where}: ` : ''}more than ${cap} keyframes.`,
    'Use fewer keyframes, and let the easing shape the motion between them.',
  ],
  'motion-function-unknown': (name) => [
    `function: '${name}' names no registered function.`,
    `Register it from page code, before elements activate: wireFunctions({ ${name}: (el, p) => { … } }).`,
  ],
  'motion-function-threw': (name, error) => [
    `function '${name}' threw and is disabled for this element. ${error}`,
    'Fix the error in the function and reload; it stays disabled on this element until then.',
  ],
  'motion-function-redefined': (name) => [
    `wireFunctions: '${name}' is already registered; the first registration wins.`,
    'Rename one of them — a silent override would leave one module believing its function runs.',
  ],
  'motion-function-not-function': (name, kind) => [
    `wireFunctions: '${name}' is ${kind}, not a function or a { run, setup } module; ignoring it.`,
    'Pass a function, or a module object with a run function (and optionally setup).',
  ],
  /** The image-sequence tick's five refusals — one code each (they were one code carrying a whole sentence). */
  'motion-sequence-canvas': () => [
    'frame needs a <canvas> element.',
    'Put the sequence on a <canvas>: it draws each frame into one.',
  ],
  'motion-sequence-url': (url) => [
    `frame-url "${url}" is missing or not permitted.`,
    'Give a same-origin frame-url, or allow its origin where the module is wired: sequence({ allowedOrigins: [...] }).',
  ],
  'motion-sequence-count': (count) => [
    `frame-count must be a positive number — got "${count}".`,
    'Write the number of frames in the sequence: frame-count: 120.',
  ],
  'motion-sequence-load': (failed) => [
    `frame-url: nothing loaded, starting with ${failed}.`,
    'frame-url is a PREFIX — check it ends with the folder\'s slash, and that the first frame exists there.',
  ],
  'motion-sequence-context': () => [
    'this canvas has no 2D context.',
    'A canvas already given another context (webgl, bitmaprenderer) cannot give a 2D one — give the sequence its own <canvas>.',
  ],
  'motion-perspective-bad': (perspective) => [
    `perspective: "${perspective}" is not a length CSS will take — it must not be negative or a percentage.`,
    'An invalid perspective() drops the whole transform, so nothing on this element would animate.',
  ],
  'motion-when-blind': (when, blind) => [
    `when: "${when}" uses ${blind}, which only CSS sees, and this element is driven by script, which re-reads a selector when an ` +
    'attribute changes. It animates on scroll instead.',
    'Give it a timed play from a start to an end (play: 0.3, two values a key, no run-once), which gates in CSS. ' +
    ':visited can gate nothing: browsers let it change colors alone.',
  ],
  'motion-pointer-duplicate': (source: string) => [`the pointer chain lists "${source}" twice.`, `Each source may appear once — first-available-wins needs no repeats.`],
  'motion-pointer-rest-token': () => [`"rest" is not a chain entry — it is every chain's implicit floor.`, `Remove it; when nothing is available, the first source's rest value holds.`],
  'motion-pointer-scroll-first': () => [`"scroll" leads the chain, and scroll is always available — nothing after it can ever drive.`, `Put the pointer source first: pointer: 'x, scroll'.`],
  'motion-pointer-unreachable': (tail: string) => [
    `after "scroll", ${tail} can never drive — scroll is always available.`,
    "End the chain at 'scroll': put the other sources before it.",
  ],
  'motion-pointer-with-scroll': () => [`\`pointer\` and the \`scroll\` setting are two competing drivers.`, `Compose them as a chain instead: pointer: 'x, scroll'.`],
  'motion-pointer-with-stagger': () => [
    `\`stagger\` does not compose with a pointer source yet (deferred from v1).`,
    'Use pointer without stagger, or stagger with a scroll source.',
  ],
  'motion-setting-pointer': () => [
    `pointer takes 'x', 'y', 'distance', or a tilt with its module wired, optionally chained with a trailing 'scroll' — like pointer: 'x, scroll'.`,
    "Write 'x', 'y' or 'distance', optionally followed by ', scroll'; 'tilt-x' and 'tilt-y' need @verajs/motion/tilt wired beside the pointer driver.",
  ],
  'motion-play-with-inertia': () => [
    'play and inertia name the same transition, so only one of them can be in force.',
    'Keep play for a timed playthrough, or inertia for a smoothed scrub.',
  ],
  'motion-inertia-ease-at-zero': () => [
    'inertia-ease does nothing at inertia: 0 — it shapes the catch-up, and 0 means the values ' +
    'track scroll exactly with no transition to shape.',
    'Raise inertia, or use ease.',
  ],
  'motion-stagger-no-descendants': () => [
    'stagger needs animated descendants — it goes on the parent.',
    'Move stagger to the parent whose children carry motion, or give its children motion of their own.',
  ],
  'motion-css-overridden': (property: string, got: string) => [
    `an author rule outranks the generated CSS: computed ${property} is ${got}, not this element's generated value — the animation sits still and the cascade is doing exactly what CSS does.`,
    `Find the winning rule in devtools (the generated selectors are 0-2-0, doubled on purpose); lower its specificity, drop the !important, or scope it away from [data-vm-motion] elements.`,
  ],
  /** Out of contract: CSS cannot tell a JS-set attribute from an authored one, so a marker typed
   *  into static markup switches reduced motion off for a visitor who asked for it, with no JS. */
  'motion-force-authored': (marker: string) => [
    `${marker} is present in the markup. It is written by enableMotion() and must not be authored: reduced-motion visitors lose the neutralizer even with JavaScript off.`,
    'Remove it from the markup; enableMotion() writes it when it runs.',
  ],
  'motion-gate-oscillating': (when: string) => [
    `the "when: '${when}'" gate flipped five times in ~a second — a feedback loop (usually: the animation moves the element across its own sensor line). Held at the last state until it settles.`,
    `Sense an untransformed wrapper instead of the animated element, or move the trigger line outside the element's own travel.`,
  ],
  'motion-module-threw': (point) => [
    `a wired module threw in ${point}; the rest of the chain still ran.`,
    'Fix the error the module throws at that point.',
  ],
  'motion-not-a-module': (given) => [
    `wiring was given something that is not a vocabulary module: ${given}`,
    'Pass a vocabulary module — the object a module package exports — or an array of them.',
  ],
  'motion-vocabulary-replaced': (key, kind) => [
    `wiring replaced the "${key}" ${kind}, which was already registered.`,
    'The earlier one is gone, for every element on the page.',
  ],
  'motion-vocabulary-factory-threw': (detail) => [
    `a module factory threw while wiring: ${detail}`,
    'Fix the error the factory throws, or call it with the options it requires.',
  ],
  'motion-setting-and-property': (key) => [
    `wiring was given "${key}" with both a type and a category.`,
    'A setting declares a type and a property declares a category; one descriptor cannot be both.',
  ],
  'motion-property-writes-nothing': (key) => [
    `wiring was given the property "${key}" with no cssProperty, cssFunction or apply, so it has no way to write anything.`,
    'Give the property a cssProperty, a cssFunction or an apply function.',
  ],
  /** Development only: activation runs in phases across a batch, and a record field read before its batch's write
   *  pass would read a value that is not the element's yet. Unreachable from the public API. */
  'motion-read-before-batch': (key) => [
    `${key} was read before its activation batch finished.`,
    'This should be unreachable — please report the value that did this.',
  ],
  'motion-invalid-css': (key, value) => [
    `${key}: this browser cannot read "${value}", so it drops that value and the element does not move through it.`,
    `Write a value CSS takes for ${key}, and check that ${key} is a CSS property or one of motion's own keys.`,
  ],
  'motion-ssr-needs-layout': () => [
    'a keyframe placed in px or vh needs the page\'s layout, which a server does not have, so this element is not served: it ' +
    'shows its own CSS until the script runs, then jumps to its first frame.',
    'Place its keyframes in %, or give the element its first frame in your own CSS.',
  ],
  'motion-regenerate-failed': () => [
    'a re-measure produced no rules for this element; keeping the previous ones.',
    'This should be unreachable — please report the value that did this.',
  ],
  'motion-inexpressible': () => [
    'this value has no CSS spelling: two eases that would both write one property (inside filter, ' +
    'one transform longhand, or a transform with skew, perspective, two rotations or scale beside ' +
    'scale-x/scale-y), or a third-party discrete hold.',
    'Give those properties one ease, and CSS carries it.',
  ],
  /** Misaligned stops on one composite property under a non-linear ease: the element still moves,
   *  linearly, and this names the curve it lost — omni reports the same shape with the same code. */
  'motion-ease-misaligned': (where) => [
    `${where}: these stops misalign on one composite property (filter, one transform longhand, or a ` +
    'transform the independent properties cannot hold), which no CSS spelling carries under this ease, so it runs linear.',
    'Put these properties on the same stops, or give each its own ease.',
  ],
  'motion-unsupported': () => [
    'required APIs unavailable, animation disabled.',
    'Nothing to fix in the markup: the content stays as authored and readable, without animation, where these APIs are missing.',
  ],
  /** Two distinct rule bodies derived one 64-bit name. The second is refused rather than allowed
   *  to overwrite — an element wearing another animation is the failure this prevents. */
  'motion-rule-name-collision': (name) => [
    `two different animations derived the same rule name (${name}), so the second was not applied`,
    'a rule name is the hash of the CSS it names, so this should be unreachable — please report it.',
  ],
  'motion-sequence-origins-not-list': (kind) => [
    `sequence allowedOrigins must be a list, not ${kind}; ignoring it.`,
    'Write one origin as a list of one, for example ["https://cdn.example"].',
  ],
  'motion-sequence-origin-not-url': (entry) => [
    `sequence allowedOrigins entry ${entry} is not a url; ignoring it.`,
    'Write the full origin, for example "https://cdn.example".',
  ],
  'motion-path-no-selector': () => [
    'path needs path-selector — offset-distance travels along nothing without it.',
    'Add path-selector, naming the element whose path the motion follows.',
  ],
  'motion-path-selector-bad': (selector, why) => [`path-selector '${selector}' ${why}`, 'path does nothing.'],
};
