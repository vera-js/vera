/**
 * A realistic consumer, type-checked against the **shipped `.d.ts`** rather than the sources.
 *
 * `scripts/typecheck.mjs`'s root pass aliases every bare specifier to that package's `src` through
 * `paths`, which is what makes it a cross-boundary check — and also what makes it blind to the
 * declaration files a consumer actually installs. This config has no `paths` at all, so every import
 * here resolves the way npm resolves it: `node_modules` -> `exports` -> `types`.
 *
 * It found `wire([renderer, collections])` — the line in the README — failing to compile in a strict
 * project, twice over. The renderer's `connect` was typed against a structural shape narrower than
 * `Inserts`, which is not assignable, and the collections descriptor inferred `unknown` for `fn`,
 * which sent TypeScript into the wrong member of the insert union and produced an error about
 * `ProxyHandlerInsert`. Neither was visible from inside the repo.
 *
 * It never runs. Everything here exists to be compiled.
 */
import { define, init, createStore, wire, html, signal, effect, untrack, computed, microtask, setRenderScheduler, svg, mathml, inserts } from '@verajs/core';
import { renderer, hold, renderInto as domRender } from '@verajs/renderer';
import { keyed } from '@verajs/renderer/keyed';
import { spread } from '@verajs/renderer/spread';
import { slots, slotted } from '@verajs/renderer/slots';
import { hydration } from '@verajs/renderer/hydration';
import { hydrateSlots } from '@verajs/renderer/hydrate-slots';
import { namespaces } from '@verajs/renderer/namespaces';
import { elements } from '@verajs/renderer/elements';
import type { ElementBehavior } from '@verajs/renderer/elements';
import { nativeElements } from '@verajs/renderer/native-elements';
import { multiWindow } from '@verajs/renderer/multi-window';
import { until } from '@verajs/renderer/until';
import { portal } from '@verajs/renderer/portal';
import { tag, html as tagHtml, jsxName, BOOLEAN_ATTRIBUTES } from '@verajs/renderer/tag';
import { router, initRouter, navigate, resolve, setRouterRenderer, setMatchFunction, back, forward, go } from '@verajs/router';
import { autoloader } from '@verajs/autoloader';
import { adoptStyles, applyStyles, styles, css } from '@verajs/styles';
import { scopedCss, scopedCssWith } from '@verajs/styles/css';
import { servedCss } from '@verajs/styles/css-served';
import { collections } from '@verajs/store';
/**
 * The SUBPATH entries too, not only the package they are re-exported from. A consumer may install
 * either spelling, and only these compile the declarations those subpaths actually publish — the
 * base entry's types say nothing about them.
 */
import { collections as collectionsEntry } from '@verajs/store/collections';
import { resource, type Resource } from '@verajs/store/resource';

interface Row { id: number; label: string }

class Demo extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => {
      const state = createStore({ n: 0, rows: [] as Row[], m: new Map<string, number>() });
      const box = signal<HTMLInputElement | null>(null);
      const shallow = signal<Row[]>([]);
      void shallow.value;
      const total = computed(() => state.rows.length + state.n);

      effect((signal) => { void signal?.prop; return () => {}; });
      effect(() => {}, { timing: 'layout' });
      effect(() => {}, { timing: 'sync' });
      effect(() => {}, { owner: this, priority: 10 });
      untrack(() => state.n);

      return () => html`
        <input ${box} .value=${String(state.n)} ?disabled=${state.n > 3} @click=${() => state.n++}>
        <ul>${state.rows.map((r) => keyed(r.id, html`<li ${spread({ 'data-id': r.id })}>${r.label}</li>`))}</ul>
        <p>${hold(html`<em>${total.value}</em>`)}</p>
        ${svg`<svg><circle r=${state.n}/></svg>`}
        ${mathml`<math><mi>${state.n}</mi></math>`}
      `;
    });
  }
  static styles = css`.a { color: red }`;
}
customElements.define('x-demo', Demo);

/** A component with no markup: a setup returning nothing commits its effects all the same. */
class Headless extends HTMLElement {
  connectedCallback() {
    init(this, () => {
      const state = createStore({ online: true });
      effect(() => void state.online);
    });
  }
}
customElements.define('x-headless', Headless);

/**
 * The second argument is the SETUP. The old `init(this, { mode })` options object, which used to go there, is refused at build time here and
 * in development at runtime (`init-options`) — options travel with the host, `init({ host, shadow }, setup)`.
 */
// @ts-expect-error init's second argument is a setup function, not shadow-root options
init(document.createElement('x-headless'), { mode: 'open' });

const heading = tag`h1`;
const named = tagHtml`<${heading} class=${jsxName('className')}>x</${heading}>`;
void named; void BOOLEAN_ATTRIBUTES.has('disabled');

wire([renderer, router, collections, autoloader(import.meta.url, 'components')]);
wire([styles]);
/** The longhand still compiles — the module is a convenience over it, not a replacement. */
wire({ on: 'init', fn: adoptStyles, priority: 50 });
void applyStyles('.a{}', document.createElement('div') as never);
void inserts; void domRender;
setRenderScheduler(microtask);
setMatchFunction(<P extends Record<string, string | string[] | undefined>>(pattern: string) =>
  (path: string) => (path === pattern ? { path, params: {} as P } : false));
initRouter(document.body, { view: 'main' });
void navigate('/x'); void resolve('home', {}); void setRouterRenderer(domRender);
back(); forward(); go(-1);

/**
 * **The exports nothing here referenced.** A derived sweep — every public export of every entry,
 * minus every name this file and `ssrcheck.ts` mention — came back with sixteen, among them the
 * whole of `@verajs/renderer/profiler`, which no consumer check imported at all.
 *
 * That gap is the same shape as an unexecuted recipe: the declaration is written, published and
 * installed, and nothing has ever compiled a line against it. A `.d.ts` is documentation that
 * compiles, so an unexercised one is an unverified claim.
 */
import { allowRenderLoop } from '@verajs/core';
import type { StoreInsert } from '@verajs/inserts';
import {
  formatReport, getReport, isProfiling, profile, showProfiler, startProfiling, stopProfiling,
} from '@verajs/renderer/profiler';

class LateAdditions extends HTMLElement {
  connectedCallback() {
    init(this, () => {
      allowRenderLoop(this);
    });
  }
}
customElements.define('x-late', LateAdditions);

/** A store module that wraps core's handler — the shape batching and devtools take. */
const observeWrites: StoreInsert = (value, handler, kit) =>
  handler?.set && {
    ...handler,
    set: (obj, prop, next, receiver) => {
      kit.trigger(obj, kit.shape, next, undefined);
      return handler.set!(obj, prop, next, receiver);
    },
  };
void observeWrites;

/** The profiler's own surface, in the order a user meets it. */
startProfiling();
void isProfiling();
void profile(() => 'work');
const report = getReport();
void formatReport(report);
showProfiler();
showProfiler({});
stopProfiling();


/**
 * **`@verajs/renderer/slots`, wired the documented way.** This exact line did not compile for any
 * TypeScript consumer: `'slot'` was never added to the insert type map, so a descriptor carrying it
 * was not assignable to `Registerable`. The insert existed at runtime and only there — every recipe
 * that wired it ran as JavaScript, and this file, which is the check that would have caught it, had
 * never imported the entry.
 */
wire([renderer, slots]);

/**
 * **Hydration, and hydrating light slots, wired the documented way** — two connectors beside the renderer and slots:
 * each is handed the registry, so neither is a descriptor and both must still be assignable as `wire` takes them.
 */
wire([renderer, hydration, slots, hydrateSlots]);

/**
 * **`slots` is a dual, and its option is a module-owned key** (2026-10-17): called with options it is still a module to
 * `wire`, and `observeSlots` exists on `init`'s options because slots is imported here (core's `VeraInitOptions`, merged
 * globally — the renderer does not depend on core, so it cannot augment `@verajs/core` itself). A misspelled key is an
 * error, as any unknown option is.
 */
wire([renderer, slots({ observeSlots: 'eager' })]);
init({ host: document.createElement('x-observing'), observeSlots: 'eager' }, () => () => null);
// @ts-expect-error a misspelled module key is not an option
init({ host: document.createElement('x-observing'), observeSlot: 'eager' }, () => () => null);
// @ts-expect-error a value the option does not have
init({ host: document.createElement('x-observing'), observeSlots: 'eagre' }, () => () => null);

/**
 * **`@verajs/renderer/namespaces`, wired the documented way.** Its descriptor is `on: 'template'`,
 * and that point had to be added to `InsertFunctionMap` for this line to compile — `slots` was the
 * precedent: the insert existed at runtime while every TypeScript consumer failed to wire it.
 */
wire([renderer, namespaces]);

/**
 * **`@verajs/renderer/elements`, wired the documented way** — its `'element'` point had to be in
 * `InsertFunctionMap` for the claimant descriptor to compile, as `'slot'` and `'template'` did. The
 * behavior is typed through the public `ElementBehavior`, and `mount`'s context is checked by use.
 */
const focusOnMount: ElementBehavior = {
  mount: (element, { root, adopted }) => {
    if (!adopted && root !== null) (element as HTMLElement).focus();
  },
};
wire([
  renderer,
  elements,
  { on: 'element', fn: (el: Element) => (el.hasAttribute('autofocus') ? focusOnMount : undefined), priority: 50 },
]);

/** **`@verajs/renderer/native-elements`, wired the documented way** — a connector, beside the renderer. */
wire([renderer, nativeElements]);

/** **`@verajs/renderer/multi-window`, wired the documented way** — a connector, beside the renderer. */
wire([renderer, multiWindow]);

/** **`@verajs/renderer/until`** — a promise at a child position, with a fallback. */
const userLine = html`<p>${until(Promise.resolve('Ada'), html`<em>loading…</em>`)}</p>`;
void userLine;

const slotHost: Element = document.createElement('div');
const everything: Node[] = slotted(slotHost);
const byName: Node[] = slotted(slotHost, 'header');
/** The narrowing a component actually writes when it wants elements. */
const slottedElements: Element[] = slotted(slotHost, 'header').filter(
  (node): node is Element => node.nodeType === 1
);
void everything;
void byName;
void slottedElements;

void collectionsEntry;


/** `define`: the tag forms, options, and `methods` typed on the instances (`this` is the element inside them). */
define('x-consumer-plain', () => () => html`<p>plain</p>`);
const Dialog = define({ tag: 'x-consumer-dialog', shadow: 'open', methods: {
  open(times: number) {
    this.toggleAttribute('open', true);
    return times * 2;
  },
} }, () => () => html`<slot></slot>`);
const dialog = new Dialog();
const doubled: number = dialog.open(2);
void doubled;
// @ts-expect-error — a method it does not declare
dialog.close();
// @ts-expect-error — the argument is typed
dialog.open('twice');

/** `define` props: types inferred from the defaults — on the setup's host and on the instances — beside the methods. */
const Card = define({ tag: 'x-consumer-card', props: { heading: '', items: [] as string[] }, methods: {
  count() {
    return this.items.length;
  },
} }, (host) => () => html`<h2>${host.heading}</h2><p>${host.items.length}</p>`);
const card = new Card();
card.heading = 'typed';
const n: number = card.count();
void n;
// @ts-expect-error — heading is a string
card.heading = 42;

/** Attributes: each is a `string | null` prop under its camel name; one that shares a declared prop widens it. */
const Badge = define({ tag: 'x-consumer-badge', props: { count: 0 }, attributes: ['label', 'data-tone', 'count'] as const }, (host) => () => html`<b>${host.label ?? ''}${host.dataTone ?? ''}${String(host.count)}</b>`);
const badge = new Badge();
const label: string | null = badge.label;
const tone: string | null = badge.dataTone;
const count: number | string | null = badge.count;
void label; void tone; void count;
// @ts-expect-error — the shared prop is no longer just a number: the attribute hands it strings
const onlyNumber: number = badge.count;
void onlyNumber;

/** `resource`: a union that narrows — `value` is `T` only once neither loading nor errored. */
const user: Resource<{ name: string }> = resource((signal) => fetch('/u', { signal }).then((r) => r.json() as Promise<{ name: string }>), { key: 'user' });
if (!user.loading && user.error === undefined) {
  const name: string = user.value.name;
  void name;
}
// @ts-expect-error — while loading, `value` is undefined
const early: { name: string } = user.value;
void early;

/** `portal`: an `Element` or a fragment as the target; a template, or a function returning one (handed the change). */
define('x-consumer-portal', () => {
  portal(document.body, () => html`<aside>${String(count)}</aside>`);
  portal(document.createDocumentFragment(), html`<b></b>`);
  // @ts-expect-error — a target is a node to append to, not a selector
  portal('body', html`<b></b>`);
});

/**
 * **The small tier, `@verajs/lite`**: core's `define` shape and generics, with the host
 * typed from the declared props, attributes and methods; `signal` as core's; what only core has refused by the types.
 */
import { define as defineLite, html as liteHtml, signal as liteSignal } from '@verajs/lite';

const TierCard = defineLite(
  { tag: 'tier-card', shadow: 'open', props: { count: 0, items: [] as string[] }, attributes: ['data-tone'] as const, methods: { bump() { this.count++; } } },
  (host) => {
    const typed = liteSignal('');
    const count: number = host.count;
    const tone: string | null = host.dataTone;
    host.bump();
    return () => liteHtml`<b>${count}${tone}${typed.value}${host.items.length}</b>`;
  }
);
const tierCard = new TierCard();
tierCard.count = 2;
// @ts-expect-error a declared number prop is not a string
tierCard.count = 'two';
// @ts-expect-error `persist` is core's alone
defineLite({ tag: 'tier-persist', persist: 1 }, () => () => liteHtml`x`);
// @ts-expect-error `signal`'s `{ deep }` is core's alone
liteSignal([], { deep: true });
defineLite('tier-text', () => () => liteHtml`<p>${'text'}</p>`);
defineLite('tier-none', () => {});

/**
 * **The smallest tier, `@verajs/static`**: the same `define` shape and generics, the host typed from the declared props,
 * attributes and methods; what only core has (`persist`, a `ShadowRootInit`) refused by the types.
 */
import { define as defineStatic, html as staticHtml, svg as staticSvg, mathml as staticMathml } from '@verajs/static';
import type { StaticElement } from '@verajs/static';

const StaticCard = defineStatic(
  { tag: 'static-card', shadow: 'open', props: { name: 'Ada', skills: [] as string[] }, attributes: ['data-role'] as const, methods: { label() { return this.name; } } },
  (host) => {
    const name: string = host.name;
    const role: string | null = host.dataRole;
    const label: string = host.label();
    return () => staticHtml`<b>${name}${role}${label}${host.skills.length}</b>${staticSvg`<circle r="1"></circle>`}${staticMathml`<mi>x</mi>`}`;
  }
);
const staticCard = new StaticCard();
staticCard.skills = ['math'];
// @ts-expect-error a declared string[] prop is not a number
staticCard.skills = 1;
const rendered: StaticElement = staticCard;
void rendered;
// @ts-expect-error `persist` is core's alone
defineStatic({ tag: 'static-persist', persist: 1 }, () => () => staticHtml`x`);
// @ts-expect-error a `ShadowRootInit` is core's alone
defineStatic({ tag: 'static-init', shadow: { mode: 'open' } }, () => () => staticHtml`x`);
defineStatic('static-text', () => () => staticHtml`<p>${'text'}</p>`);

/**
 * **The published select and its two hooks**, by what a consumer writes: the element's typed properties and options, the
 * selectable controller and its config, and light-dismiss's call and its controller.
 */
import { VeraSelect } from '@vera-components/select';
import { VeraSelect as SelectClass } from '@vera-components/select/elements';
import type { SelectOption } from '@vera-components/select';
import { fontOptions, quoteFamily, firstFamily, type FontOptions } from '@vera-components/select/fonts';
import { createWindow, type SelectWindow } from '@vera-components/select/window';
import { selectable, type SelectConfig, type SelectController } from '@verajs/hooks/selectable';
import { lightDismiss, type DismissController, type LifecycleElement } from '@verajs/hooks/light-dismiss';

const flavors: SelectOption[] = [{ label: 'Vanilla', value: 'vanilla' }, { label: 'Pistachio', value: 'pistachio', disabled: true }];
const selectElement: VeraSelect = document.createElement('vera-select');
selectElement.options = flavors;
selectElement.value = 'vanilla';
const chosenFlavors: readonly SelectOption[] = selectElement.selectedOptions;
void chosenFlavors;
/** Select's own lazy module: its types compile for a consumer too. */
const selectWindow: SelectWindow = createWindow(() => undefined, { $at: -1 });
void selectWindow;
// @ts-expect-error an option needs a value
selectElement.options = [{ label: 'Vanilla' }];
class OwnSelect extends SelectClass {}
const fontConfig: FontOptions = { sample: 'Aa', value: quoteFamily('Micro 5'), preview: (option) => (option.value === 'serif' ? null : option.value) };
const fontRows: SelectOption[] = fontOptions([{ label: 'Serif', value: 'serif' }], fontConfig);
const firstName: string = firstFamily(fontRows[0]?.value ?? '');
void firstName;
// @ts-expect-error a preview is a stack or null, never a number
fontOptions(fontRows, { preview: () => 1 });
customElements.define('own-select', OwnSelect);

const listboxConfig: SelectConfig = { multi: () => true, onChange: (value) => void value[0]?.label };
const picker: SelectController = selectable(selectElement, listboxConfig);
picker.setOptions(flavors);
picker.pick(flavors[0]);
const isOpen: boolean = picker.state.open;
void isOpen;
// @ts-expect-error `multi` is a function, so an attribute change stays live
selectable(selectElement, { multi: true });

const region: LifecycleElement = document.createElement('div');
const dismissal: DismissController = lightDismiss(region, (event) => void event?.key);
dismissal.activate();
dismissal.deactivate();
// @ts-expect-error the callback is required
lightDismiss(region);

/**
 * **`@verajs/hooks`, every other entry**, by what its README writes: each hook's call, its options and what it hands
 * back. One package, one entry per hook, so each entry's declarations are compiled here or nowhere.
 */
import { anchor, type Anchored, type AnchorOptions } from '@verajs/hooks/anchor';
import { announce, want, type Wanted } from '@verajs/hooks/announce';
import { focusHandoff, type FocusHandoff, type FocusHandoffOptions } from '@verajs/hooks/focus-handoff';
import { labeled, type LabeledWiring } from '@verajs/hooks/labeled';
import { rovingFocus, type RovingFocus } from '@verajs/hooks/roving-focus';
import { sortable, type SortableChange } from '@verajs/hooks/sortable';
import { createTypeahead } from '@verajs/hooks/typeahead';
import { createVirtualRange } from '@verajs/hooks/virtual-range';

const layerOptions: AnchorOptions = { placement: 'bottom-start', squeeze: true };
const anchored: Anchored = anchor(region, selectElement, layerOptions);
anchored.open();
anchored.release();
announce(region, 'Saved', { politeness: 'assertive' });
const loading: Wanted = want(region, 'Loading', { done: 'Loaded' });
loading.release();
const handing: FocusHandoffOptions = {
  items: () => region.querySelectorAll('li'),
  target: (row, was) => row.querySelector<HTMLElement>(was.localName),
  empty: () => region,
  onLeave: (left, gone) => void [left.toFixed(), gone.length],
};
const handoff: FocusHandoff = focusHandoff(region, handing);
handoff.release();
// @ts-expect-error items is required
focusHandoff(region, {});
const wiring: LabeledWiring = labeled(selectElement, { host: region, label: region });
wiring.show(null);
wiring.release();
const roving: RovingFocus = rovingFocus(region, { items: () => [...region.children], orientation: 'horizontal' });
roving.release();
// @ts-expect-error orientation is required: the default differs by role
rovingFocus(region, { items: () => [] });
const releaseSortable: () => void = sortable(region, {
  lists: () => [region],
  say: (message, item) => void [message, item],
  before: (change: SortableChange) => change.to.index >= 0,
  after: (change) => void change.reason,
});
releaseSortable();
const typedTo: number = createTypeahead({ doubled: true }).type('c', 0, [{ label: 'Cherry' }], 0);
void typedTo;
const rows = createVirtualRange({ count: 100, estimate: 40 });
const measuredBy: number = rows.measure(3, 72);
void [measuredBy, rows.range({ top: 0, height: 600, travel: 1 })];

/**
 * **`@verajs/directives`, every entry**: the engine wired beside the renderer, packs wired into it, the state reads
 * as the README writes them, and the kernel's own calls. An entry's types are compiled here or nowhere.
 */
import { directives, wireDirectives, settled, stateOf, activate as activateDirectives, compileExpression } from '@verajs/directives';
import { directives as directivesEngine, deactivate as deactivateDirectives } from '@verajs/directives/reactivity';
import { directives as standaloneEngine } from '@verajs/directives/standalone';
import { namespace, observe, strict, trust, wireDirectives as wireKernel } from '@verajs/directives/core';
import { interactions } from '@verajs/directives/interactions';
import { expressions } from '@verajs/directives/expressions';
import { untrusted } from '@verajs/directives/untrusted';
import { remote } from '@verajs/directives/remote';
import { poll, type Poll } from '@verajs/directives/poll';
import { bindRefuses, compileExpression as compileForTools, directiveRefuses, type BindTarget, type ExpressionCall, type ExpressionMissing } from '@verajs/directives/compile';
import { each } from '@verajs/directives/each';
import { query } from '@verajs/directives/query';
import { sensors } from '@verajs/directives/sensors';

wire([renderer, directives]);
wireDirectives([untrusted, expressions, interactions, each, query, remote, sensors]);
const rhythm: Poll = poll;
wireDirectives([remote({ poll: rhythm })]);
// @ts-expect-error `every` is written on the element; the option takes the module
remote({ poll: '30s' });
wireDirectives([scopedCssWith({ tokens: { '--bp-wide': '80rem' } })]);
const cssEntries: ReadonlyArray<{ name: string }> = [scopedCss, servedCss];
void cssEntries;
void [directivesEngine, standaloneEngine];
const region2 = document.createElement('div');
activateDirectives(region2);
const directiveState: Record<string, unknown> | null = stateOf(region2);
void directiveState;
const pending: Promise<void> = settled();
void pending;
const evaluate = compileExpression('a + 1');
void evaluate;
const call: ExpressionCall = (name, args) => `${name} ${args.length}`;
const missing: ExpressionMissing = (name, at) => { throw new Error(`${name} at ${at}`); };
const called: unknown = compileForTools('cms.page(slug).title', { call, missing })(([key]) => key);
void called;
const described: BindTarget = { localName: 'script', getAttributeNames: () => ['type'] };
const refused: boolean = bindRefuses('type', described) || bindRefuses('href') || bindRefuses('type', document.body);
void refused;
const refusal: string | null = directiveRefuses('sync', described) ?? directiveRefuses('text', document.body);
void refusal;
// @ts-expect-error a directive is refused on an element: without one there is no answer
directiveRefuses('text');
deactivateDirectives(region2);
namespace('acme');
observe(document);
trust(region2);
strict();
void wireKernel;
// @ts-expect-error a state is read from an element
stateOf('menu');

/** `allowRefresh`: the gate from its own entry is what the option takes, on both writers; a bare rule is not. */
import { allowRefresh } from '@verajs/renderer/allow-refresh';
import { allowRefresh as allowDirectiveRefresh } from '@verajs/directives/allow-refresh';
wire([renderer({ allowRefresh: allowRefresh(true) })]);
wireDirectives([interactions({ allowRefresh: allowDirectiveRefresh((url, element) => url.origin === element.ownerDocument.location.origin) })]);
// @ts-expect-error the option takes the gate, not the rule
renderer({ allowRefresh: true });
// @ts-expect-error a rule answers yes or no, not a promise
allowRefresh(async () => true);

/**
 * **`@verajs/motion`: the reveal page, every way**, each as its README writes it. `motion({ play })`, `motionLite({ play })`
 * and `motionHost({ play })` must each answer a connector the kernel accepts: typed as one union return, the README's
 * own first line failed to compile here.
 */
import { wireDirectives as wireReveal, motion as revealMotion } from '@verajs/motion/starter';
import { wireDirectives as wireLite, motionLite } from '@verajs/motion/starter-lite';
import { motionHost as hostMotion } from '@verajs/motion/host';
import { intersection as hostIntersection } from '@verajs/motion/intersection';
import { springs } from '@verajs/motion/springs';
wireReveal([revealMotion({ play: 0.6 }), springs]);
wireReveal([revealMotion]);
wireLite([motionLite({ play: 0.6 })]);
wireLite([motionLite]);
wireKernel([hostMotion({ play: 0.6 }), hostIntersection]);
wireKernel([hostMotion, hostIntersection]);
/** The other entries of motion, each wired into the kernel as its README says, and the server's call with the page's own array. */
import { motion as motionRoot, enableMotion } from '@verajs/motion';
import { kinetics, wireFunctions, EVENTS } from '@verajs/motion/kinetics';
import { scroll as scrollDriver } from '@verajs/motion/scroll';
import { pointer } from '@verajs/motion/pointer';
import { tilt } from '@verajs/motion/tilt';
import { paint } from '@verajs/motion/paint';
import { path as motionPath } from '@verajs/motion/path';
import { sequence } from '@verajs/motion/sequence';
import { split } from '@verajs/motion/split';
import { stagger } from '@verajs/motion/stagger';
import { presets } from '@verajs/motion/presets';
import { keyframes } from '@verajs/motion/keyframes';
import { playback, type Playback } from '@verajs/motion/playback';
import { tween, type TweenOptions } from '@verajs/motion/tween';
import { renderMotion } from '@verajs/motion/ssr';
import { renderHostMotion } from '@verajs/motion/host-ssr';
import { MOTION_ATTR } from '@verajs/motion/internal';
wireKernel([motionRoot({ play: 0.6 }), motionRoot, scrollDriver, pointer, tilt, paint, motionPath, split, stagger, presets]);
wireKernel([kinetics, sequence, keyframes]);
const held: Playback = playback(document.body).pause().play();
const counting: TweenOptions = { duration: 0.4, ease: 'ease-out', onUpdate: (value) => { document.title = value.toFixed(0); } };
const counted: Promise<boolean> = tween(0, 100, counting);
void [held, counted];
// @ts-expect-error a tween needs an onUpdate
void tween(0, 1, {});
wireKernel([kinetics({}), sequence({ allowedOrigins: ['https://cdn.example.com'] })]);
wireFunctions({ grow: (node, progress) => { node.style.opacity = String(progress); } });
enableMotion();
const servedMotions: number = renderMotion(document, { wire: [hostMotion, presets] }).rendered + renderHostMotion(document, { wire: [hostMotion] }).rendered;
void [servedMotions, EVENTS, MOTION_ATTR];
// @ts-expect-error play is seconds, a number
revealMotion({ play: 'slow' });
// @ts-expect-error play is seconds, a number
motionLite({ play: 'slow' });
