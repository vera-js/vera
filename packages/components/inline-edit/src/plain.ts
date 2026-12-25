/**
 * **The `./plain` entry: your own `<input data-vera-inline-edit>` or `<textarea>` saved on Enter or as it is left, and put back with Escape, with no element of ours and no core.** The
 * look is `inline-edit.css`, which the page links and which needs no script. A field has nothing written on it, and nothing listening to it, until somebody is in it, so a table of a
 * thousand costs what one does. Importing this listens (its one side effect); `adopt(root)` in a shadow root.
 */
import { listenIn } from '@verajs/components-utils';
import { watchFields } from './inline-edit/checks.js';
import { EDITS, editOf, isField } from './inline-edit/edit.js';
import { BUTTON, INSIDE, KEY, MARK } from './inline-edit/mark.js';
import type { Edit, Field } from './types.js';

type Served = Field & { [KEY]?: Edit };

const isServed = (field: Element): field is Served => field.hasAttribute(MARK) && isField(field);

/** What serves `field`, from now on, while it has its mark. */
const serve = (field: Served): Edit => {
  if (field[KEY]) return field[KEY];
  const within = (): boolean => {
    const at = (field.getRootNode() as Document | ShadowRoot).activeElement;
    return at === field || (at !== null && fieldBy(at) === field);
  };
  const edit = editOf(field, field, `[${MARK}]`, (name) => field.getAttribute(`data-vera-${name}`), within);
  for (const type of EDITS) field.addEventListener(type, (event) => void (isServed(field) && edit.on(event)));
  field.addEventListener('focusout', (event) => {
    const to = (event as FocusEvent).relatedTarget as Element | null;
    if (isServed(field) && (to === null || fieldBy(to) !== field)) edit.left();
  });
  new MutationObserver(() => void (isServed(field) || edit.unfail())).observe(field, { attributeFilter: [MARK] });
  return (field[KEY] = edit);
};

/** The field that `target` is for: in a button that saves it, or in anything of the page's that names it. A button that names its own menu may stand in a toolbar that names the field. */
const fieldBy = (target: Element, by = INSIDE): Served | null => {
  for (let at = target.closest?.(by); at; at = at.parentElement?.closest(by) ?? null) {
    const root = at.getRootNode() as Document | ShadowRoot;
    for (const id of at.getAttribute('aria-controls')!.split(/\s+/)) {
      const field = root.getElementById(id);
      if (field !== null && isServed(field)) return field;
    }
  }
  return null;
};

/** Heard in capture, so a field is served before the event is at it. */
const onEvent = (event: Event): void => {
  const target = event.target as Element;
  if (event.type === 'reset') {
    /** The fields have their first values a moment after the event, if no listener cancels it. */
    const controls = [...(target as HTMLFormElement).elements] as Served[];
    target.ownerDocument.defaultView!.setTimeout(() => void (event.defaultPrevented || controls.forEach((control) => isServed(control) && control[KEY]?.settle())), 0);
  } else if (event.type === 'focusin') {
    if (target.matches?.(`[${MARK}]`) && isServed(target)) serve(target);
  } else if (event.type === 'focusout') {
    /** From what belongs to a field to what does not. A field hears its own, and one nobody was in has nothing to save. */
    const field = target.matches?.(`[${MARK}]`) ? null : fieldBy(target);
    const to = (event as FocusEvent).relatedTarget as Element | null;
    if (field !== null && to !== field && (to === null || fieldBy(to) !== field)) field[KEY]?.left();
  } else {
    /** Heard as `mousedown` too: after a tap the pointer is up before the mouse events that move focus. */
    const field = fieldBy(target);
    if (field !== null) serve(field).press();
  }
};
/** After the page's own listeners, which may refuse the press. */
const onClick = (event: Event): void => {
  const field = event.defaultPrevented ? null : fieldBy(event.target as Element, BUTTON);
  if (field !== null) serve(field).part((event.target as Element).closest(BUTTON)!.getAttribute('data-vera-part'));
};

/** Serves `root` (a document or a shadow root), once. `inline-edit.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (!listenIn(root, '_$veraInlineEditPlain$', ['focusin', 'focusout', 'pointerdown', 'mousedown', 'reset'], onEvent)) return;
  root.addEventListener('click', onClick);
  const at = root.activeElement;
  if (at !== null && isServed(at)) serve(at);
  if (__DEV__) watchFields(root);
};

if (typeof document !== 'undefined') adopt(document);

export type { InlineEditSaveDetail } from './types.js';
