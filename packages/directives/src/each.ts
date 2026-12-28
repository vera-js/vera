/**
 * **`@verajs/directives/each`: an element for every item of a list.** An entry of its own, so a page without a list pays
 * nothing for it.
 *
 * ```js
 * wireDirectives([expressions, interactions, each]);
 * ```
 * ```html
 * <ul data-vd-state="{ todos: [] }">
 *   <template data-vd-each="todos as todo" data-vd-each-key="todo.id" data-vd-each-index="i">
 *     <li><b data-vd-text="todo.title"></b><button data-vd-on-click="{ todo.done: !todo.done }">Done</button></li>
 *   </template>
 * </ul>
 * ```
 *
 * - **The template stays, and the rows stand after it.** Its content is inert, so nothing flashes and no picture loads
 *   before there is an item; and a row's item is there before the walk reaches the row.
 * - **With a key** a row goes where its item goes, with its focus and what was typed in it. Without one, rows are taken in
 *   order. The rows that already stand in order are not touched, and as many as can be are left so.
 * - **Rows the page was served with are taken over** by their key (`data-vera-each`), not drawn again. The template says how
 *   many there are, so what stands after them is never one.
 * - **`[]` takes the rows away; `null` waits**, and leaves what is there.
 * - **A row may write its own item**: the list is copied with the new item in it and written where it was read, so every
 *   other reader of the list sees the change, and saving it does.
 */
import { bridge } from './bridge.js';
import { own } from './own-reads.js';
import type { Ctx, Directive, EngineConnector, EngineSeams, ProvidedWrite } from './types.js';

/** `todos`, `group.todos as todo`, `@todos as todo`: where the list is read, and an item's name in a row. */
const VALUE = /^\s*(@?[A-Za-z_][\w.-]*)(?:\s+as\s+([A-Za-z_][\w-]*))?\s*$/;
const NAME = /^[A-Za-z_][\w-]*$/;
const ATTRIBUTE = 'data-vd-each';
/** A row's key, on the row, and how many rows there are, on the template: how a served page's rows are found again. No directive's name, so nothing asks who claims it. */
const ROW = 'data-vera-each';
/** Called on the node, never asked of it: a form's field can stand in for either (`own-reads.ts`). A climb that asks the form never ends, and a row that is a form with a button named `remove` would stay. */
const [parentOf, drop] = own('parentNode remove') as [(this: Node) => Node | null, (this: Node) => void];

type Row = { readonly _el: Element; readonly _write: ProvidedWrite; _at: number; _item: unknown };

/**
 * The places, in rising order, that make the longest run already in order: those rows stay, the others move. `was` holds
 * each row's place before, or -1 for a new one. The run goes through `held`, the place of the row that has the focus (-1
 * for none): moved by an engine with no `moveBefore`, it would lose it.
 */
const settledPlaces = (was: readonly number[], held: number): Set<number> => {
  /** `ends[n]`: the place whose old place is the lowest a run of n + 1 can end with; `before[place]`: the one ahead of it. */
  const ends: number[] = [];
  const before: number[] = [];
  for (let at = 0; at < was.length; at++) {
    if (was[at]! < 0 || (held >= 0 && at !== held && at < held !== was[at]! < was[held]!)) continue;
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (was[ends[middle]!]! < was[at]!) low = middle + 1;
      else high = middle;
    }
    before[at] = low > 0 ? ends[low - 1]! : -1;
    ends[low] = at;
  }
  const stay = new Set<number>();
  for (let at = ends.length > 0 ? ends[ends.length - 1]! : -1; at >= 0; at = before[at]!) stay.add(at);
  return stay;
};

/** `moveBefore` keeps the focus, an iframe's page and a running animation where the engine has it; it moves only what is on the page. */
const place = (parent: ParentNode & Node, el: Element, next: Node | null): void => {
  const mover = parent as { moveBefore?: (node: Node, next: Node | null) => void };
  if (mover.moveBefore !== undefined && el.isConnected && parent.isConnected) mover.moveBefore(el, next);
  else parent.insertBefore(el, next);
};

/** What draws the list under one template, or nothing where the markup is refused. */
const listOf = (el: Element, ctx: Ctx, provide: EngineSeams['provide']): { draw: () => void; end: () => void } | undefined => {
  const found = VALUE.exec(el.getAttribute(ATTRIBUTE)!);
  const [, source = '', name = 'item'] = found ?? [];
  const [head, ...keyPath] = (el.getAttribute(`${ATTRIBUTE}-key`) ?? '').trim().split('.');
  const index = el.getAttribute(`${ATTRIBUTE}-index`)?.trim();
  if (found === null || (head !== '' && head !== name) || (index && (index === name || !NAME.test(index)))) {
    ctx.reject('each-bad-value', [name]);
    return;
  }
  const pattern = el.localName === 'template' ? (el as HTMLTemplateElement).content : null;
  const first = pattern?.firstElementChild;
  if (!first || first.nextElementSibling !== null || first.localName === 'template') {
    ctx.reject('each-pattern');
    return;
  }
  /** Both would order and hide the same elements, and `list` counts the template among its items. */
  if (el.parentElement?.hasAttribute('data-vd-list')) {
    ctx.reject('each-with-list');
    return;
  }
  for (const key of [name, index])
    if (key !== undefined && /^_vd|^__proto__$/.test(key)) {
      ctx.reject('state-reserved-key', [key]);
      return;
    }

  let rows: Map<string, Row> | null = null;

  /** An item's key as text, since that is what a served row carries: 42 and "42" are one key. */
  const keyOf = (item: unknown, at: number, taken: ReadonlyMap<string, Row>): string => {
    if (head === '') return String(at);
    let key = item;
    for (const part of keyPath) key = key !== null && typeof key === 'object' && Object.hasOwn(key, part) ? (key as Record<string, unknown>)[part] : undefined;
    const text = String(key);
    if (key !== null && key !== undefined && typeof key !== 'object' && !taken.has(text)) return text;
    ctx.reject('each-key', [text]);
    return `${text} #${at}`;
  };

  const row = (element: Element): Row => {
    const made: Row = {
      _el: element,
      _at: 0,
      _item: undefined,
      _write: (key, value) => {
        if (key === index) {
          ctx.reject('key-not-writable', [key]);
          return true;
        }
        if (key !== name) return false;
        const list = ctx.get(source);
        /** The row's place, unless the list has changed and not been drawn again yet. */
        const at = Array.isArray(list) ? (list[made._at] === made._item ? made._at : list.indexOf(made._item)) : -1;
        if (at < 0) {
          ctx.reject('each-item-gone', [source]);
          return true;
        }
        const copy = [...(list as unknown[])];
        copy[at] = value;
        ctx.set(source, copy);
        /** As the list hands it out, so a second write before the list is drawn again finds its place; the row's own copy next. */
        const now = ctx.get(source);
        if (Array.isArray(now)) made._item = now[at];
        return false;
      },
    };
    return made;
  };

  /** The rows already on the page: as many elements after the template as it says, each with its key. An element that only looks like one is the page's own, and another list's template carries the same mark. */
  const served = (): Map<string, Row> => {
    const there = new Map<string, Row>();
    const count = Number(el.getAttribute(ROW));
    let at = 0;
    for (let one = el.nextElementSibling; at < count && one !== null && one.hasAttribute(ROW) && !one.hasAttribute(ATTRIBUTE); one = one.nextElementSibling) {
      const made = row(one);
      made._at = at++;
      const key = one.getAttribute(ROW)!;
      there.set(there.has(key) ? `${key} #${at} twice` : key, made);
    }
    return there;
  };

  const draw = (): void => {
    const list = ctx.get(source);
    const parent = el.parentNode;
    if (list === null || list === undefined || parent === null) return;
    if (!Array.isArray(list)) {
      ctx.reject('each-not-list', [source]);
      return;
    }
    const old = rows ?? served();
    const next = new Map<string, Row>();
    const was: number[] = [];
    for (let at = 0; at < list.length; at++) {
      const item: unknown = list[at];
      const key = keyOf(item, at, next);
      const values: Record<string, unknown> = { [name]: item };
      if (index) values[index] = at;
      let one = old.get(key);
      let from = one?._at ?? -1;
      if (one !== undefined) {
        one._at = at;
        one._item = item;
        /** It started before its item was there: a new element takes its place, and the old one goes with the leftovers. */
        if (!provide(one._el, values, one._write)) one = undefined;
        else old.delete(key);
      }
      if (one === undefined) {
        from = -1;
        one = row(el.ownerDocument.importNode(first, true));
        one._at = at;
        one._item = item;
        one._el.setAttribute(ROW, key);
        provide(one._el, values, one._write);
      }
      was.push(from);
      next.set(key, one);
    }
    rows = next;
    for (const gone of old.values()) drop.call(gone._el);
    /** On the page at every length, for a server, a start after this one and a copy of the page alike. */
    if (el.getAttribute(ROW) !== String(next.size)) el.setAttribute(ROW, String(next.size));
    /** The child of the list's parent that has the focus in it: a row, or something else. */
    let focused: Node | null = (el.getRootNode() as Partial<DocumentOrShadowRoot>).activeElement ?? null;
    for (let over; focused !== null && (over = parentOf.call(focused)) !== parent; ) focused = over;
    const order = [...next.values()];
    const held = focused === null ? -1 : order.findIndex(({ _el }) => _el === focused);
    const stay = settledPlaces(was, held >= 0 && was[held]! >= 0 ? held : -1);
    let last: Element = el;
    order.forEach(({ _el }, at) => {
      /** A row that stays by our reckoning may have been moved or taken out by someone else: 4 is a sibling further on. */
      if (!stay.has(at) || (last.nextSibling !== _el && (parentOf.call(_el) !== parent || last.compareDocumentPosition(_el) !== 4))) /*@__NOINLINE__*/ place(parent, _el, last.nextSibling);
      last = _el;
    });
  };

  let drawing = false;
  let again = false;
  return {
    /**
     * One at a time. Giving a row its item runs the row's directives, and one that writes to the list then (a `watch` on its
     * place) runs this once more inside itself: the drawing under way ends first, and then reads the list again.
     */
    draw: () => {
      again = drawing;
      if (drawing) return;
      drawing = true;
      try {
        do {
          again = false;
          draw();
        } while (again);
      } finally {
        drawing = false;
      }
    },
    /** The rows stay beside a template that is only leaving with its parent, or starting again: the next start takes them over. */
    end: () => {
      if (rows === null || (el.hasAttribute(ATTRIBUTE) && el.nextElementSibling?.hasAttribute(ROW))) return;
      for (const gone of rows.values()) drop.call(gone._el);
      el.removeAttribute(ROW);
    },
  };
};

const connectEach: EngineConnector = ({ directive, provide }) => {
  const list: Directive = {
    name: 'each',
    value: 'literal',
    /** Before anything else on the page that comes after it is walked, and after nothing: a template carries no other directive. */
    priority: 5,
    docs: {
      summary: 'Draws the element in the template once for every item of a list.',
      example: '<template data-vd-each="todos as todo" data-vd-each-key="todo.id">',
    },
    setup: (el, ctx) => {
      const drawn = listOf(el, ctx, provide);
      return drawn && { apply: drawn.draw, teardown: drawn.end };
    },
    ssr: (el, _value, ctx) => listOf(el, ctx, provide)?.draw(),
  };
  directive(list);
  /** They say how, and do nothing themselves; registered so that each is a known name. */
  directive({
    name: 'each-key',
    value: 'literal',
    docs: { summary: "What tells one item of data-vd-each from another: its row goes where it goes.", example: 'data-vd-each-key="todo.id"' },
  });
  directive({
    name: 'each-index',
    value: 'literal',
    docs: { summary: "The name a row of data-vd-each reads its place under, from 0.", example: 'data-vd-each-index="i"' },
  });
};

export const each = bridge('each', connectEach);
