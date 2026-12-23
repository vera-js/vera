/**
 * **<vera-mention-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<textarea>` or text input, and the value is plain text: `@ann`. The form, undo, the spelling check and autofill
 * stay the platform's. Focus never leaves the field. The list is a manual popover at the caret; what it holds is read from the
 * author's `<datalist>`, and nothing is drawn while closed. The field keeps its own role: `combobox` is not for one of many lines.
 * Each mention is marked by a layer over the field that holds its text laid out as the field does, transparent but for the marks.
 */
import { effect, isServer } from '@verajs/core';
import { anchor } from '@verajs/hooks/anchor';
import type { Anchored } from '@verajs/hooks/anchor';
import { announce } from '@verajs/hooks/announce';
import { lightDismiss } from '@verajs/hooks/light-dismiss';
import { adoptOwnSheet, flatText, fold, giveAttribute, isPopoverOpen, labelName, languageOf, matching, nextId, optionNode, placeAfter, putAttribute, revealIn, words } from '@verajs/components-utils';
import type { Suggestion } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { spotOf } from './mention-input/caret.js';
import type { Spot } from './mention-input/caret.js';
import { createMarks } from './mention-input/marks.js';
import { mentionsIn, queryAt } from './mention-input/query.js';
import type { Query } from './mention-input/query.js';
import { LOOK, MARK, SHEET, WORKS } from './mention-input/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-mention-input', ownsChildren: true } as const;

export type MentionQueryDetail = { trigger: string; query: string };
/** `option` is the author's own. A listener of `beforementionselect` may put another `value` in. */
export type MentionSelectDetail = { trigger: string; value: string; label: string; option: HTMLOptionElement };

type Field = HTMLTextAreaElement | HTMLInputElement;

/** The most rows drawn at once. */
const LIMIT = 100;
/** How long typing rests before the count is said: a message in the middle of it talks over the typed letters. */
const SAY_MS = 1000;
/** The inputs with a selection to read. */
const TYPES = ['text', 'search', 'url', 'tel'];

/** What the element says, by attribute: `{shown}` and `{total}` in the page's numerals, and `count-label-one` and the rest where a language counts in forms. */
const WORDS = {
  'count-label': 'Suggestions: {total}',
  'more-label': '{shown} of {total}',
  'empty-label': 'No suggestions',
  'loading-label': 'Loading',
} as const;

type Served = { field: Field; list: HTMLElement; mine: (node: Node) => boolean; refresh: () => void; release: () => void };

const serve = (host: HTMLElement, field: Field): Served => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = field.getRootNode() as Document | ShadowRoot;
  const id = nextId('vmi');
  const list = doc.createElement('div');
  for (const [name, value] of [['id', `${id}-list`], ['role', 'listbox'], ['data-vera-part', 'list'], [MARK, 'list'], ['popover', 'manual']]) list.setAttribute(name, value);
  /** Seen only: what it says is announced, and a listbox holds options alone. */
  const more = list.appendChild(doc.createElement('div'));
  for (const [name, value] of [['data-vera-part', 'more'], [MARK, 'more'], ['aria-hidden', 'true'], ['hidden', '']]) more.setAttribute(name, value);
  /** What the list is anchored to: a box over the trigger's letter, which moves with the page as the field does. */
  const spot = doc.createElement('span');
  spot.setAttribute('aria-hidden', 'true');
  spot.style.cssText = 'position:absolute;top:0;left:0;visibility:hidden;pointer-events:none';
  host.append(list, spot);
  const marks = createMarks(host, field, MARK);
  const undo = [putAttribute(field, 'aria-controls', list.id), giveAttribute(field, 'aria-autocomplete', 'list'), giveAttribute(field, 'autocomplete', 'off')];

  let query: Query | null = null;
  /** Escape closed the list of the trigger that begins here: it stays closed until the caret leaves that word. */
  let refused = -1;
  let source: HTMLDataListElement | null = null;
  let rows: Suggestion[] = [];
  let matched: Suggestion[] = [];
  let shown: Suggestion[] = [];
  let active: Suggestion | null = null;
  let language: string | undefined;
  let stale = true;
  /** Our own write is under way. */
  let writing = false;
  let beforeInput: Event | null = null;
  let said = '';
  let saying = 0;
  let count = 0;
  /** The user went to a row by a key, since the text last changed. */
  let moved = false;
  let placed: Anchored | null = null;
  /** Where the box at the caret was last put. */
  let stood = '';
  /** The last reading of the mirror, and the field's width then: a scroll changes none of it, another width wraps the text anew. */
  let wide = 0;
  let spotted: Spot = { x: 0, y: 0, width: 0, height: 0 };
  /** Names chosen here, by trigger, and those each datalist has, read again when it changes: a mention is one of them. */
  const chosen = new Set<string>();
  const names = new Map<string, Set<string>>();
  /** The row that was active when an edit was announced, for one that then does not come. */
  let parked: Suggestion | null = null;
  let parking = 0;

  const off = (): boolean => field.matches(':disabled') || field.readOnly;
  const isOpen = (): boolean => isPopoverOpen(list);
  const isBusy = (): boolean => source?.getAttribute('aria-busy') === 'true';
  const triggers = (): string[] => (host.getAttribute('trigger') ?? '@').split(/\s+/).filter((each) => each !== '');
  const word = (name: keyof typeof WORDS): string => words(host, name, WORDS[name], { count: matched.length, shown: shown.length, total: matched.length });

  /** The `<datalist>` for a trigger: its own, else one for all. */
  const sourceOf = (trigger: string): HTMLDataListElement | null => {
    const all = [...host.querySelectorAll('datalist')];
    return all.find((each) => each.getAttribute('data-trigger') === trigger) ?? all.find((each) => !each.hasAttribute('data-trigger')) ?? null;
  };
  /** An unchanged suggestion keeps its row, and so its node, its id and its folded text. */
  const read = (trigger: string): void => {
    const found = sourceOf(trigger);
    const now = languageOf(field);
    if (!stale && found === source && now === language) return;
    const keyOf = (value: string, label: string, disabled: boolean): string => `${value}\n${label}\n${disabled}`;
    const old = new Map(now === language ? rows.map((row) => [keyOf(row.value, row.label, row.disabled), row]) : []);
    if (found !== source) {
      watch.disconnect();
      if (found !== null) watch.observe(found, { childList: true, subtree: true, characterData: true, attributes: true });
    }
    source = found;
    language = now;
    stale = false;
    rows = [];
    for (const option of found?.querySelectorAll('option') ?? []) {
      const { value } = option;
      const label = flatText(option.label);
      const disabled = option.disabled || option.closest('optgroup')?.disabled === true;
      if (value === '') continue;
      const key = keyOf(value, label, disabled);
      const known = old.get(key);
      old.delete(key);
      if (known !== undefined) known.source = option;
      rows.push(known ?? { value, label, disabled, text: `${fold(value, now)}\n${fold(label, now)}`, source: option, node: null });
    }
  };
  const watch = new win.MutationObserver(() => {
    stale = true;
    if (query !== null) update(query);
    names.clear();
    mark();
  });
  const isName = (trigger: string, name: string): boolean => {
    let all = names.get(trigger);
    if (all === undefined) names.set(trigger, (all = new Set([...(sourceOf(trigger)?.querySelectorAll('option') ?? [])].map(({ value }) => value))));
    return all.has(name) || chosen.has(`${trigger}\n${name}`);
  };
  const mark = (): void => marks.draw(mentionsIn(field.value, triggers(), isName));

  const setActive = (row: Suggestion | null): void => {
    if (row === active) return;
    active?.node?.removeAttribute('aria-selected');
    active = row;
    const node = row?.node ?? null;
    if (node === null) return field.removeAttribute('aria-activedescendant');
    node.setAttribute('aria-selected', 'true');
    field.setAttribute('aria-activedescendant', node.id);
    revealIn(list, node);
  };

  /** The box over the trigger's letter. Against where the box itself lands, so a border or a page's own place for the host is no matter. */
  const place = (at: Query, again = true): void => {
    if (again || field.offsetWidth !== wide) {
      wide = field.offsetWidth;
      spotted = spotOf(field, at.start, host);
    }
    const { width, height } = spotted;
    const x = spotted.x - field.scrollLeft;
    const y = spotted.y - (field.localName === 'textarea' ? field.scrollTop : 0);
    spot.style.translate = 'none';
    spot.style.width = `${width}px`;
    spot.style.height = `${height}px`;
    const box = field.getBoundingClientRect();
    const from = spot.getBoundingClientRect();
    const scale = Math.abs(box.width - field.offsetWidth) < 1 || field.offsetWidth === 0 ? 1 : box.width / field.offsetWidth;
    const next = `${(box.left - from.left) / scale + x}px ${(box.top - from.top) / scale + y}px`;
    spot.style.translate = next;
    const same = stood === next;
    stood = next;
    if (same || placed === null) return;
    /** The hook follows scrolls and sizes: a box that moved alone it is told of. */
    placed.close();
    placed.open();
  };

  const hide = (): void => {
    dismiss.deactivate();
    placed?.release();
    placed = null;
    setActive(null);
    if (isOpen()) list.hidePopover();
  };
  const show = (at: Query): void => {
    if (isOpen()) return place(at);
    if (off() || !list.isConnected) return;
    const name = labelName(field);
    if (name !== '') list.setAttribute('aria-label', name);
    place(at);
    list.showPopover();
    /** The page may refuse it, in `beforetoggle`. */
    if (!isOpen()) return;
    list.scrollTop = 0;
    placed = anchor(list, spot, { placement: 'bottom-start', squeeze: true });
    placed.open();
    dismiss.activate();
  };
  /** Heard only while a query is open: a page of fifty comment boxes would run fifty at every selection change. */
  const hearSelection = (on: boolean): void => {
    /** An engine says it at the field, or at the document alone. */
    for (const target of [field, doc] as EventTarget[]) {
      if (on) target.addEventListener('selectionchange', onSelection);
      else target.removeEventListener('selectionchange', onSelection);
    }
  };
  /** The box is placed again once a frame while the field scrolls, not at each scroll event, each a layout read. */
  let framed = 0;
  /** The user is done with the list. */
  const stop = (): void => {
    win.clearTimeout(saying);
    win.cancelAnimationFrame(framed);
    framed = 0;
    if (query !== null) hearSelection(false);
    query = null;
    said = '';
    hide();
  };
  const dismiss = lightDismiss(host, () => {
    refused = query?.start ?? -1;
    stop();
  });

  /** Said when it changes, once typing rests: the count, or that there is none, or that more is coming. */
  const say = (): void => {
    win.clearTimeout(saying);
    saying = win.setTimeout(() => {
      if (source === null) return;
      const text = word(isBusy() ? 'loading-label' : matched.length === 0 ? 'empty-label' : matched.length > shown.length ? 'more-label' : 'count-label');
      if (text === said) return;
      said = text;
      announce(host, text, { key: id });
    }, SAY_MS);
  };

  /** What the query finds, drawn. From its first letter the first row is active, unless the user is on another; after the bare trigger none is, so Enter is a new line. */
  const update = (at: Query): void => {
    const held = active?.value;
    read(at.trigger);
    matched = host.getAttribute('filter') === 'none' ? rows : matching(rows, at.text, language);
    shown = matched.slice(0, LIMIT);
    const nodes = shown.map((row) => (row.node ??= optionNode(doc, MARK, `${id}-${++count}`, row)));
    /** Only when they differ: a row put back where it was would lose the press that is on it. */
    if (list.children.length !== nodes.length + 1 || nodes.some((node, i) => list.children[i] !== node)) list.replaceChildren(...nodes, more);
    if (isBusy()) list.setAttribute('aria-busy', 'true');
    else list.removeAttribute('aria-busy');
    const text = isBusy() ? word('loading-label') : matched.length > shown.length ? word('more-label') : '';
    if (more.textContent !== text) more.textContent = text;
    more.hidden = text === '';
    if (shown.length > 0 || isBusy()) show(at);
    else hide();
    say();
    if (!isOpen()) return;
    /** The rows of the query before this one may still stand: none is taken until the answer is here. */
    if (isBusy()) return setActive(null);
    const kept = moved ? shown.find((row) => row.value === held && !row.disabled) : undefined;
    setActive(kept ?? (at.text === '' ? null : (shown.find((row) => !row.disabled) ?? null)));
  };

  /** Reads the text at the caret. Only typing opens the list: a press or an arrow into an old mention does not. */
  const look = (typed: boolean): void => {
    const caret = field.selectionStart;
    const at = caret !== null && caret === field.selectionEnd && !off() && root.activeElement === field ? queryAt(field.value, caret, triggers()) : null;
    if (at === null || at.start !== refused) refused = -1;
    if (at === null || refused === at.start || (!typed && query === null)) {
      if (query !== null) stop();
      return;
    }
    const before = query;
    if (before !== null && before.trigger === at.trigger && before.text === at.text && before.start === at.start) return;
    if (before === null) hearSelection(true);
    query = at;
    moved = false;
    list.scrollTop = 0;
    host.dispatchEvent(new win.CustomEvent<MentionQueryDetail>('mentionquery', { detail: { trigger: at.trigger, query: at.text }, bubbles: true }));
    /** A listener may have written the options, or left the field. */
    if (query === at) update(at);
  };

  /**
   * Writes over the trigger and the query as the user's own edit, so one undo brings them back. The setter serves where the engine refuses
   * the command. False when the page refused the edit, or when the field's `maxlength` has no room for it: nothing is cut, and nothing is over it.
   */
  const write = ({ start, end }: Query, text: string): boolean => {
    const { value, maxLength } = field;
    if (maxLength >= 0 && value.length - (end - start) + text.length > maxLength) return false;
    writing = true;
    beforeInput = null;
    try {
      field.focus();
      field.setSelectionRange(start, end);
      const done = typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, text);
      if ((beforeInput as Event | null)?.defaultPrevented) {
        field.setSelectionRange(end, end);
        return false;
      }
      if (done) return true;
      const { prototype } = field.localName === 'textarea' ? win.HTMLTextAreaElement : win.HTMLInputElement;
      /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
      Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, value.slice(0, start) + text + value.slice(end));
      field.setSelectionRange(start + text.length, start + text.length);
      field.dispatchEvent(new win.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertReplacementText', data: text }));
      return true;
    } finally {
      writing = false;
    }
  };
  const choose = (row: Suggestion): void => {
    const at = query;
    if (at === null || row.disabled || off()) return;
    const detail: MentionSelectDetail = { trigger: at.trigger, value: row.value, label: row.label, option: row.source as HTMLOptionElement };
    if (!host.dispatchEvent(new win.CustomEvent('beforementionselect', { detail, bubbles: true, cancelable: true }))) return;
    chosen.add(`${at.trigger}\n${detail.value}`);
    /** Closed first, so nothing is active while the text changes. */
    stop();
    /** In the middle of the same name, its end goes too: "@an|n" is "@ann", and not "@annn". */
    const rest = /^\S*/.exec(field.value.slice(at.end))![0];
    const end = fold(detail.value, language).startsWith(fold(at.text + rest, language)) ? at.end + rest.length : at.end;
    /** A space after it, where the text goes on with none. */
    if (!write({ ...at, end }, `${at.trigger}${detail.value}${/^\s/.test(field.value.slice(end)) ? '' : ' '}`)) return;
    host.dispatchEvent(new win.CustomEvent('mentionselect', { detail, bubbles: true }));
  };

  const onKeyDown = (event: Event): void => {
    const { key, isComposing, keyCode, ctrlKey, metaKey, altKey, shiftKey } = event as KeyboardEvent;
    if (event.target !== field) return;
    /** 229: Safari's key that ends a composition says nothing else of it. */
    if (event.defaultPrevented || isComposing || keyCode === 229 || !isOpen() || query === null) return;
    if (ctrlKey || metaKey || altKey || shiftKey) return;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (isBusy()) return event.preventDefault();
      moved = true;
      setActive(shown[placeAfter(active === null ? -1 : shown.indexOf(active), key === 'ArrowDown' ? 1 : -1, shown.length)] ?? null);
    } else if (active !== null && (key === 'Enter' || (key === 'Tab' && query.text !== ''))) choose(active);
    else if (key === 'Escape') {
      refused = query.start;
      stop();
      /** It was the list's, and nothing else hears it. */
      event.stopImmediatePropagation();
    } else return;
    event.preventDefault();
  };
  const onBeforeInput = (event: Event): void => {
    beforeInput = event;
    if (writing || active === null) return;
    /** Before the text changes: NVDA says no deletion while a row is active. */
    parked = active;
    setActive(null);
    win.clearTimeout(parking);
    /** A page that refused the edit, or a full `maxlength`, leaves the text as it was: the row is active again. */
    parking = win.setTimeout(() => {
      if (parked !== null && query !== null && isOpen() && shown.includes(parked)) setActive(parked);
      parked = null;
    }, 0);
  };
  const onInput = (event: Event): void => {
    parked = null;
    mark();
    if (writing) return;
    /** Autofill, a spelling correction, undo and a script's event are no request for suggestions. */
    const how = (event as InputEvent).inputType ?? '';
    look(how !== '' && how !== 'insertReplacementText' && !how.startsWith('history'));
  };
  const onSelection = (): void => {
    if (!writing && query !== null) look(false);
  };
  const onFocusOut = (event: FocusEvent): void => {
    const to = event.relatedTarget as Node | null;
    /** The whole window lost focus: the field has it still. */
    if (to === null ? root.activeElement === field : to === field || list.contains(to)) return;
    stop();
  };
  /** Focus and the caret stay in the field. */
  const keepFocus = (event: Event): void => event.preventDefault();
  const onListClick = (event: Event): void => {
    /** In a `<label>` around the element, a press here would press the field too. */
    event.preventDefault();
    const path = event.composedPath();
    const row = shown.find(({ node }) => node !== null && path.includes(node));
    if (row !== undefined) choose(row);
  };
  /** Closed by the page, or by the platform. The event comes a task later, so the popover itself is asked. */
  const onToggle = (): void => {
    if (!isOpen() && placed !== null) stop();
  };
  const onScroll = (): void => {
    marks.scroll();
    if (framed !== 0 || query === null || !isOpen()) return;
    framed = win.requestAnimationFrame(() => {
      framed = 0;
      if (query !== null && isOpen()) place(query, false);
    });
  };

  const heard: [EventTarget, string, (event: never) => void][] = [
    [field, 'beforeinput', onBeforeInput],
    [field, 'input', onInput],
    [field, 'scroll', onScroll],
    /** A value a script wrote fires nothing: it is marked when the field is next in use. */
    [field, 'focus', mark],
    [host, 'focusout', onFocusOut],
    [list, 'pointerdown', keepFocus],
    [list, 'click', onListClick],
    [list, 'toggle', onToggle],
  ];
  for (const [target, type, listener] of heard) target.addEventListener(type, listener as EventListener);
  /** On the way down: a page's own listener on the field, where Enter sends, comes after it and can see that the key was the list's. */
  host.addEventListener('keydown', onKeyDown, true);
  mark();

  return {
    field,
    list,
    mine: (node) => list.contains(node) || node === spot || marks.layer.contains(node),
    refresh: () => {
      if (!list.isConnected) host.append(list, spot);
      stale = true;
      names.clear();
      mark();
      if (off()) stop();
      else if (query !== null) update(query);
    },
    release: () => {
      stop();
      win.clearTimeout(parking);
      watch.disconnect();
      host.removeEventListener('keydown', onKeyDown, true);
      for (const [target, type, listener] of heard) target.removeEventListener(type, listener as EventListener);
      for (const each of undo) each();
      list.remove();
      spot.remove();
      marks.release();
    },
  };
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement, field: Field | null): void => {
  const subject = `<${host.localName}>`;
  if (field === null) return console.warn(diagnostic('mention-input', subject, 'mention-input-no-field', __DEV__ && PROSE['mention-input-no-field']()));
  if (labelName(field) === '') console.warn(diagnostic('mention-input', subject, 'mention-input-no-name', __DEV__ && PROSE['mention-input-no-name']()));
  const language = languageOf(field);
  const missing = Object.keys(WORDS).filter((name) => !host.hasAttribute(name));
  if (language !== undefined && !/^en\b/.test(language) && missing.length > 0)
    console.warn(diagnostic('mention-input', subject, 'mention-input-english-words', __DEV__ && PROSE['mention-input-english-words'](language, missing.join(', '))));
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the field. */
export const setup = (host: HTMLElement) => {
  /** No popovers, a server among them: the field is left as it is. */
  if (isServer() || typeof host.showPopover !== 'function') return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
      const win = host.ownerDocument.defaultView as Window & typeof globalThis;
      host.setAttribute(`${MARK}-host`, '');
      let served: Served | null = null;
      /** A renderer may append the field after the host, or swap it: what is served is found again. */
      const track = (): void => {
        const field = [...host.querySelectorAll<Field>('textarea,input')].find((each) => each.localName === 'textarea' || TYPES.includes(each.type)) ?? null;
        if (served !== null && served.field === field) return served.refresh();
        served?.release();
        served = field === null ? null : serve(host, field);
      };
      track();
      const observer = new win.MutationObserver((records) => {
        /** Our own list, our box at the caret, and the mirror that was there for one reading are no change of the page's. */
        const ours = (node: Node): boolean => served?.mine(node) === true || (node as Element).getAttribute?.('aria-hidden') === 'true';
        if (records.some(({ target, type, addedNodes, removedNodes }) => !ours(target) && (type !== 'childList' || [...addedNodes, ...removedNodes].some((node) => !ours(node))))) track();
      });
      observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['type', 'disabled', 'readonly', 'filter', 'trigger', 'data-trigger'] });
      let timer = 0;
      /** A task later, so a framework that appends the field after the host, and a `<vera-field>` that labels it, have run. */
      if (__DEV__) timer = win.setTimeout(() => warn(host, served?.field ?? null), 0);
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        observer.disconnect();
        served?.release();
        host.removeAttribute(`${MARK}-host`);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
