/**
 * **An input, a button and a popover that fills the input**, for a picker over the author's own `<input>`: opening and
 * closing, where focus goes at each, the button's name and state, the keys that open it from the input, and the write.
 * What is in the popover, and what choosing does, are the caller's: a time closes when chosen, a color writes on every move.
 *
 * Opening, Escape, the press outside, the top layer and expanded or not are the platform's (`popover="auto"` and
 * `popovertarget`). Nothing the author wrote is moved, and what is written on the author's nodes is taken off at `release()`
 * where it is still what was written.
 *
 * `<vera-time-picker>` is its one caller. `<vera-date-picker>` has the same logic in its own file, from before this one, and
 * nothing has shown yet that it can move here.
 */
import { labelName } from './control-name.js';
import { createCrossed } from './crossed.js';
import { createStandIn, isPopoverOpen } from './stand-in.js';

/**
 * Why a picker closed, so the caller can decide what to keep. `chosen` is the caller's own `close()`; `trigger` a press on
 * the button; `outside` a press elsewhere; `focus` focus leaving the element; `off` an input that was disabled or made
 * read-only, or a caller with nothing left to offer; `released` a picker let go. `unknown` is anything that cannot be seen from a page: a script's `hidePopover()`,
 * another popover opening, a phone's back gesture.
 */
export type PickerClosed = 'chosen' | 'escape' | 'trigger' | 'outside' | 'focus' | 'off' | 'released' | 'unknown';

/** What a picker needs from its caller. */
export type PickerOptions = {
  /** The element around the input; the button and the popover go in it. */
  host: HTMLElement;
  /** The author's input. */
  input: HTMLInputElement;
  /** The component's name (`time-picker`): its marks are `data-vera-<name>`, its anchor property `--_vera-<name>-anchor`. */
  name: string;
  /** What opens: the popover's role, and the button's `aria-haspopup`, which takes the same words. */
  opens: 'dialog' | 'listbox' | 'grid' | 'menu' | 'tree';
  /** `@vera-hooks/anchor`'s `anchor`, for an input that runs the other way than the page (`createCrossed`). Without it the sheet alone places. */
  anchor?: Parameters<typeof createCrossed>[2];
  /** The path of the made button's icon, stroked in a box of 24. */
  icon: string;
  /** The author's own popover; null makes one. */
  popup: HTMLElement | null;
  /** The button's words, before the input's own label. Read at connect and at each opening. */
  words: () => string;
  /** Just before it shows: fill the popover. False refuses the opening. A listener of the page's may still cancel it after. */
  prepare: () => boolean;
  /** It shows: focus something inside. Not called where an `autofocus` has. */
  focus: () => void;
  /** It shows, and the input was typed in, reset or given another attribute. */
  follow: () => void;
  /** It is closing, after focus went back. Not called for an opening that was refused. */
  closed?: (why: PickerClosed) => void;
};

/** A picker being served. */
export type Picker = {
  readonly trigger: HTMLButtonElement;
  readonly popup: HTMLElement;
  /** Showing now, as the popover itself says. */
  shown: () => boolean;
  /** Not to be edited now: disabled (a `<fieldset>`'s too) or read-only. */
  off: () => boolean;
  /** The input's accessible name with the button and the popover left out. */
  label: () => string;
  /**
   * Closes it. Give the key event that chose: the rest of that press is kept from the node focus goes back to, where a
   * held Enter would submit the form or press the button again.
   */
  close: (why: PickerClosed, event?: Event) => void;
  /**
   * Writes the input as a user's edit does, then says the events named, also where the value is the same: a color says
   * `input` at each move and `change` once at the end. False, and nothing, while the input is off.
   */
  write: (value: string, events: readonly ('input' | 'change')[]) => boolean;
  /** After a change of the input's attributes. Writes only what differs, so an observer may call it. */
  refresh: () => void;
  /** Its button or popover was taken out, or the author's own button came: release it and make another. */
  stale: () => boolean;
  /** Says the button's name again, once something else may have labeled the input. */
  rename: () => void;
  release: () => void;
};

const SVG = 'http://www.w3.org/2000/svg';
const TRIGGER = 'button[data-vera-part="trigger"]';
/** The inputs whose own picker Space opens in an engine. In every other one Space is text. */
const SPACE_OPENS = /^(?:date|time|month|week)/;

/** The button's icon, in the text's color. */
const glyph = (doc: Document, icon: string): SVGElement => {
  const svg = doc.createElementNS(SVG, 'svg');
  for (const [name, value] of [['viewBox', '0 0 24 24'], ['width', '1.25em'], ['height', '1.25em'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['aria-hidden', 'true']] as const)
    svg.setAttribute(name, value);
  svg.appendChild(doc.createElementNS(SVG, 'path')).setAttribute('d', icon);
  return svg;
};

/** Sets an attribute the author did not write, and answers how to take it off, where it is still what was set. */
const give = (node: Element, name: string, value: string): (() => void) => {
  if (node.hasAttribute(name)) return () => {};
  node.setAttribute(name, value);
  return () => {
    if (node.getAttribute(name) === value) node.removeAttribute(name);
  };
};

/** Adds an anchor name beside those the page gave, and answers how to take it off. */
const giveAnchor = (node: HTMLElement, name: string): (() => void) => {
  const styled = node.hasAttribute('style');
  const before = node.style.getPropertyValue('anchor-name');
  node.style.setProperty('anchor-name', before === '' || before === 'none' ? name : `${before}, ${name}`);
  /** As the engine writes it back, which need not be as it was given. */
  const after = node.style.getPropertyValue('anchor-name');
  return () => {
    if (node.style.getPropertyValue('anchor-name') !== after) return;
    if (before === '') node.style.removeProperty('anchor-name');
    else node.style.setProperty('anchor-name', before);
    if (!styled && node.getAttribute('style') === '') node.removeAttribute('style');
  };
};

export const createPicker = (options: PickerOptions): Picker => {
  const { host, input, name, opens, icon, words, prepare, focus, follow, closed } = options;
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const mark = `data-vera-${name}`;
  /** The counter the library's ids share, so two copies never mint the same. */
  const uid = ((globalThis as Record<symbol, unknown>)[Symbol.for('vera.uid')] ??= { n: 0 }) as { n: number };
  const id = `vera-${name}-${++uid.n}`;
  const undo: (() => void)[] = [];

  const own = host.querySelector<HTMLButtonElement>(TRIGGER);
  const trigger = own ?? doc.createElement('button');
  if (own === null) {
    trigger.setAttribute('data-vera-part', 'trigger');
    trigger.append(glyph(doc, icon));
    /** Not in a label inside the element: its text would be part of the input's name. */
    const label = input.closest('label');
    (label !== null && host.contains(label) ? label : input).after(trigger);
    undo.push(() => trigger.remove());
  }
  const popup = options.popup ?? doc.createElement('div');
  /** Before it is in the page: a `div` with no `popover` shows. */
  undo.push(give(popup, 'popover', 'auto'), give(popup, 'id', `${id}-popup`), give(popup, 'role', opens));
  if (options.popup === null) {
    popup.setAttribute('data-vera-part', 'popup');
    host.append(popup);
    undo.push(() => popup.remove());
  }
  for (const [node, value] of [[input, 'input'], [trigger, 'trigger'], [popup, 'popup']] as const) undo.push(give(node, mark, value));
  /** The platform's own opening: its invoker keeps a press on the button from dismissing first, and says expanded or not. */
  undo.push(give(trigger, 'popovertarget', popup.id), give(trigger, 'type', 'button'), give(trigger, 'aria-haspopup', opens));

  const anchor = `--_${id}`;
  undo.push(giveAnchor(input, anchor));
  const use = (anchorName: string) => popup.style.setProperty(`--_vera-${name}-anchor`, anchorName);
  use(anchor);
  undo.push(() => popup.style.removeProperty(`--_vera-${name}-anchor`));
  const standIn = createStandIn({ popup, trigger: input, parent: host, name: anchor, use, part: 'point' });
  const crossed = options.anchor === undefined ? null : createCrossed(popup, input, options.anchor);

  const shown = (): boolean => isPopoverOpen(popup);
  const off = (): boolean => input.matches(':disabled') || input.readOnly;
  const label = (): string => labelName(input, [trigger, popup]);

  /** Named after the input, so two pickers on one page have two names: "Choose time, Start". */
  /** The popover's name as we wrote it. One the author or the page wrote is left alone, whenever it came. */
  let said: string | null = null;
  const rename = () => {
    const named = label();
    const name = `${words()}${named === '' ? '' : `, ${named}`}`;
    if (own === null) trigger.setAttribute('aria-label', name);
    if (popup.hasAttribute('aria-labelledby') || popup.getAttribute('aria-label') !== said) return;
    popup.setAttribute('aria-label', name);
    said = name;
  };
  undo.push(() => {
    if (said !== null && popup.getAttribute('aria-label') === said) popup.removeAttribute('aria-label');
  });

  /** Where focus goes back to: the input when a key in it opened the popover, else the button. */
  let opener: HTMLElement | null = null;
  /** The key that chose, until it is let go. */
  let held = '';
  /** The reason a close would have, were it to come now. */
  let why: PickerClosed | null = null;
  let forgetting = 0;
  /** The platform closes in the same task as the key or the press, if it closes: after that the reason is stale. */
  const forget = () => {
    win.clearTimeout(forgetting);
    forgetting = win.setTimeout(() => {
      why = null;
    }, 0);
  };
  const expect = (reason: PickerClosed | null) => {
    win.clearTimeout(forgetting);
    why = reason;
  };
  const close = (reason: PickerClosed, event?: Event) => {
    if (!shown()) return;
    if (event?.type === 'keydown') held = (event as KeyboardEvent).key;
    expect(reason);
    popup.hidePopover();
    expect(null);
  };
  const focusInside = (): boolean => popup.contains((popup.getRootNode() as Document | ShadowRoot).activeElement);

  const onBeforeToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'open') {
      const reason = why ?? 'unknown';
      expect(null);
      /** Escape and a choice leave focus inside; a press or a Tab elsewhere has moved it already. */
      if (focusInside()) (opener ?? trigger).focus();
      closed?.(reason);
      return;
    }
    if (event.defaultPrevented) return;
    if (off() || !prepare()) {
      event.preventDefault();
      /** Refused: no `toggle` comes, so the stand-in is put away here. */
      standIn.closed();
      return;
    }
    rename();
    crossed?.opening();
  };

  /** Heard before anything in the page, which may stop them. */
  const onDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    expect('escape');
    forget();
  };
  /** The platform closes when the press is let go, and only if it began outside too. */
  const onPointerDown = (event: Event) => {
    const path = event.composedPath();
    expect(path.includes(popup) || path.includes(trigger) ? null : 'outside');
  };
  const listen = () => {
    doc.addEventListener('keydown', onDocumentKeyDown, true);
    doc.addEventListener('pointerdown', onPointerDown, true);
    doc.addEventListener('pointerup', forget, true);
    doc.addEventListener('pointercancel', forget, true);
  };
  const unlisten = () => {
    doc.removeEventListener('keydown', onDocumentKeyDown, true);
    doc.removeEventListener('pointerdown', onPointerDown, true);
    doc.removeEventListener('pointerup', forget, true);
    doc.removeEventListener('pointercancel', forget, true);
  };

  const onToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'open') {
      opener = null;
      standIn.closed();
      crossed?.closed();
      unlisten();
      return;
    }
    crossed?.opened();
    listen();
    /** An `autofocus` of the author's in the popover has won already. */
    if (!focusInside()) focus();
  };

  const onTriggerClick = () => {
    /** Safari focuses no button at a press, and focus is to come back here. */
    trigger.focus();
    opener = null;
    /** Both before the platform's own `popovertarget` action, which runs after this event. */
    if (!shown()) return standIn.over();
    expect('trigger');
    forget();
  };

  /** The rest of the press that chose belongs to nobody: focus is on the input or the button by now. */
  const onHeld = (event: KeyboardEvent) => {
    if (held === '') return;
    if (event.key === held && (event.repeat || event.type === 'keyup')) event.preventDefault();
    if (!event.repeat) held = '';
  };
  /**
   * The keys that open the engine's own picker in a date or time field: Space, Alt+ArrowDown and F4, in one engine or
   * another. They open this one instead, so a field has one. Space is left alone in a field that takes text.
   */
  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (event.composedPath()[0] !== input || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || off()) return;
    if (event.altKey ? key !== 'ArrowDown' : key !== 'F4' && !(key === ' ' && SPACE_OPENS.test(input.type))) return;
    event.preventDefault();
    if (event.repeat) return;
    if (shown()) return focus();
    opener = input;
    standIn.over();
    popup.showPopover();
    if (shown()) return;
    /** Refused, by the page perhaps, after `prepare`. */
    opener = null;
    standIn.closed();
  };

  const onInput = (event: Event) => {
    if (event.composedPath()[0] === input && shown()) follow();
  };

  /** Focus went past the element's ends: an open popover is not left behind. */
  const onFocusOut = (event: FocusEvent) => {
    const to = event.relatedTarget as Node | null;
    /** A press elsewhere moves focus before the platform closes: it was the press. */
    if (to !== null && !host.contains(to)) close(why === 'outside' ? why : 'focus');
  };

  /** A disabled button of the author's stays disabled. What we last left it as tells the author's own change from ours. */
  let locked = trigger.disabled;
  let left = locked;
  const refresh = () => {
    if (off() && shown()) {
      /** The button is about to be disabled. */
      opener = input;
      close('off');
    }
    if (trigger.disabled !== left) locked = trigger.disabled;
    /** The input's own two, never `:disabled`: nothing is heard when a `<fieldset>` around it is enabled again. */
    left = locked || input.disabled || input.readOnly;
    if (trigger.disabled !== left) trigger.disabled = left;
    if (shown()) follow();
  };

  /** A reset reaches the form before its values are back: read a task later. */
  let resetting = 0;
  const onReset = (event: Event) => {
    if (event.composedPath()[0] !== input.form) return;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(refresh, 0);
  };

  const root = host.getRootNode();
  popup.addEventListener('beforetoggle', onBeforeToggle);
  popup.addEventListener('toggle', onToggle);
  trigger.addEventListener('click', onTriggerClick);
  /** Capture: the press that chose is told to `close()` further in, and is not itself to be read here as another. */
  host.addEventListener('keydown', onHeld, true);
  host.addEventListener('keyup', onHeld, true);
  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('input', onInput);
  host.addEventListener('change', onInput);
  host.addEventListener('focusout', onFocusOut);
  root.addEventListener('reset', onReset);
  rename();
  refresh();

  return {
    trigger,
    popup,
    shown,
    off,
    label,
    close,
    write: (value, events) => {
      if (off()) return false;
      /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      for (const type of events) input.dispatchEvent(new win.Event(type, { bubbles: true, composed: type === 'input' }));
      return true;
    },
    refresh,
    stale: () => !host.contains(trigger) || popup.parentNode === null || !host.contains(popup) || (own === null && [...host.querySelectorAll(TRIGGER)].some((each) => each !== trigger)),
    rename,
    release: () => {
      /** The button may be about to go. */
      opener = input;
      close('released');
      win.clearTimeout(resetting);
      win.clearTimeout(forgetting);
      unlisten();
      popup.removeEventListener('beforetoggle', onBeforeToggle);
      popup.removeEventListener('toggle', onToggle);
      trigger.removeEventListener('click', onTriggerClick);
      host.removeEventListener('keydown', onHeld, true);
      host.removeEventListener('keyup', onHeld, true);
      host.removeEventListener('keydown', onKeyDown);
      host.removeEventListener('input', onInput);
      host.removeEventListener('change', onInput);
      host.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('reset', onReset);
      standIn.release();
      crossed?.closed();
      if (trigger.disabled === left) trigger.disabled = locked;
      for (const each of undo) each();
    },
  };
};
