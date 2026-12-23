/**
 * **<vera-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The input is the user's own `<input>`, read where it is and never moved: it is the form participant, so autofill,
 * validity, reset, `<fieldset disabled>` and bfcache stay the platform's. Only when the user wrote no input does the
 * element render one (`[data-vera-part="input"]`, server-side too), whose name, type, placeholder and autocomplete follow
 * the host's; `value` is the input's text, as on a plain one (`input/value.ts`). The parts it adds (clear, the loading
 * mark) are its own, written beside the input after render, so a render never owns the user's children.
 */
import { effect, html, inserts, isServer, signal, untrack } from '@verajs/core';
import { adoptOwnSheet, beginsAlone, borrow, labelName, writeField } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { clearShown, escapeClears, FOLLOWED, warnings } from './input/decide.js';
import type { ClearState } from './input/decide.js';
import { capsHint } from './input/caps.js';
import { place } from './input/place.js';
import { revealing } from './input/reveal.js';
import { inputOf, isOurs, put, typeOf } from './input/served.js';
import { LOOK, SHEET } from './input/sheet.js';
import { firstText, followDefault, giveWaiting, handOver, takeOver, textBefore } from './input/value.js';
import type { InputHost } from './types.js';
import { hearing } from './input/shortcut.js';

/**
 * The tag and the element's declared attributes, handed to core's `define` by `register.ts`. Not `value`: its property is
 * the input's text, not the attribute's.
 */
export const options = {
  tag: 'vera-input',
  /** `define` builds the class and `register` (`input/value.ts`) registers it, once `value` is on it. */
  register: false,
  attributes: [...FOLLOWED, 'clearable', 'clear-label', 'loading', 'reveal', 'reveal-label', 'caps-lock-hint', 'caps-lock-message', 'scale', 'shortcut'],
  /** The parts written beside the input are this element's own, never a render's: a re-render keeps them. */
  foreignNodes: 'preserve',
  /** Its children are the author's (an input, a label): a page wiring light-DOM slots must not park them. */
  ownsChildren: true,
} as const;

/** The clear decision's view of the input, read now. `:disabled` covers a disabled `<fieldset>` around it. */
const stateOf = (input: HTMLInputElement): ClearState => ({
  /** Text that is no number reads as '' from a number input, and is still there to clear. */
  value: input.value === '' && input.validity.badInput ? '?' : input.value,
  disabled: input.matches(':disabled'),
  readOnly: input.readOnly,
  expanded: input.getAttribute('aria-expanded'),
});

/**
 * **Clears through the platform's own editing**, so the input's undo history keeps the text: `select()` then
 * `execCommand('delete')` fires a trusted `input` (`deleteContentBackward`) that frameworks see as typing, and Ctrl/Cmd+Z
 * restores it (measured on Chromium 151, Firefox 153 and WebKit 26.5; the value setter dropped the undo stack on all
 * three). It undoes as the user's own deletion does, no better: Playwright's WebKit 27.2 on macOS usually folds a
 * delete that follows typing into the typing's undo step, Backspace's too, and no selection change made here opens a
 * new step (measured 2026-11-22). Only where `execCommand` refuses does the setter run, with an `input` and a
 * `change` built from the input's own window, so a framework's `instanceof` checks see their realm's classes.
 *
 * The two paths differ on `change`, on purpose: the platform's editing fires it at blur, as for typing, while the
 * setter fires it at once, since a value set by script leaves the input clean and no `change` would ever come.
 */
const clear = (input: HTMLInputElement): void => {
  input.focus();
  input.select();
  const doc = input.ownerDocument;
  /** jsdom and some embedded engines have no execCommand at all: a missing one is a refusal, never a throw. */
  if (typeof doc.execCommand === 'function' && doc.execCommand('delete')) return;
  const win = doc.defaultView;
  if (win === null) return;
  /** The prototype's setter, not the instance's: React 19 tracks a controlled value through an own-property setter. */
  writeField(input, '');
  input.dispatchEvent(new win.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
  input.dispatchEvent(new win.Event('change', { bubbles: true }));
};

/**
 * A press on the clear button never takes focus from the input: an engine focuses a pressed button even at
 * `tabIndex = -1`, so the input blurred (a page's blur handler and validate-on-blur ran) before the clear put focus
 * back (a browser row). One function for every instance: it reads nothing but its event. It also stops a drag-select
 * starting on the glyph, and the input's own selection is not kept: the clear selects the whole value to delete it.
 * A tap is covered by the compatibility mousedown that follows it, a HYPOTHESIS with no touch device to measure on.
 */
const keepFocus = (event: MouseEvent): void => event.preventDefault();

/** The clear button: a real button, named, out of the tab order (select-all then Delete, or Escape, is the keyboard's). */
const makeClear = (doc: Document): HTMLButtonElement => {
  const button = doc.createElement('button');
  button.type = 'button';
  button.tabIndex = -1;
  button.setAttribute('data-vera-part', 'clear');
  button.setAttribute('data-vera-input', '');
  return button;
};

/**
 * Development: the warnings this host and its input call for, once per connect. Read a task after connect, so a
 * `<vera-field>` around it (whose wiring labels the input in its own effect) has run first.
 */
const warn = (host: InputHost, input: HTMLInputElement): void => {
  const subject = `<${host.localName}>`;
  for (const code of warnings({
    /** The name a reader would say, not whether an attribute is there: an empty label or one naming no element is none (a placeholder is not one). */
    named: labelName(input) !== '',
    reveal: host.hasAttribute('reveal'),
    type: input.type,
    sizeOnHost: host.hasAttribute('size'),
  }))
    /** Each code is named literally at its call (the diagnostics table reads the calls); a new one fails the type check here. */
    if (code === 'input-no-name') console.warn(diagnostic('input', subject, 'input-no-name', __DEV__ && PROSE['input-no-name']()));
    else if (code === 'input-reveal-not-password')
      console.warn(diagnostic('input', subject, 'input-reveal-not-password', __DEV__ && PROSE['input-reveal-not-password'](quoted(input.type))));
    else if (code === 'input-size-on-host') console.warn(diagnostic('input', subject, 'input-size-on-host', __DEV__ && PROSE['input-size-on-host']()));
    else code satisfies never;
  /**
   * A box inside the box: the look resets the inner input's border, so a border still computed there comes from a
   * rule of the page that wins over it: in a document any in no layer, in a shadow root a stronger one. Read once, here, in development only, and
   * only where the look is in force: the box itself draws a border (where the sheet could not be adopted, jsdom
   * among them, the input keeps the UA's border and nothing is wrong).
   */
  if (host.hasAttribute('data-vera-input-host') && !host.closest('[data-vera-look="none"]') && !input.closest('[data-vera-look="none"]')) {
    const view = host.ownerDocument.defaultView;
    const width = (node: Element) => parseFloat(view!.getComputedStyle(node).borderTopWidth) || 0;
    if (view !== null && width(host) > 0 && width(input) > 0)
      console.warn(diagnostic('input', subject, 'input-inner-border', __DEV__ && PROSE['input-inner-border']()));
  }
};

/**
 * **Clear, while `clearable`**: one `input` listener, one `keydown` (Escape, acted on only for a search input: the type
 * is read at the key, since a page may change it) and a `reset` listener on the input's root (its form matched at the event), which reset changes
 * without an `input` event; a `pageshow` restoring the page from bfcache is read the same way. Nothing at all without
 * the option. Returns the release.
 *
 * **Where the sheet is adopted it decides** (`CLEAR_GONE`), since a value a script writes fires no event: empty is `:placeholder-shown`,
 * for which an input with no placeholder is lent one space. The listeners are for what it cannot say: an input type that shows no
 * placeholder (a date), and a root that took no sheet. A text written through the host's `value` is read at once, for those.
 *
 * `lends` is false where the host gives our input a placeholder of its own.
 */
const clearing = (host: InputHost, input: HTMLInputElement, lends: boolean): (() => void) => {
  const doc = input.ownerDocument;
  const win = doc.defaultView;
  const button = makeClear(doc);
  button.setAttribute('aria-label', host.clearLabel ?? 'Clear');
  const lent = borrow();
  const show = (): void => {
    const state = stateOf(input);
    const sheet = SHEET in input.getRootNode();
    /** Here, not once: a page that renders its own `placeholder=""` again has taken it off. */
    if (lends && sheet && input.placeholder === '') lent.write(input, 'placeholder', ' ');
    button.hidden = sheet ? state.value === '' && !input.matches(':placeholder-shown') : !clearShown(state);
  };
  const onClick = (): void => {
    /** Asked again: nothing says that the page has made the input read-only or disabled since, and then the deletion would be another field's. */
    if (clearShown(stateOf(input))) clear(input);
    show();
  };
  const onKeydown = (event: KeyboardEvent): void => {
    /** 229: Safari's key that ends an input method's composition comes after it, with `isComposing` false. */
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.keyCode === 229 || !escapeClears(input.type, stateOf(input))) return;
    event.preventDefault();
    clear(input);
    show();
  };
  /**
   * A form's reset writes the values after its `reset` event, so the read waits a task. The form is matched AT THE
   * EVENT, on the root, never taken once: core treats a connected element's in-document append as a move and runs no
   * setup again, so a form read here would stay the one the input had first (none, for an input built outside a form
   * and then placed in one). `reset` bubbles, so the root hears every form's.
   */
  const onReset = (event: Event): void => {
    if (event.target === input.form) win?.setTimeout(show, 0);
  };
  const onPageshow = (event: PageTransitionEvent): void => {
    if (event.persisted) show();
  };
  const root = input.getRootNode();
  place(input, button);
  show();
  host._$inputShow$ = show;
  button.addEventListener('click', onClick);
  button.addEventListener('mousedown', keepFocus);
  input.addEventListener('input', show);
  input.addEventListener('keydown', onKeydown);
  root.addEventListener('reset', onReset);
  win?.addEventListener('pageshow', onPageshow);
  return () => {
    host._$inputShow$ = undefined;
    button.removeEventListener('click', onClick);
    button.removeEventListener('mousedown', keepFocus);
    input.removeEventListener('input', show);
    input.removeEventListener('keydown', onKeydown);
    root.removeEventListener('reset', onReset);
    win?.removeEventListener('pageshow', onPageshow);
    lent.giveBack();
    button.remove();
  };
};

/** What `@vera-components/input/stepper` hands a number input: it sets the stepper up and returns the release. */
type Stepping = (input: HTMLInputElement, host: HTMLElement) => () => void;

/**
 * The stepper, when it is wired: the module is an `init` insert whose function does nothing and carries the stepper as
 * `$inputStepper` (a `$` name, so the two bundles' manglers both leave it), found in core's registry, the page's one.
 * Asked by a number input only, as it is served: an input served before `wire([stepper])` keeps the native spinner.
 */
const steppers = (): Stepping | undefined =>
  (inserts.get('init') as { $inputStepper?: Stepping }[] | undefined)?.find((fn) => fn.$inputStepper !== undefined)?.$inputStepper;

/**
 * **Loading**: `aria-busy="true"` on the input (never on the host: a busy ancestor of the focused field lets a reader
 * hold back the field's own content) and an `aria-hidden` mark after it. Nothing is announced: the busy state is the
 * signal, and a spinner the user puts inside speaks for itself. An `aria-busy` the user set is left as theirs.
 */
const busy = (input: HTMLInputElement): (() => void) => {
  const mark = input.ownerDocument.createElement('span');
  mark.setAttribute('data-vera-part', 'loading');
  mark.setAttribute('data-vera-input', '');
  mark.setAttribute('aria-hidden', 'true');
  /** Lent: an `aria-busy` the page writes while loading is the page's when it ends. */
  const lent = borrow();
  if (!input.hasAttribute('aria-busy')) lent.write(input, 'aria-busy', 'true');
  place(input, mark);
  return () => {
    mark.remove();
    lent.giveBack();
  };
};

/**
 * **The current input, kept true while connected.** While the user's input is served: an observer of each ancestor from
 * its parent up to the host, childList only, so typing and the element's own parts beside it never wake it. While no
 * input or only ours is served: the host's whole subtree, since the user's may still arrive anywhere inside (a
 * renderer appends an empty wrapper, then the input into it; the wrapper's arrival alone finds nothing), and the host's
 * `value` attribute, our input's default text. Writes the input into `current` only when it changes. Returns the release.
 */
const tracking = (
  host: InputHost,
  current: { value: HTMLInputElement | null },
  own: { value: boolean },
): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  const observer = new win.MutationObserver((records) => {
    /** The filter reads every element in the host: only its own attribute is the default. */
    if (records.some(({ type, target }) => type === 'attributes' && target === host)) /*@__NOINLINE__*/ followDefault(host);
    track();
  });
  const track = (): void => {
    const input = inputOf(host);
    /** Read untracked: the effect that runs this first call must not subscribe to its own write. */
    if (input !== untrack(() => current.value)) current.value = input;
    /** A user's input arrived after connect: the default input is dropped from the render, and theirs is served. */
    if (input !== null && !isOurs(input) && untrack(() => own.value)) own.value = false;
    if (input !== null && !isOurs(input) && host._$inputKept$) {
      host._$inputKept$.remove();
      host._$inputKept$ = null;
    }
    observer.disconnect();
    if (input === null || isOurs(input)) observer.observe(host, { childList: true, subtree: true, attributeFilter: ['value'] });
    else
      /** The chain ends at the host: the input was found inside it. */
      for (let at = input.parentNode; at !== null; at = at.parentNode) {
        observer.observe(at, { childList: true });
        if (at === host) break;
      }
    /** Last: the write may throw, as the platform's does. */
    if (input !== null) giveWaiting(host, input);
  };
  track();
  return () => observer.disconnect();
};

/**
 * The setup: with the user's own input, no render (their children are theirs); with none, one default input, whose render
 * reads the host's name, type, placeholder and autocomplete, so it follows them. A server-rendered default input carries
 * `data-vera-part="input"`, so the client renders the same template over it and hydrates rather than reading it as the
 * user's. A host that connects before its children exist (a renderer appending top-down, the parser after an early definition) renders
 * the default input first; when the user's input then arrives, the render drops ours and every part moves to theirs.
 *
 * Each option is its own effect reading its own prop and the CURRENT input, so turning one on or off adds or removes
 * only its part, and an input the page swaps (a framework re-render, of the input or of a wrapper around it) moves every
 * part beside the new one: each effect's release takes its part and listeners off the old input first.
 */
export const setup = (host: InputHost) => {
  if (Object.hasOwn(host, 'value')) /*@__NOINLINE__*/ handOver(host);
  const supplied = inputOf(host);
  const ours = supplied === null || isOurs(supplied);
  /**
   * Where the author's nodes are there and hydration is wired, a first render would clear them (`beginsAlone`): a server's input beside
   * them is served as it is, with what was typed in it, and with none the default input comes in the layout effect.
   */
  let alone = !ours || isServer() || beginsAlone(host, 'input', true);
  /** The page took the kept one out while the host was away: nothing was ever rendered here, so this is the first time again. */
  if (host._$inputKept$ && !host.contains(host._$inputKept$)) {
    host._$inputKept$ = null;
    alone = !ours || host.firstChild === null;
  }
  if (!alone) host._$inputKept$ = supplied;
  /** Read once: a host given its own input at connect never renders, so its children are never a render's. */
  const renders = ours && !host._$inputKept$;
  let late = renders && !alone;
  /** Null once a draw was made: what is here then is this element's own, from before it was taken out. */
  if (ours && supplied !== null && host._$inputWaiting$ !== null) /*@__NOINLINE__*/ takeOver(host, supplied);
  const own = signal(ours && !late);
  if (!isServer()) {
    /**
     * The look, adopted into the root the element renders in as a layout effect: a move into another document or a
     * shadow root re-runs it there before the parts paint (kbd's and spinner's rule).
     */
    effect(
      () => {
        adoptOwnSheet(host, SHEET, LOOK);
        if (late && inputOf(host) === null) own.value = true;
        late = false;
      },
      { timing: 'layout' },
    );
    /** The server's input kept beside the author's nodes is in no render of ours: written as a render would. */
    const kept = host._$inputKept$;
    if (kept) {
      put(kept, 'value', firstText(host, kept.getAttribute('value')));
      for (const name of FOLLOWED) effect(() => put(kept, name, host[name]));
    }
    const current = signal<HTMLInputElement | null>(null);
    effect(() => tracking(host, current, own));
    /**
     * The served input carries our mark while it is served, valued with the host's `scale`: the look's scale and search
     * rules key on the mark, never on a bare `[scale]` (another component's, or an ancestor's: the input may sit in a
     * wrapper, so no child combinator can find its host). Released to what it was before, so a mark the user wrote
     * stays theirs.
     */
    effect(() => {
      const input = current.value;
      if (input === null) return undefined;
      const before = input.getAttribute('data-vera-input');
      input.setAttribute('data-vera-input', host.scale ?? '');
      /** The host is the look's box while it serves an input, valued with the scale the box's font follows. */
      host.setAttribute('data-vera-input-host', host.scale ?? '');
      /**
       * A number input gets the stepper when `@vera-components/input/stepper` is wired (its type read as reveal reads it:
       * our input's again when the host's changes), in this effect rather than one of its own: an effect is a cost every
       * input's creation pays, number or not. Not wired, the input keeps the engine's own spinner.
       */
      const unstep = typeOf(host, input) === 'number' ? steppers()?.(input, host) : undefined;
      /** Here for the same reason. */
      const shortcut = host.shortcut ?? null;
      const unhear = shortcut === null ? undefined : /*@__NOINLINE__*/ hearing(host, input, shortcut);
      return () => {
        unstep?.();
        unhear?.();
        host.removeAttribute('data-vera-input-host');
        if (before === null) input.removeAttribute('data-vera-input');
        else input.setAttribute('data-vera-input', before);
      };
    });
    effect(() => {
      const input = current.value;
      /** The type is read here so that this runs again when ours changes: another type may show no placeholder, which the button goes by. */
      return input !== null && host.clearable !== null && typeOf(host, input) !== 'hidden'
        ? clearing(host, input, !isOurs(input) || !host.placeholder)
        : undefined;
    });
    effect(() => {
      const input = current.value;
      return input !== null && host.loading !== null ? busy(input) : undefined;
    });
    /** Reveal only on a password input (read now: reveal itself switches the type); anywhere else development warns. */
    effect(() => {
      const input = current.value;
      if (input === null || host.reveal === null || typeOf(host, input) !== 'password') return undefined;
      const release = revealing(input, host.revealLabel ?? 'Show password');
      return () => {
        /** It leaves a password input behind, also where the host's new type is what ended it. */
        release();
        if (isOurs(input)) put(input, 'type', host.type);
      };
    });
    effect(() => {
      const input = current.value;
      return input !== null && host.capsLockHint !== null ? capsHint(input, host.capsLockMessage ?? 'Caps Lock is on') : undefined;
    });
    if (__DEV__)
      effect(() => {
        const input = current.value;
        const win = host.ownerDocument.defaultView;
        if (input === null || win === null) return undefined;
        const timer = win.setTimeout(() => warn(host, input), 0);
        return () => win.clearTimeout(timer);
      });
  }
  if (!renders) return undefined;
  /** The text, not the input: a render that held it would keep a removed one alive. */
  const before = supplied === null ? null : supplied.getAttribute('value');
  const left = /*@__NOINLINE__*/ textBefore(host, supplied);
  let text: string | null | undefined;
  return () => {
    if (!own.value) return null;
    /** One text for the element's life: a later write is the input's own, and a later `value` attribute goes to it directly. */
    if (text === undefined) {
      text = firstText(host, before);
      /** After it, so the default stays the default. */
      if (left !== undefined) host._$inputWaiting$ = left;
    }
    return html`<input data-vera-part="input" name=${host.name} type=${host.type} value=${text} placeholder=${host.placeholder} autocomplete=${host.autocomplete} />`;
  };
};
