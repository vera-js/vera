/**
 * **<vera-tag-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * **Every tag is a checkbox of the form**, the author's own where one was served: `<li><label><input type="checkbox"
 * name="topic" value="css" checked> css</label></li>`, beside a text input of the same name. With no script that is a list to
 * uncheck and a field for one more. The script hides the checkboxes and gives each checked one a remove button; a new tag is
 * a new checkbox. Their checkedness is the one truth, so submit, `FormData` and reset are the platform's: a removed served
 * tag is unchecked and a reset checks it again, and an added one has no default, so a reset unchecks it.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, labelName, ownNodes, ownValidity, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { announce } from '@verajs/hooks/announce';
import { rovingFocus } from '@verajs/hooks/roving-focus';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET, WORKS } from './tag-input/sheet.js';
import { pieces, sameAs, separates, tidy } from './tag-input/split.js';
import type { TagInputAddDetail, TagInputChangeDetail, TagInputReason, TagInputRemoveDetail } from './types.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-tag-input', ownsChildren: true } as const;

const MARK = 'data-vera-tag-input';
/** The types a tag can be typed in: those with a caret to read. `email` has none, and Backspace then asks only for an empty field. */
const TYPED = /^(?:text|search|url|tel|email)$/;

/** A tag's checkbox, the row it is in (its `<li>`, else its label) and the button beside it. */
type Tag = { box: HTMLInputElement; row: HTMLElement; button: HTMLButtonElement };

/** A row's words, without those of what the element or the page put beside the label. */
const textOf = (box: HTMLInputElement): string => tidy(box.closest('label')?.textContent ?? '') || box.value;

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement, entry: HTMLInputElement | null, name: string) => {
  const subject = `<${host.localName}>`;
  if (entry === null) return console.warn(diagnostic('tag-input', subject, 'tag-input-no-input', __DEV__ && PROSE['tag-input-no-input']()));
  if (labelName(entry) === '') console.warn(diagnostic('tag-input', subject, 'tag-input-unnamed', __DEV__ && PROSE['tag-input-unnamed']()));
  if (name === '') console.warn(diagnostic('tag-input', subject, 'tag-input-no-name', __DEV__ && PROSE['tag-input-no-name']()));
};

const serve = (host: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  let entry: HTMLInputElement | null = null;
  let setValidity: (message: string) => void = () => {};
  /** The rows served, and which of them were tags when last read. */
  const served = new Map<HTMLInputElement, Tag>();
  let checked: HTMLInputElement[] = [];
  /** The checkboxes made here: one unchecked is taken out, where the author's is only hidden. */
  const made = new Set<HTMLInputElement>();
  let madeList: HTMLElement | null = null;
  /** The author's list we gave a role: the look takes its bullets, and Safari's accessibility tree its role with them. */
  let roled: Element | null = null;
  let refusal: HTMLElement | null = null;
  /** Why the text in the field was not taken, until it is edited. */
  let refused = '';
  /** False once released: the page can take the element out inside any event it is told. */
  let live = true;
  /** True while our own writes and events are under way. */
  let writing = false;

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, part: string): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.setAttribute('data-vera-part', part);
    node.setAttribute(MARK, '');
    return node;
  };

  /** Those in the list only: another checkbox in the host is the page's. */
  const boxes = (): HTMLInputElement[] => ownNodes<HTMLInputElement>(host, ':scope [data-vera-part="list"] input').filter((node) => node.type === 'checkbox');
  const tags = (): string[] => checked.map((box) => box.value);
  const listOf = (): HTMLElement => {
    const list = ownNodes<HTMLElement>(host, '[data-vera-part="list"]')[0];
    if (list !== undefined) return list;
    madeList = make('ul', 'list');
    /** A list with no bullets is no list to Safari's accessibility tree unless it says so. */
    madeList.setAttribute('role', 'list');
    const before = entry!.closest('label');
    (before !== null && host.contains(before) ? before : entry!).before(madeList);
    return madeList;
  };
  const nameOf = (): string => boxes().find((box) => box.name !== '')?.name ?? entry?.name ?? '';

  /** What can be pressed: the buttons of the tags shown, in order. Disabled ones are left out, so a disabled field is no empty group. */
  const pressable = (): HTMLButtonElement[] =>
    checked.flatMap((box) => {
      const button = served.get(box)?.button;
      return button === undefined || button.hidden || button.matches(':disabled') ? [] : [button];
    });

  /** The field's custom validity: the refusal, else `required` with nothing added or typed. */
  const hold = () => {
    const missing = host.hasAttribute('required') && checked.length === 0 && entry?.value.trim() === '';
    setValidity(refused !== '' ? refused : missing ? words(host, 'required-message', 'Add at least one') : '');
  };

  /** Says why the text was not taken: in sight, and through the field's validity, so the form does not submit it as a tag. */
  const refuse = (text: string) => {
    refused = text;
    if (text !== '' && refusal === null) {
      refusal = make('p', 'refusal');
      host.append(refusal);
    }
    if (refusal !== null) {
      refusal.textContent = text;
      refusal.hidden = text === '';
    }
    hold();
  };

  /** The task that reads the last reset, while it waits. */
  let resetting = 0;
  /** Rows for the checkboxes there are now, hidden where unchecked, and the event when a tag came or went. */
  const refresh = (reason: TagInputReason) => {
    const before = checked;
    const all = boxes();
    const here = new Set(all);
    for (const [box, tag] of served)
      if (!here.has(box) || (made.has(box) && !box.checked)) {
        tag.button.remove();
        box.hidden = false;
        tag.row.removeAttribute(MARK);
        if (made.delete(box)) tag.row.remove();
        served.delete(box);
      }
    for (const box of all) {
      if (!box.isConnected) continue;
      let tag = served.get(box);
      if (tag === undefined) {
        const row = box.closest('li') ?? box.closest('label') ?? box;
        const button = make('button', 'remove');
        button.type = 'button';
        button.setAttribute('aria-label', words(host, 'remove-label', 'Remove {tag}', { tag: textOf(box) }));
        /** Never in the label, whose text is the tag's and whose press is the checkbox's. */
        if (row.localName === 'li') row.append(button);
        else row.after(button);
        tag = { box, row: row as HTMLElement, button };
        served.set(box, tag);
        tag.row.setAttribute(MARK, 'tag');
        box.hidden = true;
      }
      const locked = entry !== null && entry.readOnly;
      const gone = !box.checked;
      if (tag.row !== box && tag.row.hidden !== gone) tag.row.hidden = gone;
      if (tag.button.hidden !== (gone || locked)) tag.button.hidden = gone || locked;
      /** The controls' own attributes only: a disabled fieldset disables the button itself, and tells nobody when it ends. */
      const off = box.disabled || entry === null || entry.disabled;
      if (tag.button.disabled !== off) tag.button.disabled = off;
    }
    checked = all.filter((box) => box.isConnected && box.checked);
    roving.refresh();
    hold();
    const [was, now] = [new Set(before), new Set(checked)];
    const added = checked.filter((box) => !was.has(box)).map((box) => box.value);
    const removed = before.filter((box) => !now.has(box)).map((box) => box.value);
    if (added.length === 0 && removed.length === 0) return;
    /** The observer may be told of a reset's values before the task that reads them. */
    const detail: TagInputChangeDetail = { added, removed, tags: tags(), reason: resetting === 0 ? reason : 'reset' };
    host.dispatchEvent(new win.CustomEvent('taginputchange', { detail, bubbles: true }));
  };

  /** A press on the checkbox, which ends as `on`: the platform's own `input` and `change`, and the click React listens for. A page may prevent it. */
  const press = (box: HTMLInputElement, on: boolean) => {
    if (box.checked === on) box.checked = !on;
    box.click();
  };
  /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
  const write = (text: string) => Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(entry, text);

  /** Why `tag` cannot be added; '' when it can. The field's own `type`, `pattern`, `minlength` and `maxlength` judge each tag; the lengths are ours to ask, since no written value is too long or short to the platform. */
  const faultOf = (tag: string, reason: TagInputReason): string => {
    const most = Number(host.getAttribute('max') ?? '');
    if (!host.hasAttribute('duplicates') && checked.some((box) => sameAs(box.value) === sameAs(tag))) return words(host, 'duplicate-message', '{tag} is already there', { tag });
    if (most > 0 && checked.length >= most) return words(host, 'max-message', 'No more can be added: the most is {max}', { max: most });
    write(tag);
    entry!.setCustomValidity('');
    if (!entry!.validity.valid) return entry!.validationMessage || words(host, 'invalid-message', '{tag} cannot be added', { tag });
    if (entry!.maxLength >= 0 && tag.length > entry!.maxLength) return words(host, 'long-message', '{tag} is too long', { tag });
    if (tag.length < entry!.minLength) return words(host, 'short-message', '{tag} is too short', { tag });
    const detail: TagInputAddDetail = { tag, reason, message: '' };
    if (host.dispatchEvent(new win.CustomEvent('beforetaginputadd', { detail, bubbles: true, cancelable: true }))) return '';
    return detail.message || words(host, 'invalid-message', '{tag} cannot be added', { tag });
  };

  const addBox = (tag: string): HTMLInputElement => {
    /** A served tag that was removed is the same control again, so a reset still knows it. */
    const known = boxes().find((box) => !box.checked && box.value === tag && !box.matches(':disabled'));
    if (known !== undefined) {
      known.checked = true;
      return known;
    }
    const row = doc.createElement('li');
    const label = doc.createElement('label');
    const box = doc.createElement('input');
    box.type = 'checkbox';
    box.name = nameOf();
    box.value = tag;
    box.checked = true;
    const form = entry!.getAttribute('form');
    if (form !== null) box.setAttribute('form', form);
    label.append(box, ` ${tag}`);
    row.append(label);
    made.add(box);
    listOf().append(row);
    return box;
  };

  /**
   * Adds each piece; what is refused goes back into the field, with `rest`, where it can be mended. One announcement, one
   * `taginputchange`, and `input` and `change` from each new checkbox.
   */
  const add = (texts: readonly string[], reason: TagInputReason, rest = '') => {
    const left: string[] = [];
    const came: HTMLInputElement[] = [];
    let fault = '';
    const typed = entry!.value;
    /** A custom error of the page's is not about a piece: it stands aside while each is judged. */
    setValidity('');
    const page = entry!.validity.customError ? entry!.validationMessage : '';
    writing = true;
    try {
      for (const tag of texts.map(tidy).filter((text) => text !== '')) {
        const why = faultOf(tag, reason);
        /** What was typed is the user's: a piece of it was written to be judged. */
        if (!live) {
          write(typed);
          return entry!.setCustomValidity(page);
        }
        if (why === '') {
          const box = addBox(tag);
          came.push(box);
          checked.push(box);
        } else {
          left.push(tag);
          fault ||= why;
        }
      }
      /** Read again as a change, below. */
      checked = checked.filter((box) => !came.includes(box));
      if (page !== '') entry!.setCustomValidity(page);
      write([...left, ...(rest === '' ? [] : [rest])].join(`${[...separators()][0] ?? ','} `));
      refuse(fault);
      refresh(reason);
      for (const box of came) if (live) press(box, true);
      if (!live) return;
      /** Last, so a framework holding the text, and a field reading the validity, find all of it in step. */
      entry!.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
    } finally {
      writing = false;
    }
    if (!live) return;
    refresh('page');
    /** Without one whose click the page prevented: it is no tag. */
    const stayed = came.filter((box) => box.checked);
    const said = stayed.length === 0 ? '' : stayed.length === 1 ? words(host, 'added-message', '{tag} added', { tag: stayed[0].value }) : words(host, 'added-count-message', ['{count} added', '{count} added'], { count: stayed.length });
    if (said !== '' || fault !== '') announce(host, [said, fault].filter((text) => text !== '').join('. '));
  };

  /** Takes a tag out, and puts focus on its neighbor before its button goes. `back`: the one before it first. */
  const remove = (box: HTMLInputElement, reason: TagInputReason, back: boolean) => {
    if (entry === null || entry.readOnly || entry.matches(':disabled') || box.matches(':disabled')) return;
    const detail: TagInputRemoveDetail = { tag: box.value, reason };
    if (!host.dispatchEvent(new win.CustomEvent('beforetaginputremove', { detail, bubbles: true, cancelable: true })) || !live || !served.has(box)) return;
    const buttons = pressable();
    const at = buttons.indexOf(served.get(box)!.button);
    const beside = back ? (buttons[at - 1] ?? buttons[at + 1]) : (buttons[at + 1] ?? buttons[at - 1]);
    if (beside === undefined) entry.focus();
    else roving.focus(beside);
    const text = textOf(box);
    writing = true;
    try {
      /** Before its row goes, so the page hears it from the form. */
      press(box, false);
    } finally {
      writing = false;
    }
    if (!live) return;
    refresh(reason);
    if (!box.checked) announce(host, words(host, 'removed-message', '{tag} removed', { tag: text }));
  };

  const separators = (): string => host.getAttribute('separators') ?? ',';
  /** The arrow toward the field, read at the key: the direction can change while the page lives. */
  const forward = (): string => (host.matches(':dir(rtl)') ? 'ArrowLeft' : 'ArrowRight');
  const open = (): boolean => entry !== null && !entry.readOnly && !entry.matches(':disabled');
  /** The caret is before every character with nothing selected; a field with no caret to read (`email`) must be empty. */
  const atStart = (): boolean => entry!.value === '' || (entry!.selectionStart === 0 && entry!.selectionEnd === 0);

  const onKeyDown = (event: KeyboardEvent) => {
    /** 229: WebKit sends the Enter that ends a composition after the composition ended. */
    if (entry === null || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const { key, target } = event;
    /** With text it is a tag, never a submit, whatever is held; with none, Enter submits as the platform's does. */
    if (target === entry && key === 'Enter' && open() && tidy(entry.value) !== '') {
      event.preventDefault();
      return add(pieces(entry.value, separators()), 'enter');
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const back = forward() === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    if (target === entry) {
      if ((key === back || (key === 'Backspace' && entry.value === '')) && atStart() && !event.repeat) {
        const last = pressable().at(-1);
        if (last === undefined) return;
        event.preventDefault();
        /** Backspace's first step: it goes to the last tag. The second, there, removes it. */
        roving.focus(last);
      }
      return;
    }
    const box = checked.find((each) => served.get(each)?.button === target);
    if (box === undefined) return;
    if (key === forward() && pressable().at(-1) === target) {
      event.preventDefault();
      entry.focus();
    } else if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      /** A held key would empty the field. */
      if (!event.repeat) remove(box, 'key', key === 'Backspace');
    }
  };

  /** What was typed ended a tag: the pieces before the last separator are tags, and what follows it stays in the field. */
  const onSeparator = (text: string | null) => {
    if (text === null || !open() || !separates(text, separators())) return;
    const all = pieces(entry!.value, separators());
    add(all.slice(0, -1), 'separator', tidy(all.at(-1)!));
  };
  /** Down the tree, before the input's own listeners: Firefox asks there whether its message may go, and one left up takes the presses under it. */
  const onEdit = (event: Event) => {
    if (writing || event.target !== entry) return;
    if (refused !== '') refuse('');
    else hold();
  };
  const onInput = (event: Event) => {
    if (writing) return;
    if (event.target === entry) {
      if (!(event as InputEvent).isComposing) onSeparator((event as InputEvent).data ?? null);
    } else if (served.has(event.target as HTMLInputElement)) refresh('page');
  };
  const onCompositionEnd = (event: CompositionEvent) => {
    if (event.target === entry) onSeparator(event.data);
  };
  const onPaste = (event: ClipboardEvent) => {
    if (event.target !== entry || event.defaultPrevented || !open()) return;
    const text = event.clipboardData?.getData('text/plain') ?? '';
    /** One tag's text is the platform's own paste, with its undo. */
    if (!separates(text, separators())) return;
    event.preventDefault();
    const { value } = entry!;
    const from = entry!.selectionStart ?? value.length;
    add(pieces(value.slice(0, from) + text + value.slice(entry!.selectionEnd ?? value.length), separators()), 'paste');
  };
  const onClick = (event: MouseEvent) => {
    /** The path, not the target: a press can land on what the page put in the button, in a shadow root too. */
    const path = event.composedPath();
    const box = checked.find((each) => path.includes(served.get(each)?.button as EventTarget));
    if (box !== undefined) {
      if (!event.defaultPrevented) remove(box, 'button', false);
      return;
    }
    /** A press on a tag's words would uncheck its hidden checkbox: only its button removes. A link there is still a link. */
    const at = (selector: string) => path.find((node) => (node as Element).matches?.(selector)) as Element | undefined;
    const label = at('label');
    if (label !== undefined && at('a[href]') === undefined && [...served.keys()].some((each) => each !== path[0] && label.contains(each))) event.preventDefault();
  };

  /**
   * A reset reaches the form before its values are back: read a task later. One the page cancels resets nothing: asked now, and again after the
   * listeners behind this one. Each reset keeps its own task: a canceled one after it does not undo one that went through.
   */
  const onReset = (event: Event) => {
    if (entry === null || event.target !== entry.form || event.defaultPrevented) return;
    resetting = win.setTimeout(() => {
      if (live && !event.defaultPrevented) {
        refuse('');
        refresh('reset');
      }
      resetting = 0;
    }, 0);
  };
  const onPageShow = () => refresh('page');
  /** An empty text input is submitted as '', which would read as one empty tag. */
  const onFormData = (event: Event) => {
    const { formData } = event as FormDataEvent;
    if (entry === null || event.target !== entry.form || entry.name === '' || entry.value.trim() !== '') return;
    /** One entry is the field's own; another control's empty one of that name stays, and everything keeps its place. */
    const all = [...formData] as [string, string][];
    const own = all.map(([name, value]) => name === entry!.name && value === entry!.value).lastIndexOf(true);
    if (own < 0) return;
    for (const [name] of all) formData.delete(name);
    all.forEach(([name, value], i) => i !== own && formData.append(name, value));
  };

  const release = () => {
    setValidity('');
    setValidity = () => {};
    entry?.removeAttribute(MARK);
  };
  const track = () => {
    const list = ownNodes<HTMLElement>(host, '[data-vera-part="list"]')[0];
    if (list !== undefined && !list.hasAttribute('role')) {
      list.setAttribute('role', 'list');
      roled = list;
    }
    const found =
      ownNodes<HTMLInputElement>(host, 'input').find((node) => TYPED.test(node.type)) ??
      /** One an author put in a `<vera-input>` is found by its part. */
      [...host.querySelectorAll<HTMLInputElement>('input[data-vera-part="input"]')].find((node) => node.closest(host.localName) === host) ??
      null;
    if (found !== entry) {
      release();
      entry = found;
      if (found !== null) {
        setValidity = ownValidity(found);
        found.setAttribute(MARK, 'input');
      }
    }
    refresh('page');
  };

  host.setAttribute(`${MARK}-host`, '');
  /** One Tab stop for the tags, moved by the arrows. Past the last one is the field: that key is kept from the hook, for `onKeyDown`. */
  const roving = rovingFocus(host, { items: pressable, orientation: 'both', wrap: false, keeps: (item, event) => event.key === forward() && pressable().at(-1) === item });
  track();
  const observer = new win.MutationObserver(track);
  observer.observe(host, { childList: true, subtree: true, attributeFilter: ['disabled', 'readonly', 'required', 'type'] });
  const root = host.getRootNode();
  let timer = 0;
  /** Development: a task later, so a framework that appends the input after the host, and a field's label, have run. */
  if (__DEV__) timer = win.setTimeout(() => warn(host, entry, nameOf()), 0);
  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('input', onEdit, true);
  host.addEventListener('input', onInput);
  host.addEventListener('compositionend', onCompositionEnd);
  host.addEventListener('paste', onPaste);
  host.addEventListener('click', onClick);
  root.addEventListener('reset', onReset);
  root.addEventListener('formdata', onFormData);
  win.addEventListener('pageshow', onPageShow);
  return () => {
    live = false;
    observer.disconnect();
    if (__DEV__) win.clearTimeout(timer);
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('input', onEdit, true);
    host.removeEventListener('input', onInput);
    host.removeEventListener('compositionend', onCompositionEnd);
    host.removeEventListener('paste', onPaste);
    host.removeEventListener('click', onClick);
    root.removeEventListener('reset', onReset);
    root.removeEventListener('formdata', onFormData);
    win.removeEventListener('pageshow', onPageShow);
    roving.release();
    /** Back to a list of checkboxes, added tags included: they are the user's, and still the form's. */
    for (const { box, row, button } of served.values()) {
      button.remove();
      box.hidden = row.hidden = false;
      row.removeAttribute(MARK);
    }
    served.clear();
    roled?.removeAttribute('role');
    release();
    refusal?.remove();
    host.removeAttribute(`${MARK}-host`);
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the field. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
      return serve(host);
    },
    { timing: 'layout' },
  );
  return undefined;
};
