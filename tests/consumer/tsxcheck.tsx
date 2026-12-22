/**
 * A realistic **TSX** consumer, type-checked against the shipped `.d.ts` through the exact tsconfig
 * the docs tell people to write — `"jsx": "preserve"` plus `"types": ["@verajs/jsx"]`.
 *
 * It exists because the sibling `consumer.ts` cannot reach any of this: the JSX namespace is
 * ambient, so it is only exercised by a file that actually contains JSX, compiled by a config that
 * actually loads the package's types. That gap shipped a real defect. `key` on a FUNCTION COMPONENT
 * was `TS2322 — Property 'key' does not exist on type '{ title: string }'`, while the transform
 * handled it in both emitters and it ran correctly; the types forbade a feature the compiler
 * implements. A dash-named tag never showed it, because `IntrinsicElements`' index signature
 * accepts anything, so every in-repo check passed.
 *
 * It never runs. Everything here exists to be compiled.
 */
import '@vera-components/select';
import '@vera-components/input';
import '@vera-components/kbd';
import '@vera-components/tabs';
import '@vera-components/markdown-editor';
import '@vera-components/rich-text-editor';

/** A dash-named tag: bare props are properties, and anything is accepted. */
const element = <order-row item={{ id: 1 }} count={2} active />;

/** `key` on a dash-named tag — the path that always worked. */
const keyedElement = <order-row key="a" item={{ id: 1 }} />;

/** A function component, the shape a TSX app writes most. */
const Card = (props: { title: string; children?: unknown }) => <div>{props.title}</div>;

/** `key` on a COMPONENT — the regression this file exists for. */
const keyedComponent = <Card key={1} title="one" />;

/** Keys are compared by value, so any identity is legitimate — not just React's string | number. */
const stringKey = <Card key="two" title="two" />;
const objectKey = <Card key={{ id: 3 }} title="three" />;

/** Children pass through `ElementChildrenAttribute`. */
const withChildren = <Card title="four">a child</Card>;

/** A consumer types their own element by merging into IntrinsicElements — the reason it is an interface. */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- JSX IS a namespace; tsc reads it by that name
  namespace JSX {
    interface IntrinsicElements {
      'my-own-card': { heading: string };
    }
  }
}
const declared = <my-own-card heading="typed" />;

/**
 * **Event handlers on built-in elements infer their event** — reported from a real app on jsx 0.3.2,
 * where every inline `(e) => …` was TS7006 under `strict` because each element's props were one
 * `Record<string, unknown>`. Every line here fails to compile without the typed handlers: `e` would
 * be an implicit `any`. The reads (`button`, `value`, `key`, `viewBox`) are what prove the event
 * and `currentTarget` are the specific types, not merely something.
 */
const toggled = Math.random() > 0.5;
const listener = { handleEvent: (event: Event) => event.type };
const declaredAhead = (event: MouseEvent) => event.button;
const handlers = (
  <form onSubmit={(e) => e.submitter}>
    <input onInput={(e) => e.currentTarget.value} onKeyDown={(e) => e.key} onKeydown={(e) => e.key} />
    <button onClick={(e) => e.button + e.clientX} onDblClick={(e) => e.detail} onFocus={listener} />
    <button onClick={toggled && ((e) => e.button)} onBlur={undefined} onInput={null} />
    <button onClick={declaredAhead} />
    <select onChange={function () { return this.value; }} />
    <svg onClick={(e) => e.currentTarget.viewBox}><circle onPointerDown={(e) => e.currentTarget.r} /></svg>
    <div onMyEvent={(e) => e.type} data-anything={1} class="still permissive" />
    <order-row onAnything={(e: CustomEvent) => e.detail} />
  </form>
);

/** And the mistakes those types exist to catch. Each directive errors if its line ever compiles. */
// @ts-expect-error — a number is not a handler
const notAHandler = <input onInput={42} />;
// @ts-expect-error — a KeyboardEvent has no `button`
const wrongEvent = <input onKeyDown={(e) => e.button} />;
// @ts-expect-error — `currentTarget` is the input, which has no `viewBox`
const wrongElement = <input onClick={(e) => e.currentTarget.viewBox} />;

/**
 * **A component's tag is typed by importing its package**, whose register entry merges the tag into
 * `HTMLElementTagNameMap`: `e.currentTarget` is the element's own class, and an element that declares `'~events'`
 * types its own event under a native name. `<vera-select>`'s `change` carries the selection in `detail`;
 * `<vera-input>` declares none, so its `change` stays the native `Event`. Without the declarations each read below
 * is an error (`value` and `keys` are not on `HTMLElement`, `detail` is not on `Event`).
 */
const tagged = (
  <div>
    <vera-select onChange={(e) => e.detail.value} onInput={(e) => e.currentTarget.value} />
    <vera-select onChange={(e) => e.detail.selectedOptions.map((option) => option.value)} />
    <vera-input onChange={(e) => e.type} />
    <vera-tabs onTabchange={(e) => [e.detail.previous, e.currentTarget.findable]} />
    <vera-select onCreate={(e) => e.detail.option.label} onFilter={(e) => e.detail.query.length} />
    <vera-markdown-editor onBeforeformat={(e) => e.detail.change} />
    <vera-rich-text-editor onBeforeformat={(e) => e.detail.name} />
  </div>
);
const created = document.createElement('vera-select').value;
const queried = document.querySelector('vera-kbd')?.keys;
// @ts-expect-error — select's change detail has no `nope`
const wrongDetail = <vera-select onChange={(e) => e.detail.nope} />;
// @ts-expect-error — `beforeformat` is each editor's own: rich text's detail has no `change`, markdown's has
const otherEditor = <vera-rich-text-editor onBeforeformat={(e) => e.detail.change} />;
// @ts-expect-error — a name `'~events'` adds is checked like a native one: a number is no handler
const noHandler = <vera-select onFilter={3} />;
// @ts-expect-error — vera-input declares no change of its own: the native `Event` has no `detail`
const nativeChange = <vera-input onChange={(e) => e.detail} />;
/** The `~` member is type-only, so it is honestly optional: read without `?.` it is possibly undefined, as at runtime. */
// @ts-expect-error — '~events' is undefined at runtime, and the type says so
const notAtRuntime = document.createElement('vera-select')['~events'].change;

export {
  element, keyedElement, keyedComponent, stringKey, objectKey, withChildren, declared,
  handlers, notAHandler, wrongEvent, wrongElement,
  tagged, created, queried, wrongDetail, otherEditor, noHandler, nativeChange, notAtRuntime,
};
