import type { FocusHandoff, FocusHandoffOptions } from './types.js';

const CONTROLS = 'a[href],button,input,select,textarea,summary,[contenteditable],[tabindex]';
/** The attribute: a row may be a form with a field named `id`. */
const idOf = (row: Element): string => row.getAttribute('id') ?? '';
const controlsOf = (row: Element): HTMLElement[] => [...row.querySelectorAll<HTMLElement>(CONTROLS)];

/**
 * **Hands the focus on when its row leaves.** The row is held from the moment the focus comes to it until a person takes the focus elsewhere: to another element, or by a press on
 * nothing. The engine dropping it (a button that is `disabled` while the page waits, a row taken out) lets nothing go, so a row that leaves after a wait hands on too.
 *
 * @param host The element the rows are in, there before and after they come and go.
 */
export const focusHandoff = (host: HTMLElement, { items, target, empty, onLeave }: FocusHandoffOptions): FocusHandoff => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  /** The order before the next change. */
  let rows = [...items()];
  let held: Element | null = null;
  let was: HTMLElement | null = null;
  /** The control's place among its row's: they may be gone from it when it is asked for. -1 for the row itself. */
  let place = -1;
  /** The control was disabled, or taken out: it gets the focus again where it can take it. */
  let isDropped = false;
  let isPressing = false;
  let hadNone = false;
  const hasNone = (): boolean => doc.activeElement === null || doc.activeElement === doc.body;

  const onFocusin = ({ target: at }: FocusEvent): void => {
    held = [...items()].find((row) => row.contains(at as Element)) ?? null;
    was = at as HTMLElement;
    place = held === null ? -1 : controlsOf(held).indexOf(was);
    isDropped = false;
  };
  /** To an element that is in the list, `focusin` says which. To none: a person's, only while a press is what moves it. */
  const onFocusout = ({ relatedTarget: to }: FocusEvent): void => {
    if (to === null ? isPressing : !host.contains(to as Node)) held = null;
  };
  /** The engine moves the focus right after `mousedown` has been heard, a finger's too, which comes after its `pointerup`. */
  const onPressed = (): void => {
    if (!isPressing) return;
    isPressing = false;
    /** The engine had dropped the focus before, so no `focusout` tells of this press on nothing. */
    if (hadNone && hasNone()) held = null;
  };
  const onMousedown = (): void => {
    isPressing = true;
    hadNone = hasNone();
    /** The `mouseup` may never come, after a drag, and comes before this on a busy page. */
    win.setTimeout(onPressed, 0);
  };

  /** A held key goes on to press whatever has the focus, one row after another. So its repeats do nothing until it is let go. */
  const onHeldKey = (event: KeyboardEvent): void => {
    if (event.type === 'keydown' && !event.repeat) return mute(false);
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'keyup') mute(false);
  };
  let isKeyDown = false;
  const mute = (on: boolean): void => {
    for (const type of ['keydown', 'keyup'] as const) doc[on ? 'addEventListener' : 'removeEventListener'](type, onHeldKey as EventListener, true);
  };
  const onKey = ({ type }: Event): void => void (isKeyDown = type === 'keydown');

  /** Whether `at` took the focus: a hidden or disabled one does not, by the engine's own rule. */
  const focus = (at: HTMLElement | null | undefined): boolean => {
    at?.focus();
    return at != null && (at.getRootNode() as Document | ShadowRoot).activeElement === at;
  };
  const focusRow = (row: Element): boolean => {
    if (target !== undefined) return focus(target(row, was!));
    if (place < 0 && focus(row as HTMLElement)) return true;
    const controls = controlsOf(row);
    return focus(controls[place]) || controls.some(focus) || focus(row as HTMLElement);
  };

  const onChange = (records: readonly MutationRecord[]): void => {
    const before = rows;
    rows = [...items()];
    const here = new Set(rows);
    /** The same row: itself, or one drawn anew with its `id`. */
    const nowOf = (row: Element): Element | undefined => (here.has(row) ? row : idOf(row) === '' ? undefined : rows.find((each) => idOf(each) === idOf(row)));
    const from = held;
    if (from !== null) {
      const now = nowOf(from);
      const its = (from.getRootNode() as Document | ShadowRoot).activeElement;
      const isIn = its !== null && from.contains(its);
      /** An engine may leave the focus on a disabled control. */
      isDropped = was!.matches(':disabled') || ((isDropped || records.some(({ removedNodes }) => [...removedNodes].some((node) => node.contains(was)))) && !isIn);
      /** The page's own move of the focus counts, and one into a frame, which no `focusout` names. A hidden row may have it until the engine's next check. */
      if (!hasNone() && !isIn) held = null;
      else if (now === from) {
        if (isDropped && !isIn && focus(was)) isDropped = false;
      } else {
        const at = before.indexOf(from);
        const next = now ? [now] : [...before.slice(at + 1), ...before.slice(0, Math.max(at, 0)).reverse()].flatMap((row) => nowOf(row) ?? []);
        /** Every row is another: the one at its place. */
        if (next.length === 0 && rows.length > 0) next.push(...rows.slice(Math.min(Math.max(at, 0), rows.length - 1)), ...rows);
        held = null;
        if (next.some(focusRow) || (rows.length === 0 && focus(empty?.()))) mute(isKeyDown);
      }
    }
    const fewer = before.length - rows.length;
    if (fewer <= 0) return;
    const gone = before.filter((row) => nowOf(row) === undefined);
    /** More gone than fewer: some were drawn anew, and only an `id` tells which. */
    onLeave?.(rows.length, gone.length === fewer ? gone : gone.filter((row) => idOf(row) !== ''));
  };
  const observer = new win.MutationObserver(onChange);
  observer.observe(host, { childList: true, subtree: true, attributes: true });
  host.addEventListener('focusin', onFocusin);
  host.addEventListener('focusout', onFocusout);
  win.addEventListener('mousedown', onMousedown, true);
  win.addEventListener('mouseup', onPressed, true);
  win.addEventListener('keydown', onKey, true);
  win.addEventListener('keyup', onKey, true);
  return {
    release: () => {
      observer.disconnect();
      mute(false);
      held = null;
      host.removeEventListener('focusin', onFocusin);
      host.removeEventListener('focusout', onFocusout);
      win.removeEventListener('mousedown', onMousedown, true);
      win.removeEventListener('mouseup', onPressed, true);
      win.removeEventListener('keydown', onKey, true);
      win.removeEventListener('keyup', onKey, true);
    },
  };
};
