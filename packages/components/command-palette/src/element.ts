/**
 * **<vera-command-palette>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own links and buttons in a list, a text field that finds them, and what opens around both: a modal `<dialog>`,
 * the element's child or the one it is in, or a `popover` it is in. Focus, the backdrop and giving focus back are the platform's. Focus stays in the
 * input and `aria-activedescendant` points at the active command, which is the first match at once. A command runs by a click
 * on the author's own node. Nothing is read or written before the first opening; from then on what is written stays until
 * the element goes.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, borrowStyle, fold, isPopoverOpen, labelName, languageOf, matching, nextId, ownLabel, platformOf, type Shortcut, words } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { best, nameOf, ranked } from './command-palette/commands.js';
import type { Command } from './command-palette/commands.js';
import { RULES, SHEET } from './command-palette/sheet.js';
import { parseShortcut } from './command-palette/shortcut.js';

/** What `define` hands the setup: the element, with the opening its method calls while it is connected. `_$`, so no build mangles it. */
export interface PaletteHost extends HTMLElement {
  _$paletteShow$?: (() => void) | undefined;
}

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read by an observer or at use. */
export const options = {
  tag: 'vera-command-palette',
  ownsChildren: true,
  methods: {
    /** Opens the dialog as a modal, or the popover, with no text. */
    show(this: PaletteHost) {
      this._$paletteShow$?.();
    },
  },
} as const;

/** `beforecommand`'s detail: the author's own link or button, and its `value`, else its name. */
export type CommandDetail = { value: string; item: HTMLElement };

const MARK = 'data-vera-command-palette';
const COMMAND = 'a[href], button';
/** Where the values of the commands run last are kept, without `recent-key`. */
const RECENT_KEY = 'vera-command-palette';
/** How long typing rests before the count is said: a message in the middle of it talks over the typed letters. */
const SAY_MS = 1000;

/** What the element says, by attribute; `count-label-one`, `-few` and the rest where a language counts in forms. */
const WORDS = { 'count-label': 'Results: {total}', 'empty-label': 'No results', 'loading-label': 'Loading' } as const;

const roleOf = (node: Element): string => node.getAttribute('role') ?? '';
const isNested = (node: Element): boolean => node.localName === 'ul' || node.localName === 'ol';
/** What stands just before a list in its row: the group's name. */
const headingOf = (group: Element): Element | null => {
  const before = group.previousElementSibling;
  return before === null || group.parentElement?.localName !== 'li' || isNested(before) ? null : before;
};

/** What opens around the text field and the list: a dialog, or a popover. */
type Box = HTMLElement;
const isDialog = (box: Element): box is HTMLDialogElement => box.localName === 'dialog';
const isOpen = (box: Box): boolean => (isDialog(box) && box.open) || isPopoverOpen(box);
/** Nothing where it is closed. */
const shut = (box: Box | null): void => (box !== null && isPopoverOpen(box) ? box.hidePopover() : (box as HTMLDialogElement | null)?.close?.());
/** The nearest around it, of either kind. */
const around = (host: Element): Box | null => host.closest<Box>('dialog, [popover]');

type Parts = { box: Box | null; input: HTMLInputElement | null; list: HTMLElement | null; empty: Element | null };
const partsOf = (host: HTMLElement): Parts => ({
  box: ([...host.children].find(isDialog) as Box | undefined) ?? around(host),
  input: [...host.querySelectorAll('input')].find(({ type }) => type === 'search' || type === 'text') ?? null,
  /** The outermost, and one the author gave another role is the author's. */
  list: [...host.querySelectorAll<HTMLElement>('ul, ol')].find((node) => /^(?:listbox)?$/.test(roleOf(node)) && !host.contains(node.parentElement?.closest('ul, ol') ?? null)) ?? null,
  empty: host.querySelector('[data-vera-part="empty"]'),
});

/** The first button in its tree that opens the popover, by either way the platform has. */
const openerOf = (box: Box): HTMLElement | null => {
  const id = CSS.escape(box.id);
  return (box.getRootNode() as Document | ShadowRoot).querySelector(`[popovertarget="${id}"]:not([popovertargetaction="hide"]),[commandfor="${id}"]:is([command="toggle-popover"],[command="show-popover"])`);
};

/** A link that a new page can be opened for: never a script, and no download. `protocol` and `href` are as the engine resolved them. */
const opensApart = (node: HTMLElement): node is HTMLAnchorElement => {
  const { protocol, href } = node as HTMLAnchorElement;
  return (
    node.localName === 'a' &&
    !node.hasAttribute('download') &&
    (protocol === 'http:' || protocol === 'https:' || (href.includes('#') && href.split('#')[0] === node.ownerDocument.URL.split('#')[0]))
  );
};

const serve = (host: PaletteHost) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const apple = platformOf(win.navigator) === 'apple';
  const id = nextId('vcp');
  const lent = borrow();
  /** Writes it where the node has none: the author's own stays. */
  const give = (node: Element, name: string, value: string): void => {
    if (!node.hasAttribute(name)) lent.write(node, name, value);
  };
  let count = 0;
  let parts = partsOf(host);
  let commands: Command[] = [];
  let found: Command[] = [];
  /** The `order` written on each row of ours. */
  const looks = new Map<Element, ReturnType<typeof borrowStyle>>();
  /** The values of the commands run last, the latest first, as read at the opening. */
  let recent: string[] = [];
  let active: Command | null = null;
  let language: string | undefined;
  /** The box is open, and what follows from that is done. */
  let shown = false;
  /** A popover is on its way out: it still counts as open while the page's own `beforetoggle` listeners write the list. */
  let closing = false;
  /** What had focus before `show()` opened a popover; null where the page or the user's press opened it. */
  let from: HTMLElement | null = null;
  /** The user moved to the active command, so it stays while it is found. */
  let moved = false;
  /** An Enter on a busy list: what is there answers the text before. Whether it asked for a page apart; null when there is none. */
  let waiting: boolean | null = null;
  /** The click under way is our own, and `beforecommand` came before it. */
  let clicking = false;
  let said = '';
  let saying = 0;
  let frame = 0;
  let shortcut: Shortcut | null = null;

  const isBusy = (): boolean => parts.list?.getAttribute('aria-busy') === 'true';
  /** What there is to say: nothing where nothing is typed and nothing found, since nobody has asked. */
  const message = (): string => {
    if (!isBusy() && found.length === 0 && !parts.input?.value.trim()) return '';
    const name = isBusy() ? 'loading-label' : found.length === 0 ? 'empty-label' : 'count-label';
    /** `{total}` in the page's numerals, and in the plural form its language asks. */
    return words(host, name, WORDS[name], { count: found.length, total: found.length });
  };
  /** Said when it changes, once typing rests. */
  const say = (): void => {
    win.clearTimeout(saying);
    saying = win.setTimeout(() => {
      const text = message();
      if (text === said) return;
      said = text;
      if (text !== '') announce(host, text, { key: id });
    }, SAY_MS);
  };

  const identify = (node: Element): void => {
    if (node.id === '') lent.write(node, 'id', `${id}-${++count}`);
  };
  /** Our mark, which the look is keyed on, and the part's name for the page's own rules. */
  const mark = (node: Element, name: string): void => {
    lent.write(node, MARK, name);
    give(node, 'data-vera-part', name);
  };
  /** The command at `node`, with the lists around it inside `list` added to `groups`; null where the author's own role or `hidden` is on the way. */
  const commandAt = (node: HTMLElement, list: Element, groups: Set<Element>): Command | null => {
    const boxes: Element[] = [];
    const around: Element[] = [];
    for (let at: Element | null = node; at !== null && at !== list; at = at.parentElement) {
      if (!(at === node ? /^(?:option)?$/ : /^(?:none|presentation|group)?$/).test(roleOf(at))) return null;
      if (at.hasAttribute('hidden') && !lent.isOurs(at, 'hidden')) return null;
      if (at === node || at.localName === 'li') boxes.push(at);
      else if (isNested(at)) around.push(at);
    }
    for (const group of around) groups.add(group);
    const name = /*@__NOINLINE__*/ nameOf(node);
    return { node, boxes, value: node.getAttribute('value') ?? name, text: `${fold(name, language)}\n${fold(node.getAttribute('data-keywords') ?? '', language)}` };
  };

  /** Reads the author's markup and writes what it lacks. Writes only what differs, and drops the observer's records of it. */
  const read = (): void => {
    parts = partsOf(host);
    lent.giveBack((node) => !host.contains(node));
    for (const [node, look] of looks)
      if (!host.contains(node)) {
        look.giveBack();
        looks.delete(node);
      }
    commands = [];
    const { box, input, list, empty } = parts;
    /** One around the element has its own look. */
    if (box !== null && box.parentElement === host) lent.write(box, MARK, 'dialog');
    if (empty !== null) lent.write(empty, MARK, 'empty');
    if (input !== null && list !== null) {
      language = languageOf(input);
      mark(list, 'list');
      identify(list);
      give(list, 'role', 'listbox');
      /** A list that scrolls is a tab stop of its own in some engines. */
      lent.write(list, 'tabindex', '-1');
      const name = labelName(input) || box?.getAttribute('aria-label') || input.placeholder;
      if (name && !list.hasAttribute('aria-labelledby')) give(list, 'aria-label', name);
      lent.write(input, MARK, 'input');
      give(input, 'role', 'combobox');
      give(input, 'aria-autocomplete', 'list');
      give(input, 'autocomplete', 'off');
      lent.write(input, 'aria-controls', list.id);

      const groups = new Set<Element>();
      for (const node of list.querySelectorAll<HTMLElement>(COMMAND)) {
        const command = commandAt(node, list, groups);
        if (command === null) continue;
        commands.push(command);
        mark(node, 'option');
        identify(node);
        give(node, 'role', 'option');
        lent.write(node, 'tabindex', '-1');
        lent.write(node, 'aria-selected', active?.node === node ? 'true' : null);
      }
      for (const group of groups) {
        mark(group, 'group');
        give(group, 'role', 'group');
        const heading = headingOf(group);
        if (heading === null) continue;
        /** A command may stand there too, and stays one. */
        if (!heading.matches(COMMAND)) {
          mark(heading, 'group-label');
          give(heading, 'role', 'presentation');
        }
        if (group.hasAttribute('aria-label') || group.hasAttribute('aria-labelledby')) continue;
        identify(heading);
        lent.write(group, 'aria-labelledby', heading.id);
      }
      /** A listbox holds options and groups: its rows are neither. */
      for (const holder of [list, ...groups]) for (const row of holder.children) if (row.localName === 'li') give(row, 'role', 'none');
    }
    watch.takeRecords();
  };

  const point = (command: Command | null): void => {
    if (active !== null && active.node !== command?.node && host.contains(active.node)) lent.write(active.node, 'aria-selected', null);
    active = command;
    if (command !== null) lent.write(command.node, 'aria-selected', 'true');
    if (parts.input !== null) lent.write(parts.input, 'aria-activedescendant', command?.node.id ?? null);
  };
  /** Every box that scrolls around it, the list first. The page behind has nothing to scroll: the dialog is in view. */
  const reveal = (): void => active?.node.scrollIntoView({ block: 'nearest' });
  /** Those that keys move over: a disabled button can hold no click. */
  const reachable = (): Command[] => found.filter(({ node }) => !node.matches(':disabled'));

  /** How many commands run are kept: `recent`, a whole number. */
  const recentLimit = (): number => Math.max(0, Math.trunc(Number(host.getAttribute('recent'))) || 0);
  /** `localStorage` throws where the page may not keep anything (a sandboxed frame, storage turned off); then nothing is kept. */
  const store = (): Storage | null => {
    try {
      return win.localStorage;
    } catch {
      return null;
    }
  };
  const recentKey = (): string => host.getAttribute('recent-key') || RECENT_KEY;
  /** What is kept is the page's data, whoever wrote it: only strings, and only as many as asked. With no storage, this page's own. */
  const readRecent = (): string[] => {
    const limit = recentLimit();
    const storage = store();
    let kept: unknown = storage === null ? recent : null;
    if (limit > 0 && storage !== null)
      try {
        kept = JSON.parse(storage.getItem(recentKey()) ?? 'null');
      } catch {
        /** Not ours, or broken: as if nothing were kept. */
      }
    return Array.isArray(kept) ? kept.filter((value): value is string => typeof value === 'string').slice(0, limit) : [];
  };
  const remember = (value: string): void => {
    const limit = recentLimit();
    if (limit === 0) return;
    recent = [value, ...readRecent().filter((each) => each !== value)].slice(0, limit);
    try {
      store()?.setItem(recentKey(), JSON.stringify(recent));
    } catch {
      /** Full: kept for this page only. */
    }
  };

  /**
   * Rows in the order of `found`, by `order` on each row a command is in: a row goes where its first command goes, so a group
   * moves with its best command and its own commands follow theirs. The nodes stay where the author put them, so a renderer
   * that owns them finds them there. Off, every `order` of ours is given back. Then `found` is put in the order shown, which
   * the arrows follow.
   */
  const arrange = (on: boolean): void => {
    const rank = new Map<Element, number>();
    if (on) for (const [at, { boxes }] of found.entries()) for (const box of boxes) if (!rank.has(box)) rank.set(box, at);
    for (const { boxes } of commands)
      for (const box of boxes) {
        const at = rank.get(box);
        if (at === undefined) looks.get(box)?.giveBack();
        else {
          let look = looks.get(box);
          if (look === undefined) looks.set(box, (look = borrowStyle(box as HTMLElement)));
          look.write('order', String(at));
        }
      }
    /** Shown order: at the first row two commands are not both in, the one whose row comes first. */
    const rankOf = (box: Element | undefined): number => (box === undefined ? -1 : (rank.get(box) ?? 0));
    if (on)
      found.sort((a, b) => {
        for (let i = 1; ; i++) {
          const x = a.boxes.at(-i);
          const y = b.boxes.at(-i);
          if (x !== y || x === undefined) return rankOf(x) - rankOf(y);
        }
      });
  };

  /**
   * What the text finds, shown: the rest is hidden, with each group that has none. The order is the author's, but with
   * `filter="fuzzy"` and a text, best first, and with `recent` and no text, the commands run last first.
   */
  const draw = (): void => {
    const { input, empty } = parts;
    if (input === null) return;
    const filter = host.getAttribute('filter');
    const own = filter === 'none';
    const query = fold(input.value.trim(), language);
    const fuzzy = filter === 'fuzzy' && query !== '';
    found = own ? commands : fuzzy ? ranked(commands, query) : matching(commands, input.value, language);
    /** By value, so a command a renderer wrote anew is still the one run. */
    const firsts = own || query !== '' ? [] : recent.flatMap((value) => found.find((command) => command.value === value) ?? []);
    if (firsts.length > 0) found = [...firsts, ...found.filter((command) => !firsts.includes(command))];
    arrange(fuzzy || firsts.length > 0);
    const kept = new Set(found.flatMap(({ boxes }) => boxes));
    for (const { boxes } of commands)
      for (const box of boxes)
        if (kept.has(box)) lent.undo(box, 'hidden');
        else lent.write(box, 'hidden', '');
    if (empty !== null) lent.write(empty, 'hidden', found.length === 0 && !isBusy() ? null : '');
    lent.write(input, 'aria-expanded', String(found.length > 0));
    const reach = reachable();
    /** A renderer may have written the same command anew. */
    const same = moved && active !== null ? (reach.find(({ node }) => node === active?.node) ?? reach.find(({ value }) => value === active?.value)) : undefined;
    /** Ranked, the first shown is the best. */
    point(same ?? best(reach, own || fuzzy ? '' : query));
    watch.takeRecords();
  };

  /** Everything that follows from the markup and from whether the box is open. */
  const refresh = (): void => {
    parts = partsOf(host);
    const written = host.getAttribute('shortcut');
    shortcut = written === null ? null : parseShortcut(written, apple);
    if (shortcut === null) doc.removeEventListener('keydown', onShortcut);
    else doc.addEventListener('keydown', onShortcut);
    const { box, input, list } = parts;
    if (box === null || closing || !isOpen(box)) {
      shown = false;
      waiting = null;
      win.clearTimeout(saying);
      return;
    }
    const opened = !shown;
    const before = active?.node;
    if (opened) {
      moved = false;
      /** Read at each opening: another page of the site may have run one since. */
      recent = readRecent();
      if (input !== null && input.value !== '') {
        /** The prototype's setter, not the instance's: React tracks a controlled value through an own-property setter. */
        Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(input, '');
        input.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
      }
      shown = true;
    }
    read();
    draw();
    if (opened) {
      input?.focus({ preventScroll: true });
      if (list !== null) list.scrollTop = 0;
      /** The count is said when it changes: at the opening the reader says the dialog, the field and the active command. */
      said = isBusy() ? '' : message();
    }
    if (opened || active?.node !== before) reveal();
    if (input !== null && list !== null) say();
    if (waiting !== null && !isBusy()) {
      const apart = waiting;
      waiting = null;
      run(apart);
    }
  };
  const watch = new win.MutationObserver(refresh);

  const show = (): void => {
    const { box } = partsOf(host);
    if (box === null || isOpen(box) || !box.isConnected) return;
    /** Closed and opened again in one task: the observer would see no change. */
    shown = false;
    if (isDialog(box)) box.showModal();
    else {
      const before = focused(box) as HTMLElement | null;
      /** By a click on the button that opens it, where there is one: a popover is placed at the button that opened it. */
      openerOf(box)?.click();
      /** None in an engine with no popovers, where it is simply on the page. */
      if (!isOpen(box)) (box as Partial<Box>).showPopover?.();
      from = before;
    }
    refresh();
  };
  const focused = (box: Box): Element | null => (box.getRootNode() as Document | ShadowRoot).activeElement;
  /**
   * Closes what is open around the field, and focus goes back. A dialog does that itself, an auto popover too; a manual one leaves
   * it nowhere, and so does one opened by a press in an engine that gives a pressed button no focus (WebKit).
   */
  const close = (box: Box | null): void => {
    /** In the box, or nowhere: a box just closed holds it until the next frame. */
    const lost = (): boolean => [null, doc.body].includes(focused(box!) as HTMLElement | null) || box!.contains(focused(box!));
    const back = box !== null && isPopoverOpen(box) && lost() ? [from, openerOf(box)] : [];
    shut(box);
    for (const node of back) if (lost()) node?.focus({ preventScroll: true });
  };
  /** The user's own close: `cancel` comes first, and the page may refuse it. */
  const ask = (box: Box): void => {
    if (isPopoverOpen(box)) close(box);
    else if (typeof (box as HTMLDialogElement).requestClose === 'function') (box as HTMLDialogElement).requestClose();
    else if (box.dispatchEvent(new win.Event('cancel', { cancelable: true }))) shut(box);
    refresh();
  };
  /**
   * A popover's state is no attribute, so its event tells, and what follows is done in the frame that paints it. Not at `toggle`, which
   * may come after that frame, and says nothing of one closed and opened again in one task.
   */
  const onToggle = (event: Event): void => {
    closing = (event as ToggleEvent).newState === 'closed';
    if (closing) shown = false;
    /** Either way: `show()` writes it after this, and a closed box holds no node the page may have dropped. */
    from = null;
    win.cancelAnimationFrame(frame);
    frame = win.requestAnimationFrame(refresh);
  };

  /**
   * An Enter that ran a command, still held down: the dialog is closed, and the button that opened it has focus again. These two
   * listeners outlive the element on purpose, since a command may take it out; the key let go, or pressed anew, takes them off.
   */
  const onHeld = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter') return;
    if (event.type === 'keyup' || !event.repeat) return letGo();
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const hold = (): void => {
    doc.addEventListener('keydown', onHeld, true);
    doc.addEventListener('keyup', onHeld, true);
  };
  const letGo = (): void => {
    doc.removeEventListener('keydown', onHeld, true);
    doc.removeEventListener('keyup', onHeld, true);
  };

  /**
   * What comes before a command's click. The dialog closes first: closing gives focus back, which would take it from a field or a
   * dialog the command opens (measured on three engines). False: it is not to run.
   */
  const start = ({ node: item, value }: Command): boolean => {
    waiting = null;
    if (item.getAttribute('aria-disabled') === 'true' || item.matches(':disabled')) return false;
    const detail: CommandDetail = { value, item };
    if (!host.dispatchEvent(new win.CustomEvent('beforecommand', { detail, bubbles: true, cancelable: true }))) return false;
    remember(value);
    if (!item.hasAttribute('data-stay')) {
      close(parts.box);
      refresh();
    }
    return true;
  };

  /** Runs the active command, as Enter does. */
  const run = (apart: boolean): void => {
    if (active === null) return;
    const { node } = active;
    if (!start(active)) return;
    hold();
    /** A made click with Control opens no page on WebKit (measured), so it is asked for by name, on every engine. */
    if (apart && opensApart(node)) win.open(node.href, '_blank', 'noopener');
    else {
      clicking = true;
      node.click();
      clicking = false;
    }
  };

  /** The page may have written the list, or closed the dialog, in this very task: read before what is done rests on it. */
  const catchUp = (): void => {
    if (watch.takeRecords().length > 0) refresh();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (shown) catchUp();
    const { input, box } = parts;
    /** 229: Safari's key that ends a composition says nothing else of it. */
    if (!shown || box === null || input === null || event.composedPath()[0] !== input || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    const { key } = event;
    const apart = event.ctrlKey || event.metaKey;
    if (!event.repeat) waiting = null;
    if (key === 'Escape') {
      /** A search field with a text may keep Escape for itself, by engine: here it always closes. */
      event.preventDefault();
      ask(box);
    } else if ((key === 'ArrowDown' || key === 'ArrowUp') && !apart && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      const reach = reachable();
      const at = reach.findIndex(({ node }) => node === active?.node);
      moved = true;
      point((key === 'ArrowDown' ? reach[(at + 1) % reach.length] : reach.at(Math.max(at, 0) - 1)) ?? null);
      reveal();
    } else if (key === 'Enter') {
      event.preventDefault();
      /** Held down since before: it opened the dialog, or ran a command that stays. */
      if (event.repeat) return;
      /** One the user moved to is what they see and mean. */
      if (isBusy() && !moved) waiting = apart;
      else run(apart);
    }
  };
  const onInput = (event: Event): void => {
    const { input, list } = parts;
    if (!shown || input === null || event.composedPath()[0] !== input) return;
    /** `draw` drops what is recorded. */
    catchUp();
    if (!shown) return;
    moved = false;
    waiting = null;
    draw();
    if (list !== null) list.scrollTop = 0;
    reveal();
    say();
  };
  /** A press on a command, in capture, so what comes before it does. The click itself goes on, modifiers and all. */
  const onClick = (event: Event): void => {
    if (clicking) {
      clicking = false;
      return;
    }
    if (shown) catchUp();
    if (!shown) return;
    const path = event.composedPath();
    const command = commands.find(({ node }) => path.includes(node));
    if (command === undefined || start(command)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  /** Focus and the caret stay in the input. */
  const onMouseDown = (event: Event): void => {
    if (shown && parts.list !== null && event.composedPath().includes(parts.list)) event.preventDefault();
  };
  const onShortcut = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || shortcut === null || !shortcut(event)) return;
    const { box } = parts;
    /** The path too: a modal in a shadow root is found by no query of the document, and holds the focus. */
    const others = [...doc.querySelectorAll('dialog[open]'), ...(event.composedPath() as Element[])];
    if (box === null || others.some((node) => node !== box && isDialog(node) && node.matches(':modal') && (isDialog(box) || !node.contains(box)))) return;
    event.preventDefault();
    if (event.repeat) return;
    if (isOpen(box)) ask(box);
    else show();
  };

  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('input', onInput);
  host.addEventListener('click', onClick, true);
  host.addEventListener('mousedown', onMouseDown);
  watch.observe(host, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['open', 'shortcut', 'filter', 'hidden', 'href', 'value', 'disabled', 'aria-busy', 'data-keywords'],
  });
  const outer = around(host);
  if (outer !== null) {
    watch.observe(outer, { attributes: true, attributeFilter: ['open'] });
    if (!isDialog(outer)) outer.addEventListener('beforetoggle', onToggle);
  }
  host._$paletteShow$ = show;
  refresh();

  return () => {
    host._$paletteShow$ = undefined;
    watch.disconnect();
    outer?.removeEventListener('beforetoggle', onToggle);
    /** One still to come would listen for the shortcut again. */
    win.cancelAnimationFrame(frame);
    win.clearTimeout(saying);
    doc.removeEventListener('keydown', onShortcut);
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('input', onInput);
    host.removeEventListener('click', onClick, true);
    host.removeEventListener('mousedown', onMouseDown);
    /** Taken out while open it would come back open and not modal. */
    if (parts.box?.parentElement === host) shut(parts.box);
    for (const look of looks.values()) look.giveBack();
    looks.clear();
    lent.giveBack(() => true);
  };
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement): void => {
  const subject = `<${host.localName}>`;
  const { box, input, list } = partsOf(host);
  const missing = box === null ? 'no <dialog> or popover' : input === null ? 'no text input' : list === null ? 'no list' : '';
  if (box === null || input === null || list === null)
    return console.warn(diagnostic('command-palette', subject, 'command-palette-missing', __DEV__ && PROSE['command-palette-missing'](missing)));
  /** The name a reader would say: an aria-labelledby naming no element, or an empty aria-label, is none. */
  const named = (node: Element): boolean => ownLabel(node) !== '';
  const nameless = !named(box)
    ? isDialog(box) ? 'a dialog' : 'a popover'
    : !isDialog(box) && box.localName === 'div' && roleOf(box) === ''
      ? 'a popover with no role, and so'
      : labelName(input) === '' && input.placeholder === ''
      ? 'a text input'
      : [...list.querySelectorAll('ul, ol')].some((node) => /^(?:group)?$/.test(roleOf(node)) && !named(node) && headingOf(node) === null)
        ? 'a group'
        : '';
  if (nameless !== '') console.warn(diagnostic('command-palette', subject, 'command-palette-no-name', __DEV__ && PROSE['command-palette-no-name'](nameless)));
  const written = host.getAttribute('shortcut');
  if (written !== null && parseShortcut(written, false) === null)
    console.warn(diagnostic('command-palette', subject, 'command-palette-shortcut', __DEV__ && PROSE['command-palette-shortcut'](quoted(written))));
  const language = languageOf(input);
  const english = Object.keys(WORDS).filter((name) => !host.hasAttribute(name));
  if (language !== undefined && !/^en\b/.test(language) && english.length > 0)
    console.warn(diagnostic('command-palette', subject, 'command-palette-english-words', __DEV__ && PROSE['command-palette-english-words'](language, english.join(', '))));
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves them. */
export const setup = (host: PaletteHost) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      const win = host.ownerDocument.defaultView as Window & typeof globalThis;
      host.setAttribute(`${MARK}-host`, '');
      /** No modal dialogs (jsdom): what the author wrote is left as it is. */
      const release = typeof win.HTMLDialogElement.prototype.showModal === 'function' ? serve(host) : undefined;
      let timer = 0;
      /** A task later, so a framework that fills the host after it, and a `<vera-dialog>` that names its dialog, have run. */
      if (__DEV__) timer = win.setTimeout(() => warn(host), 0);
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        release?.();
        host.removeAttribute(`${MARK}-host`);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
