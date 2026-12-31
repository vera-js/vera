/**
 * A name that has been removed must not still be taught.
 *
 * This is the half of documentation drift that no other check reaches.
 * `tests/docs-imports.test.mjs` verifies every documented `import { … }` names a real export, and
 * `tests/docs-recipes.test.mjs` executes the blocks marked `<!-- recipe -->` — but most
 * instructional blocks are deliberately fragmentary, and API names live in **prose** as much as in
 * code. When `insert` became `wire` and `setRenderer` was deleted, 23 references stayed behind
 * across `llms.txt`, four package READMEs and `docs/ARCHITECTURE.md`, including two API-table rows
 * and the line "`setRenderer` is the only wiring". Every suite was green throughout.
 *
 * The list is the mechanism: **removing an API means adding its name here.** That is one line at the
 * moment the knowledge exists, and it converts "we remembered to grep the docs" into something the
 * gate refuses to let through.
 *
 * A removed name may still be *discussed* — release notes and design docs have to say what changed —
 * so a **paragraph** that also carries one of `HISTORICAL` is allowed. That is how every legitimate
 * mention in the tree currently reads, and it is deliberately narrow: it admits an explanation and
 * not an instruction.
 *
 * The unit is the paragraph rather than the line because prose wraps: "There is no repair function
 * for that any more. `connectInserts`, which replayed one registry's chains into another, **was
 * removed**…" carries its marker two lines below the name, and demanding they share a line would
 * push authors into contorted sentences to satisfy a test.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, relative } from 'node:path';
import { walkFiles, readIfPresent } from './walk.mjs';
import { fsPath } from '../scripts/fs-path.mjs';

/** Name -> what to use instead, so the failure carries the fix rather than just the complaint. */
const REMOVED = {
  /** Select's create-row text override (2026-11-25): the shared look derives it from the accent and the text color. */
  '--vera-accent-strong': '--vera-accent (the create row mixes it toward --vera-fg)',
  'deep: false': 'signal(value) for a value held as it is; a store is always deep',
  setRenderer: 'wire(renderer)',
  connectInserts: 'wire([router]) — the router is handed core’s registry',
  setAutoloader: 'wire(autoloader(…))',
  initAutoloader: 'autoloader(…)',
  domRender: 'renderer',
  /** The renderer's own `render` is `renderInto` — but `render` still exists in core, so the
   *  name cannot go on this list. `tests/docs-moved-render.test.mjs` covers it by specifier. */
  connectRouter: 'router',
  '@verajs/collections': '@verajs/store/collections',
  /** The static tier, retired before its release (2026-11-17): lite carries its features. Keyed on the specifier and the
   *  bundle name; the bare word is ordinary prose. */
  /** The September motion pack inside directives, retired before directives' first publish (2026-12-05): directives carries no motion. */
  '@verajs/directives/motion': '@verajs/motion, wired into the directives kernel',
  /** Motion's two adoption entries, retired before motion's first publish (2026-12-12): the page uses the lean host, a
   *  server `./ssr`. `vera-motion-client` is keyed; the bare `vera-motion` name was retired with `./core` and is reused
   *  for the package root's bundle (2026-12-21), guarded by `tests/motion-bundles.test.mjs` (it exports `motion` and none
   *  of `./core`'s names). */
  '@verajs/motion/core': "@verajs/motion (the whole bundle) on a page, '@verajs/motion/ssr' on a server",
  '@verajs/motion/client': '@verajs/motion (the whole bundle)',
  'vera-motion-client.': 'vera-motion-host.min.js (the lean host)',
  /** Motion's play-once driver took the name of its trigger (2026-12-19): `transition` became `intersection`. Keyed on
   *  the specifier, the bundle name and the import and wire forms; the bare word is CSS (`transition-*` stays). */
  '@verajs/motion/transition': '@verajs/motion/intersection',
  /** The lean server's split predicate, retired before motion's first publish (2026-12-21): `@verajs/motion/ssr`'s
   *  `renderHostMotion` serves kinetics' elements in the same call. */
  scrollElements: "renderHostMotion from '@verajs/motion/ssr'",
  'vera-motion-transition.': 'vera-motion-intersection.min.js',
  '{ transition }': "{ intersection } from '@verajs/motion/intersection'",
  'motion, transition': 'wireDirectives([motion]) (the whole bundle), or wireDirectives([motionHost, intersection])',
  '), transition': 'wireDirectives([motion({ … })]), or wireDirectives([motionHost({ … }), intersection])',
  /** The old CMS copy (private, never published) left this repository on 2026-12-09: Vera CMS is its own project. */
  '@verajs/cms': 'Vera CMS, its own project',
  /** Classic's object preset table, retired for the one table (2026-12-09): the presets module's text and its lines. */
  lookUpPreset: "presets from '@verajs/motion/presets'",
  lookUpMerged: "presets from '@verajs/motion/presets' (a value's own keys win over its preset's)",
  /** Checkbox's second tag became its own package before checkbox's first publish (2026-12-12): its define and its class moved with it. */
  defineSwitchAs: "defineAs from '@vera-components/switch/element'",
  switchElement: "element from '@vera-components/switch'",
  /** The names that said picture (2026-12-31). `./pictures` goes on for one version, and is taught no more. */
  'data-vera-part="picture"': 'data-vera-part="image"',
  'data-vera-href="picture"': 'data-vera-href="image"',
  '@vera-components/markdown-editor/pictures': '@vera-components/markdown-editor/images',
  PresetTable: "presets from '@verajs/motion/presets' (a table of motion texts, not objects)",
  /** Renamed before directives' first publish (2026-12-05), to the ruled names: the kernel is `/core`, the engine `/reactivity`. */
  '@verajs/directives/kernel': '@verajs/directives/core (the kernel)',
  '@verajs/core/static': '@verajs/lite',
  /** Lite's specifier before it became its own package, also before any release (2026-11-17). */
  '@verajs/core/lite': '@verajs/lite',
  'vera-static.': 'vera-lite.min.js',
  /** `computed` moved INTO core (C10, 2026-10-22): lazy, watched while read. */
  '@verajs/store/computed': "computed from '@verajs/core'",
  /** `ref` and `shallowRef` became `signal` (2026-10-22). `ref` was DEEP and `signal` is shallow by default, so the old
   *  deep form is `signal(v, { deep: true })`. Keyed on the CALL (` ref(`, `` `ref( ``), never the bare word, which is
   *  ordinary prose ("an element ref") and inside `deref(`. */
  shallowRef: 'signal(v) — shallow by default',
  /** The hook names became ONE `effect` (2026-10-22): the timing is an option, the raw mode is core-internal. */
  useEffect: 'effect(fn)',
  useLayoutEffect: "effect(fn, { timing: 'layout' })",
  useSyncEffect: "effect(fn, { timing: 'sync' })",
  useHook: 'effect(fn, { priority })',
  createHook: 'effect(fn, { owner, priority }) — the raw mode is core-internal',
  useRender: 'return the render from the setup; portal(target, template) for another element',
  /** The automatic-list connector was renamed `lists` (2026-10-22): keyed on the wire and import forms, since the bench
   *  keeps a local helper of the same name. */
  'wire([renderer, eachList])': 'wire([renderer, lists])',
  '{ eachList }': '{ lists }',
  ' ref(': 'signal(v, { deep: true }) — ref was deep; signal is shallow by default',
  '`ref(': 'signal(v, { deep: true }) — ref was deep; signal is shallow by default',
  /** The JS easing-solver pack died with the inline write path (the sweep): the browser is the
   *  easing solver on every path, so `ease` works with nothing wired. The bare word 'easing(s)'
   *  is ordinary prose; the API NAME only ever appeared in wire arrays and import lists, which
   *  is what this pin greps for. */
  'wireDirectives([motion, easings])': 'ease just works — no module',
  "{ easings }": 'ease just works — no module',
  'map-support': '@verajs/store/collections',
  /** A fossil of the multi-strategy SSR era; the plain specifier was always the same module. */
  '@verajs/ssr/vera': '@verajs/ssr',
  /** The phase-4 fold-in entry for '@verajs/motion' LEFT this list on 2026-09-10: the package
   *  cut brought the name back to life as motion's own home (./core ./ssr ./client), so the
   *  ledger teaching it as removed would itself have been the stale prose. */
  /** Renamed so "directive" means exactly one thing product-wide: the attribute system
   *  (`@verajs/directives`). The renderer's template-protocol extension is an APPLIER. */
  ChildDirective: 'Applier',
  /** The naming audit (2026-09-10). Machine-emitted names moved to the vm namespace: authors
   *  write data-vd-* and --vera-*, the machine writes data-vm-* and --vm-*. */
  'data-vd-a': 'data-vm-motion — machine markers are data-vm-*',
  'data-vera-sheet': 'data-vm-sheet="motion"',
  /** Light-slots option 4 (2026-10-02): the client claims each <slot> through 'element', so the public
   *  single-registrant 'slot' STRATEGY contract is retired — 'slot' remains only as the server hand-off.
   *  `_$park$` was the one name only a strategy wrote. */
  _$park$: 'nothing — custom slot strategies are retired; wire([renderer, slots])',
  /** The hydrating renderer ENTRY, retired: hydration is a module wired beside the renderer.
   *  Keyed with its delimiters, so `@verajs/renderer/hydrate-slots` and its bundle never match. */
  '`@verajs/renderer/hydrate`': "`@verajs/renderer/hydration` — wire([renderer, hydration])",
  "'@verajs/renderer/hydrate'": "'@verajs/renderer/hydration' — wire([renderer, hydration])",
  'vera-renderer-hydrate.': 'vera-renderer-hydration.min.js beside vera-renderer.min.js',
  'data-vera-slotted': 'data-vm-slotted',
  /** The same audit's author-facing renames. */
  'data-vd-region': 'data-vd-list',
  'data-vd-measure': 'data-vd-size',
  'data-vd-motion-region': 'data-vd-motion-group',
  wireTicks: 'wireFunctions — the settings key is function:',
  tickFor: 'functionFor',
  TickModule: 'MotionFunctionModule ({ run, setup })',
  /** The lean-core rebuild (2026-09-27): three per-access store extension points became one, consulted
   *  once per value — and the exports that existed only to implement them went with them. */
  "'proxy-handler'": "a 'store' insert wrapping core's get",
  "'set-handler'": "a 'store' insert wrapping core's set",
  "'collection'": "a 'store' insert — @verajs/store/collections is one",
  collectionMethod: "@verajs/store/collections' collections descriptor, a 'store' insert",
  /** Dropped in the same rebuild (Brian: "remove all 4"): unused, or done by something else now. */
  'signal.changed': 'the signal describes the write that scheduled the run; useSyncEffect sees every one',
  _isSignal: 'nothing — the proxy map recognizes its own proxies',
  '_delete(': 'nothing — subscriptions are weak and go with their elements',
  /** Held items decided (Brian, 2026-09-28): dropped rather than rehomed. */
  setHtml: "a different renderer's templates use that renderer's own tag",
  setCss: "@verajs/styles' css",
  'deps(': 'a read inside the hook — `void state.x` — is what subscribes',
  runHooks: 'a setup returning nothing — its hooks run, it draws nothing',
  /** Rehomed: static mode is @verajs/ssr's own 'store' insert, read per operation. */
  setStaticStores: 'renderToString(url, { static: true })',
  /** Light slots' carrier (Brian, 2026-10-08): the dashed `<vm-unassigned>` was never defined, so it matched
   *  `:not(:defined)` forever (the autoloader imported it). Keyed with delimiters: the marker itself never matches. */
  '<vm-unassigned': '<ins hidden data-vm-unassigned>',
  '(vm-unassigned)': ':not([data-vm-unassigned])',
  "'vm-unassigned'": "'[data-vm-unassigned]' — the carrier is a standard <ins>",
  /** 2026-10-10: a component is ONE setup that returns its render. Core's `render` and `mount` are gone; the bare
   *  words are ordinary prose (and `mount` is still an element behavior's hook), so the keys are the CALL forms. */
  'render(() =>': 'return the render from the setup — init(this, () => () => html`…`)',
  'render(template': 'return the render from the setup — init(this, () => () => html`…`)',
  'mount()': 'a setup returning nothing — init(this, () => { useEffect(…); })',
  'init(this, { mode': "init({ host: this, shadow: 'open' }, setup)",
  'shadowProps': "init({ host, shadow }, setup) — the options travel with the host",
  /** The components layout (Phase 0's move, 2026-11-21): ui became one package per component, and the hooks lost the
   *  `use` prefix (CLAUDE.md's naming convention). Keyed on the SCOPED specifier. (`@verajs/hooks`, the old name of the
   *  hooks' package, is the hooks' package again since 2026-12-12, so it is no longer keyed.) */
  '@verajs/ui': '@vera-components/select (and @vera-components/select/elements)',
  useSelect: "@verajs/hooks/selectable's selectable",
  /** 2026-12-17: the hook is named for its behavior, selection, not for one ARIA role it can serve (Brian). */
  '@verajs/hooks/listbox': '@verajs/hooks/selectable (and selectable() for listbox())',
  'vera-hooks-listbox': 'vera-hooks-selectable',
  /** 2026-12-17: the combobox trigger left the hook for <vera-select> (src/select/trigger.ts); a host keeps its own, told through config.changed and config.focusTrigger. Keyed on the hook's call forms, which select's own trigger does not use. */
  'handlers.onTriggerClick': "your trigger's own click: select.open(false) or select.close()",
  'handlers.onTriggerKeydown': "your trigger's own keys: select.typeahead(key), select.open(), select.handlers.onMenuKeydown while open",
  'select.triggerStamps(': "your trigger's own aria-expanded from select.state.open",
  'select.searchStamps(': "your search input's own aria-controls and aria-activedescendant",
  'select.attach(': 'config.changed: restamp markup you do not render there',
  'select.sync()': 'config.changed, called at every write that changes what a trigger shows',
  useDismiss: "@verajs/hooks/light-dismiss's lightDismiss",
  /** The hooks' own packages (2026-11-21 to 2026-12-12) were renamed to entries of one package (Brian, 2026-12-12):
   *  keyed on the scope and on each bundle's old file name (`vera-listbox` is the listbox component's, so not that one). */
  '@vera-hooks/': '@verajs/hooks/<hook>, one package with an entry per hook',
  'vera-anchor.min.js': 'vera-hooks-anchor.min.js, in @verajs/hooks',
  'vera-announce.min.js': 'vera-hooks-announce.min.js, in @verajs/hooks',
  'vera-labeled.min.js': 'vera-hooks-labeled.min.js, in @verajs/hooks',
  'vera-light-dismiss.min.js': 'vera-hooks-light-dismiss.min.js, in @verajs/hooks',
  'vera-roving-focus.min.js': 'vera-hooks-roving-focus.min.js, in @verajs/hooks',
  'vera-roving-focus-internal.min.js': 'nothing: roving-focus\'s pure move is no entry, and is tested from its source',
  'vera-sortable.min.js': 'vera-hooks-sortable.min.js, in @verajs/hooks',
  'vera-typeahead.min.js': 'vera-hooks-typeahead.min.js, in @verajs/hooks',
  'vera-virtual-range.min.js': 'vera-hooks-virtual-range.min.js, in @verajs/hooks',
  'ui-defined-twice': 'defined-twice',
  'ui-select-duplicate': 'select-duplicate',
  /** The autoloader's attributes took the `data-` prefix; its README taught the bare forms for months after. Keyed with
   *  the delimiter before each, so `data-autoload-dir` never matches; the host marker itself is markup, keyed by its tag in
   *  `REMOVED_ATTRIBUTES` below. */
  '[autoloader]': '[data-autoload]',
  ' autoload-dir': 'data-autoload-dir',
  '`autoload-dir': '`data-autoload-dir`',
  ' autoload-ignore': 'data-autoload-ignore',
  '`autoload-ignore': '`data-autoload-ignore`',
  /** 2026-11-21: `isServer` became a function read when called (core 0.5.0). */
  'if (!isServer)': 'if (!isServer())',
  /** 2026-11-21: one letter from the component packages' `defined-twice`, so core's code was renamed. */
  'define-twice': 'tag-defined-again',
};

/**
 * **A removed ATTRIBUTE, which only a pattern can key.** An attribute is markup, wherever it sits in its tag, and its
 * bare word is ordinary prose ("the autoloader fetches…"): a substring key either misses the attribute when another
 * follows it in the tag or fires on every sentence naming the module. So the key is the tag: the name as an attribute of one `<…>`, read attribute by attribute so a quoted value that
 * mentions the module (`caption="… the autoloader fetched …"`) is not it.
 */
const ATTRIBUTE = String.raw`\s+[\w:.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>]+))?`;
const REMOVED_ATTRIBUTES = [[new RegExp(String.raw`<[a-z][\w.-]*(?:${ATTRIBUTE})*?\s+autoloader(?=[\s=/>])`), '`data-autoload` on the host']];

/**
 * Whether a line names a removed entry. An attribute name (`data-…`) counts only as a whole name, not followed by another
 * name character: `data-vd-a` was retired, while `data-vd-allow-devices` is a live directive that merely starts with it.
 * Every other entry stays a substring match, as before.
 */
const names = (line, name) => {
  if (!name.startsWith('data-')) return line.includes(name);
  for (let i = line.indexOf(name); i !== -1; i = line.indexOf(name, i + 1))
    if (!/[\w-]/.test(line[i + name.length] ?? '')) return true;
  return false;
};

/**
 * **A retired RULE, which is the half of drift the name list cannot see.**
 *
 * `REMOVED` catches an identifier that no longer exists, because an identifier is a token you can
 * grep. A retired *behavior* leaves no token: when light-DOM slots stopped requiring a `slot`
 * attribute on post-render additions, three documents went on teaching the rule — `llms.txt`, the
 * renderer README's "Late children" section, and a sentence inside `slots.ts` — and every suite
 * stayed green, because nothing had been renamed. A reader following any of them would have added
 * attributes nothing requires and concluded bare text was unreachable.
 *
 * So the same discipline, one level up: **retiring a rule means adding the phrasing that taught it
 * here.** The key is a distinctive fragment of the old CLAIM, not of the subject — matching
 * "slot attribute" would fire on every legitimate mention of the feature, while matching the
 * sentence that made the demand fires only where the demand is still being made. History is
 * **The exemption is per LINE here, where the name guard's is per paragraph — and the difference
 * is the whole reason this one works.** Both extremes were measured against the drift that
 * prompted it, by reinstating yesterday's exact stale line:
 *
 * | exemption | on the real drift | on legitimate history |
 * | --- | --- | --- |
 * | paragraph (the name guard's) | **missed it** — stayed green | fine |
 * | none | caught it | **false positive** on a test comment saying "used to pin …" |
 * | the line | caught it | fine |
 *
 * Paragraph granularity is right for a NAME and wrong for a RULE, because a paragraph correcting
 * a rule says "used to" or "no longer" almost by definition — so exempting the block exempts
 * precisely where the old claim gets reintroduced, and the guard is ornamental in the way
 * `CLAUDE.md` warns a check that measures nothing always is. A rule's key is long and
 * self-contained, so a marker on its own line is enough to tell "this is what we used to demand"
 * from "this is what we demand", and prose does not have to contort to satisfy it.
 */
const RETIRED_RULES = {
  'joins a slot only if it carries':
    'post-render additions are native — bare text included, in document order (slots stamps ownership)',
  'only if it carries a `slot` attribute':
    'post-render additions are native — bare text included, in document order (slots stamps ownership)',
  'must name its slot':
    'post-render additions are native; `slot=""` still routes but is not required',
  'need to name their slot':
    'post-render additions are native; `slot=""` still routes but is not required',
  /**
   * The rank work overturned this one — every reachable position orders exactly as the platform
   * does; what light has fewer of is POSITIONS, never worse ordering — and the correction was
   * applied to slots.ts and the feature doc while a third copy stood in llms.txt for days. The
   * copies are the reason this table exists.
   */
  'order approximately':
    'every reachable position orders exactly; light has fewer POSITIONS to name, not worse ordering',
  'orders approximately':
    'every reachable position orders exactly; light has fewer POSITIONS to name, not worse ordering',
  /**
   * False since the text-merge separator: server output may carry a `<!---->` where two text runs
   * would merge, plus the unassigned-content `<template>` carrier. The honest sentence is the
   * three-part conditional handoff, consumed on adoption.
   */
  'no framework comments in server':
    'the handoff is one offset attribute, one inert carrier <template>, and a rare <!----> separator — each conditional, each consumed on adoption',
  'the only handoff is one':
    'three conditional handoff shapes — attribute, carrier template, merge separator — see docs/features/light-dom-slots.md',
};

/**
 * A line explaining a removal, rather than teaching it.
 *
 * **Exempting the whole paragraph is deliberate, and both tighter rules were tried.** The exemption
 * costs coverage — measured, **15% of the 1234 paragraphs** in the documentation contain one of these
 * words somewhere, and a live mention inside one is missed. That is real: the same
 * `setRenderer(renderInto)` line is caught in an ordinary paragraph and not in an exempt one.
 *
 * It is still the right granularity, because history here spans lines:
 *
 * | rule | false positives on the current corpus |
 * | --- | --- |
 * | the line itself | **5** |
 * | the line ± one | **5** |
 * | the paragraph | 0 |
 *
 * Both tighter rules flag `CLAUDE.md`'s own account of this defect — *"`setRenderer` survived its own
 * deletion in 23 places"* — and the `connectInserts` explanations in two READMEs, where the sentence
 * establishing the past tense is two lines above the mention. A guard that fires on the document
 * explaining the removal is worse than one that misses a mention, because the first gets switched off.
 *
 * The exemption rate is asserted below, so this trade stays where it was measured rather than drifting.
 */
/**
 * Not `before` or `until`: they are present-tense words in technical prose ("called before the DOM is
 * discarded", "waits until"), and a paragraph using one was exempt whatever it taught — a retired type's
 * live-sounding doc and a stale `setRenderer` explanation both passed this way until 2026-10-08.
 */
const HISTORICAL = /\b(was|were|used to|no longer|removed|replaced|previously|renamed|gone)\b/i;

const root = fsPath(new URL('..', import.meta.url));
const docs = [];
/**
 * **Example source and fixture markup count as documentation**, because that is what they are for:
 * `CLAUDE.md` calls the examples the place to experiment by hand, and a page in
 * `tests/browser/fixtures` is the buildless recipe someone copies. A removed API taught in a `.js`
 * comment or an inline `<script>` teaches it just as effectively as one in a README, and nothing
 * read those. (The two live mentions of `connectInserts` are both in the past tense and exempt under
 * `HISTORICAL`, which is the rule working rather than an accident.)
 *
 * `internal/` is a different repository; changelogs describe releases, not the current API.
 */
docs.push(
  ...walkFiles(root, /\.(md|txt|html|js|jsx|mjs|ts)$/, {
    ignore: ['node_modules', 'dist', 'internal', '.changeset'],
    skipDotDirs: true,
  })
    .filter((file) => !/CHANGELOG/i.test(file))
    /** Another framework's implementation in the comparison bench uses ITS OWN API (Vue's shallow ref is not ours). */
    .filter((file) => !file.includes('/bench/dom/vue/'))
);

test('no documentation teaches an API that was removed', () => {
  assert.ok(docs.length > 10, `expected to find the docs, found ${docs.length}`);
  const problems = [];
  for (const file of docs) {
    /**
     * **In source, only comments are read.** A removed name written in *code* either works — in
     * which case it is not removed — or fails a real test; it is not teaching anyone anything.
     * Scanning code as prose flagged `render as domRender` in the consumer fixture, which is a local
     * alias, and a guard that cries wolf is a guard somebody deletes. Markdown, text and HTML are
     * read whole, because there the prose *is* the file.
     */
    const isSource = /\.(js|jsx|mjs|ts)$/.test(file);
    const source = readIfPresent(file);
    /** Gone between the walk and the read; it cannot be teaching anything now. */
    if (source === null) continue;
    const lines = source
      .split('\n')
      .map((line) => (!isSource || /^\s*(\/\/|\/\*|\*)/.test(line) ? line : ''));
    /** Paragraph bounds, so a marker anywhere in the same block of prose counts. */
    let start = 0;
    for (let i = 0; i <= lines.length; i++) {
      if (i < lines.length && lines[i].trim() !== '') continue;
      const paragraph = lines.slice(start, i);
      const first = start;
      start = i + 1;
      if (!paragraph.length || paragraph.some((line) => HISTORICAL.test(line))) continue;
      paragraph.forEach((line, offset) => {
        for (const [name, instead] of Object.entries(REMOVED)) {
          if (!names(line, name)) continue;
          /** A comparison with React names React's own hooks ("React's `useEffect`"): that is not teaching ours. */
          if (/\bReact\b/.test(line) && /^use[A-Z]/.test(name)) continue;
          problems.push(
            `${relative(root, file)}:${first + offset + 1} still teaches \`${name}\` — use ${instead}\n` +
              `    ${line.trim().slice(0, 96)}`
          );
        }
        for (const [pattern, instead] of REMOVED_ATTRIBUTES)
          if (pattern.test(line))
            problems.push(`${relative(root, file)}:${first + offset + 1} still teaches the attribute ${pattern} — use ${instead}\n    ${line.trim().slice(0, 96)}`);
      });
    }
  }
  assert.deepEqual(problems, [], `documentation teaches removed APIs:\n  ${problems.join('\n  ')}`);
});

/**
 * The rule half of the same guard. Shares the corpus, the paragraph unit and the `HISTORICAL`
 * exemption, because it is the same failure with a phrase in place of a name — see `RETIRED_RULES`.
 */
test('no documentation teaches a rule that was retired', () => {
  const problems = [];
  for (const file of docs) {
    /**
     * **This file is the one document that must quote the retired claims**, since the list and
     * its rationale are written here — so it is the corpus's single exemption. The name guard
     * needs no equivalent: its keys are bare identifiers, which the source rule blanks along with
     * the rest of the code. A phrase lives in prose, and prose in a `.mjs` file is a comment,
     * which is exactly what gets read.
     */
    if (/docs-removed-apis\.test\.mjs$/.test(file)) continue;
    const isSource = /\.(js|jsx|mjs|ts)$/.test(file);
    const source = readIfPresent(file);
    if (source === null) continue;
    const lines = source
      .split('\n')
      .map((line) => (!isSource || /^\s*(\/\/|\/\*|\*)/.test(line) ? line : ''));
    let start = 0;
    for (let i = 0; i <= lines.length; i++) {
      if (i < lines.length && lines[i].trim() !== '') continue;
      const paragraph = lines.slice(start, i);
      const first = start;
      start = i + 1;
      if (!paragraph.length) continue;
      paragraph.forEach((line, offset) => {
        /** Per LINE, not per paragraph — see `RETIRED_RULES` for the measurement behind that. */
        if (HISTORICAL.test(line)) return;
        /** One report per line: several phrasings of one retired rule describe one mistake. */
        const claim = Object.keys(RETIRED_RULES).find((key) => line.includes(key));
        if (claim !== undefined)
          problems.push(
            `${relative(root, file)}:${first + offset + 1} still teaches a retired rule — ` +
              `${RETIRED_RULES[claim]}\n    ${line.trim().slice(0, 96)}`
          );
      });
    }
  }
  assert.deepEqual(problems, [], `documentation teaches retired rules:\n  ${problems.join('\n  ')}`);
});

/**
 * **What the exemption costs, held where it was measured.**
 *
 * `HISTORICAL` exempts a whole paragraph, and that is the right granularity — see the table above. But
 * the cost is invisible from inside the guard: every exempt paragraph is a place a live mention would
 * be missed, and nothing says how many there are. Widening the word list, or the documentation drifting
 * further toward explaining itself, weakens the check silently and by exactly the amount nobody sees.
 *
 * So the rate is a number with a bound on it. It is not a target — the docs are meant to explain
 * history — it is a tripwire for the guard quietly becoming ornamental.
 */
test('the historical exemption still covers a small share of the documentation', () => {
  let paragraphs = 0;
  let exempt = 0;

  for (const file of docs) {
    const text = readIfPresent(file);
    if (text === null) continue;
    const lines = text.split('\n');
    let start = 0;
    for (let i = 0; i <= lines.length; i++) {
      if (i < lines.length && lines[i].trim() !== '') continue;
      const paragraph = lines.slice(start, i);
      start = i + 1;
      if (!paragraph.length || paragraph.every((line) => line.trim() === '')) continue;
      paragraphs++;
      if (paragraph.some((line) => HISTORICAL.test(line))) exempt++;
    }
  }

  assert.ok(paragraphs > 500, `only ${paragraphs} paragraphs were read — the document list has shrunk`);
  const share = exempt / paragraphs;
  assert.ok(
    share < 0.3,
    `${Math.round(share * 100)}% of paragraphs (${exempt}/${paragraphs}) are exempt from the removed-API ` +
      `check, up from the 15% this was tuned at. Either HISTORICAL has grown, or the prose has — and ` +
      `either way the guard now sees less of the documentation than it was measured to.`
  );
});

/** The list is only worth having if it is honest, so nothing on it may still exist. */
test('nothing on the removed list is still exported', async () => {
  const { distUrl } = await import('./dist.mjs');
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment'])
    globalThis[key] = dom.window[key];

  const surface = new Set();
  for (const bundle of ['core', 'renderer', 'router', 'autoloader', 'inserts', 'styles', 'store'])
    for (const name of Object.keys(await import(distUrl(bundle)))) surface.add(name);

  const resurrected = Object.keys(REMOVED).filter((name) => surface.has(name));
  assert.deepEqual(resurrected, [], `on the removed list but still exported: ${resurrected.join(', ')}`);
});


/**
 * The guard is only worth having if it actually bites, and the paragraph rule is the part most
 * likely to be loosened by accident — so both halves are exercised directly rather than trusted.
 */
test('the guard rejects an instruction and admits an explanation', () => {
  const teaching = ['Wire it once at your app entry:', '', '  setRenderer(render);'];
  const explaining = ['`setRenderer` was removed in 0.2.0; wire the renderer instead.'];
  const flags = (lines) => {
    let start = 0;
    const hits = [];
    for (let i = 0; i <= lines.length; i++) {
      if (i < lines.length && lines[i].trim() !== '') continue;
      const paragraph = lines.slice(start, i);
      start = i + 1;
      if (!paragraph.length || paragraph.some((line) => HISTORICAL.test(line))) continue;
      for (const line of paragraph) if (line.includes('setRenderer')) hits.push(line);
    }
    return hits;
  };
  assert.equal(flags(teaching).length, 1, 'an instruction must be caught');
  assert.equal(flags(explaining).length, 0, 'an explanation must be allowed');
  /** The miss this rule had: a PRESENT-tense paragraph whose "before" made it look like history. */
  const presentTense = ['`setRenderer` is called before the DOM is discarded, so nothing is lost.'];
  assert.equal(flags(presentTense).length, 1, 'a present-tense "before" is not a historical marker');
});

/** The attribute half of `names`: a retired attribute is caught as a whole name and not inside a longer live one. */
test('a retired attribute is caught whole, never inside a longer live name', () => {
  assert.equal(names('write `data-vd-a="x"` on it', 'data-vd-a'), true, 'CONTROL: the retired name, followed by =');
  assert.equal(names('the data-vd-a marker', 'data-vd-a'), true, 'CONTROL: the retired name, followed by a space');
  assert.equal(names('ends with data-vd-a', 'data-vd-a'), true, 'CONTROL: the retired name at the line end');
  assert.equal(names('a static `data-vd-allow-devices` naming it', 'data-vd-a'), false, 'a longer live name is not the retired one');
  assert.equal(names('data-vd-allow-devices then data-vd-a.', 'data-vd-a'), true, 'a later whole occurrence is still found');
  assert.equal(names('ChildDirectives', 'ChildDirective'), true, 'a non-attribute entry is still a substring match');
});

/** The tag of a component that has a form without it as well was to go, and stays (2026-12-30). Read in its README, which had it in two places, and in what development says. */
test('no component says that its tag goes away', () => {
  const GOES = /goes\s+away\s+in\s+the\s+next\s+minor|`, until the next minor version$|-tag-goes/m;
  assert.match('## The tag, `<vera-button>`, until the next minor version', GOES, 'CONTROL: a heading as it was');
  assert.match('button. **It goes away in the next minor version**, and', GOES, 'CONTROL: a sentence as it was');
  assert.match('does the same. **It goes away in the next\nminor version**, and in', GOES, 'CONTROL: one as it was, over two lines');
  const root = fsPath(new URL('../packages/components', import.meta.url));
  const files = walkFiles(root, /(^|[\\/])(README\.md|diagnostics\.json|diagnostics\.ts)$/);
  const texts = files.map((file) => [relative(root, file), readIfPresent(file) ?? '']);
  const isBoth = (file) => JSON.parse(readIfPresent(join(root, dirname(file), 'package.json')) ?? '{}').exports?.['./plain'] !== undefined;
  assert.equal(texts.filter(([file, text]) => /^## The tag, `<vera-[a-z-]+>`$/m.test(text) && isBoth(file)).length, 39, 'the READMEs with both forms');
  assert.deepEqual(texts.filter(([, text]) => GOES.test(text)).map(([file]) => file), []);
});
