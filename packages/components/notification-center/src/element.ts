/**
 * **<vera-notification-center>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the
 * `./element` entry registers nothing.
 *
 * The author's own button, popover and lists, wired where they are. It has no state of its own: a row is an `<li>`, and it
 * is unread while it has `data-unread`. From that come the count in the button, the hidden word a reader hears, which
 * buttons show, and "mark as read". A row that arrives is said once, through `@vera-hooks/announce`. Opening, dismissing
 * and giving focus back are the platform's popover.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, messageOf } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { announce, underBusy } from '@vera-hooks/announce';
import { PROSE } from './diagnostics.js';
import { serveLayer, uidOf } from './notification-center/layer.js';
import { lend } from './notification-center/lent.js';
import { LOOK, SHEET } from './notification-center/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-notification-center', ownsChildren: true } as const;

/** What marked the rows: their own button, "mark all", a link that was followed, or the opening (`read-on="open"`). */
export type NotificationReadReason = 'button' | 'all' | 'link' | 'open';
/** The detail of `beforenotificationread` and `notificationread`: the rows, each unread until the second. */
export type NotificationReadDetail = { items: Element[]; reason: NotificationReadReason };

const MARK = 'data-vera-notification-center';
/** How long rows that arrive are counted together. */
const TOGETHER_MS = 1000;
/** Not seen and still read. Inline, so no rule of the page shows it. */
const UNSEEN = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap';

/**
 * The row a node is in: the outermost `<li>` inside the host. A list with a role of its own (a menu, tabs) or in a `<nav>` is the
 * page's, and holds no rows.
 */
const rowOf = (host: Element, node: Element): Element | null => {
  let row: Element | null = null;
  for (let at: Element | null = node; at !== null && at !== host; at = at.parentElement) {
    if (at.localName === 'li') row = /^(?:list)?$/.test(at.parentElement?.getAttribute('role') ?? '') ? at : null;
    else if (at.localName === 'nav') row = null;
  }
  return row;
};
/** React writes `data-unread={false}` as "false". */
const isUnread = (row: Element): boolean => (row.getAttribute('data-unread') ?? 'false') !== 'false';

/**
 * `name`'s text for `count`: `name-<category>` in the closest `lang`'s plural (a `lang` that is no language is the
 * browser's), then `name`, then English.
 */
const worded = (host: Element, name: string, count: number, english: string): string => {
  let rules: Intl.PluralRules;
  try {
    rules = new Intl.PluralRules(host.closest('[lang]')?.getAttribute('lang') || undefined);
  } catch {
    rules = new Intl.PluralRules();
  }
  return (host.getAttribute(`${name}-${rules.select(count)}`) ?? host.getAttribute(name) ?? english).replaceAll('{count}', String(count));
};

const serve = (host: HTMLElement) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const lent = lend();
  let rows = new Set<Element>();
  /** Our own word, by its row. */
  const words = new Map<Element, HTMLElement>();
  /** The author's count part: what was in it, what is in it now, and what that says. */
  let counted: { node: Element; was: ChildNode[]; ours: Element[]; said: string } | null = null;
  let layer: ReturnType<typeof serveLayer> | null = null;
  /** Arrived and not yet said. */
  let arrived: Element[] = [];
  let timer = 0;
  /** The row's button that was pressed, until it goes: a framework may take it out later, and focus with it. */
  let pressed: { row: Element; button: Element } | null = null;

  const active = (): Element | null => (host.getRootNode() as Document | ShadowRoot).activeElement;
  /** Where focus goes for a row with no link, or one that is gone. */
  let refuge: HTMLElement | null = null;
  const focusRow = (row: Element) => {
    const link = rows.has(row) ? row.querySelector<HTMLElement>('a[href]') : null;
    (link ?? refuge)?.focus({ preventScroll: true });
  };

  /** A row as it is said, without our own word. */
  const textOf = (row: Element): string => {
    const word = words.get(row);
    if (word === undefined) return messageOf(row);
    word.hidden = true;
    const text = messageOf(row);
    word.hidden = false;
    return text;
  };
  const keyOf = (row: Element): string => row.id || row.querySelector('a[href]')?.getAttribute('href') || textOf(row);
  const tell = () => {
    timer = 0;
    const due = arrived.filter((row) => rows.has(row) && isUnread(row));
    arrived = [];
    if (due.length === 1) announce(host, (host.getAttribute('arrival-message') ?? 'New notification: {text}').replace('{text}', () => textOf(due[0]!)));
    else if (due.length > 1) announce(host, worded(host, 'arrivals-message', due.length, '{count} new notifications'));
  };
  /**
   * The unread rows that were not there before. A renderer that writes the whole list again makes every node anew, so a
   * new row that stands for one that left in the same change (by id, else by its link, else by its text) has not arrived.
   */
  const arrive = (found: Set<Element>, silent: boolean) => {
    const come = [...found].filter((row) => !rows.has(row));
    /** The rows that left, by their key, each asked once: a long list may be swapped whole. */
    const left = new Map<string, Element[]>();
    if (come.length > 0)
      for (const row of rows) {
        if (found.has(row)) continue;
        const key = keyOf(row);
        const same = left.get(key);
        if (same === undefined) left.set(key, [row]);
        else same.push(row);
      }
    for (const row of come) {
      const old = left.size === 0 ? undefined : left.get(keyOf(row))?.shift();
      if (old !== undefined) {
        const waiting = arrived.indexOf(old);
        if (waiting >= 0) arrived[waiting] = row;
      } else if (!silent && isUnread(row) && doc.visibilityState !== 'hidden' && !underBusy(row)) arrived.push(row);
    }
    if (arrived.length > 0 && timer === 0) timer = win.setTimeout(tell, TOGETHER_MS);
  };

  /** The word in a row: ours while it is unread and the author wrote none. After the author's own nodes, never between. */
  const word = (row: Element, wanted: boolean) => {
    let ours = words.get(row);
    if (!wanted) {
      ours?.remove();
      words.delete(row);
      return;
    }
    if (ours === undefined) {
      ours = doc.createElement('span');
      ours.setAttribute('data-vera-part', 'unread');
      ours.setAttribute(MARK, 'unread');
      ours.style.cssText = UNSEEN;
      words.set(row, ours);
    }
    const text = host.getAttribute('unread-label') ?? 'Unread';
    if (ours.textContent !== text) ours.textContent = text;
    if (ours.parentNode !== row) row.append(ours);
  };

  /** The links described by their row's word, and by which id. */
  const told = new Map<Element, { link: Element; id: string }>();
  const tokens = (link: Element): string[] => (link.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
  /** Who goes by Tab hears the link and never the word at the row's end. A token beside the author's, and taken off as one. */
  const describe = (row: Element, node: Element | undefined) => {
    const first = node === undefined ? null : row.querySelector('a[href]');
    /** A word in the link is heard with it. */
    const link = first === null || first.contains(node!) ? null : first;
    const before = told.get(row);
    if (before !== undefined) {
      if (before.link === link && before.id === node!.id) return;
      told.delete(row);
      const rest = tokens(before.link).filter((id) => id !== before.id);
      if (rest.length > 0) before.link.setAttribute('aria-describedby', rest.join(' '));
      else before.link.removeAttribute('aria-describedby');
    }
    if (link === null) return;
    if (node!.id === '') lent.write(node!, 'id', `vera-notification-center-${++uidOf().n}`);
    told.set(row, { link, id: node!.id });
    link.setAttribute('aria-describedby', [...tokens(link), node!.id].join(' '));
  };

  /** Whether the count part still holds what we put there. */
  const intact = (): boolean => {
    const { node, ours } = counted!;
    return node.childNodes.length === ours.length && ours.every((each, at) => node.childNodes[at] === each);
  };
  const giveCount = () => {
    if (counted !== null && intact()) counted.node.replaceChildren(...counted.was);
    counted = null;
  };
  /** The count to see, "99+", and the words to hear, "120 unread", in the part; nothing in it at 0. */
  const count = (node: Element | null, unread: number) => {
    if (counted !== null && counted.node !== node) giveCount();
    if (node === null) return;
    const most = Number(host.getAttribute('max'));
    const max = most >= 1 ? Math.floor(most) : 99;
    const texts = unread === 0 ? [] : [unread > max ? `${max}+` : String(unread), worded(host, 'count-message', unread, '{count} unread')];
    const said = texts.join('\n');
    const same = counted !== null && intact();
    if (same && counted!.said === said) return;
    const ours = texts.map((text, at) => {
      const span = doc.createElement('span');
      span.textContent = text;
      if (at === 0) span.setAttribute('aria-hidden', 'true');
      else span.style.cssText = UNSEEN;
      return span;
    });
    counted = { node, was: same ? counted!.was : [...node.childNodes], ours, said };
    node.replaceChildren(...ours);
  };

  /** Everything that follows from the rows, read again. Writes only what differs, so the observer may call it. */
  const refresh = (silent: boolean) => {
    const found = new Set([...host.querySelectorAll('li')].filter((item) => rowOf(host, item) === item));
    arrive(found, silent);
    rows = found;
    /** A framework may use a removed node again, elsewhere. */
    lent.giveBack((node) => !host.contains(node));
    for (const row of words.keys()) if (!rows.has(row)) word(row, false);
    for (const row of told.keys()) if (!rows.has(row)) describe(row, undefined);
    const parts: [string, HTMLElement, Element | null][] = [];
    for (const node of host.querySelectorAll<HTMLElement>('[data-vera-part]')) parts.push([node.getAttribute('data-vera-part')!, node, rowOf(host, node)]);
    /** Where it stands says whose it is: another component in a row may have a trigger and a popup of its own. */
    const outside = (wanted: string): HTMLElement | null => parts.find(([name, , row]) => name === wanted && row === null)?.[1] ?? null;
    const [trigger, popup, counter] = [outside('trigger'), outside('popup'), outside('count')];
    refuge = popup ?? outside('read-all') ?? trigger;

    if (layer !== null && (layer.popup !== popup || layer.trigger !== trigger)) {
      layer.release();
      layer = null;
    }
    if (popup !== null) {
      layer ??= serveLayer(host, popup, trigger, () => {
        if (host.getAttribute('read-on') === 'open') mark(rows, 'open');
      });
      lent.write(popup, MARK, 'popup');
      if (popup.localName !== 'dialog') {
        if (!popup.hasAttribute('tabindex')) lent.write(popup, 'tabindex', '-1');
        if (popup.hasAttribute('popover') && !popup.hasAttribute('role')) lent.write(popup, 'role', 'dialog');
      }
    }
    if (trigger !== null) {
      lent.write(trigger, MARK, 'trigger');
      if (popup?.getAttribute('role') === 'dialog' && !trigger.hasAttribute('aria-haspopup')) lent.write(trigger, 'aria-haspopup', 'dialog');
    }

    let unread = 0;
    const saysIt = new Map(parts.filter(([name, node, row]) => name === 'unread' && row !== null && node !== words.get(row)).map(([, node, row]) => [row, node] as const));
    for (const row of rows) {
      lent.write(row, MARK, 'row');
      /** For the look: a `:has()` in its place would be asked of every element of the page. */
      if (row.parentElement !== host && row.parentElement !== popup) lent.write(row.parentElement!, MARK, 'list');
      if (isUnread(row)) unread++;
      word(row, isUnread(row) && !saysIt.has(row));
      describe(row, isUnread(row) ? (saysIt.get(row) ?? words.get(row)) : undefined);
    }
    for (const [name, node, row] of parts) {
      if (row === null ? name !== 'read-all' && name !== 'empty' : name !== 'read' && (name !== 'unread' || node === words.get(row))) continue;
      lent.write(node, MARK, name);
      if (name === 'read-all') {
        /** It keeps focus, so it is not `disabled`. */
        if (unread === 0) lent.write(node, 'aria-disabled', 'true');
        else lent.undo(node, 'aria-disabled');
      } else {
        const shown = row === null ? rows.size === 0 : isUnread(row);
        /** First, or focus would be lost with the button. */
        if (!shown && row !== null && node.contains(active())) focusRow(row);
        lent.write(node, 'hidden', shown ? null : '');
      }
    }
    if (counter !== null) lent.write(counter, MARK, 'count');
    count(counter, unread);

    if (pressed !== null && (!host.contains(pressed.button) || pressed.button.hasAttribute('hidden'))) {
      const { row } = pressed;
      pressed = null;
      const at = active();
      /** The refuge: Safari focuses no pressed button, and gives focus to the popup around it. */
      if (at === null || at === doc.body || at === refuge) focusRow(row);
    }
  };

  const mark = (from: Iterable<Element>, reason: NotificationReadReason) => {
    const detail: NotificationReadDetail = { items: [...from].filter(isUnread), reason };
    if (detail.items.length === 0) return;
    const { items } = detail;
    if (!host.dispatchEvent(new win.CustomEvent('beforenotificationread', { detail, bubbles: true, cancelable: true }))) return;
    for (const row of items) row.removeAttribute('data-unread');
    refresh(false);
    host.dispatchEvent(new win.CustomEvent('notificationread', { detail, bubbles: true }));
  };

  /** A press on a link marks its row, the middle button's too: it opens a tab, and this page stays. */
  const onPress = (event: MouseEvent) => {
    const middle = event.type === 'auxclick';
    if (middle && event.button !== 1) return;
    const path = event.composedPath();
    const within = path.slice(0, path.indexOf(host)) as Element[];
    const row = within.find((node) => rows.has(node));
    const part = (name: string) => within.find((node) => node.getAttribute?.(MARK) === name);
    pressed = null;
    if (row !== undefined && within.some((node) => node.localName === 'a' && node.hasAttribute('href'))) return mark([row], 'link');
    /** A router cancels the link's click and follows it itself; a button's is canceled to stop it. */
    if (middle || event.defaultPrevented) return;
    const button = part('read') ?? part('read-all');
    if (button === undefined || button.getAttribute('aria-disabled') === 'true') return;
    if (row === undefined) return mark(rows, 'all');
    pressed = { row, button };
    mark([row], 'button');
  };
  /** An Enter held on the row's button is now on its link, and would follow it. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat && event.key === 'Enter' && (event.composedPath()[0] as Element).localName === 'a') event.preventDefault();
  };
  host.addEventListener('click', onPress);
  host.addEventListener('auxclick', onPress);
  host.addEventListener('keydown', onKeyDown);

  /** What is there when served has not arrived. */
  refresh(true);
  /** The busy time may end in the change that brings the rows. */
  const observer = new win.MutationObserver((records) => refresh(records.some(({ attributeName, oldValue }) => attributeName === 'aria-busy' && oldValue === 'true')));
  observer.observe(host, {
    childList: true,
    subtree: true,
    attributeOldValue: true,
    attributeFilter: ['data-unread', 'data-vera-part', 'aria-busy', 'max', 'unread-label', 'count-message'],
  });

  let warning = 0;
  /** Development: a task later, so a framework that fills the host after it has run. */
  if (__DEV__)
    warning = win.setTimeout(() => {
      const popup = layer?.popup;
      if (popup?.hasAttribute('popover') && !popup.hasAttribute('aria-label') && !popup.hasAttribute('aria-labelledby'))
        console.warn(diagnostic('notification-center', `<${host.localName}>`, 'notification-center-no-name', __DEV__ && PROSE['notification-center-no-name']()));
      if ([...host.querySelectorAll('[data-unread]')].some((node) => !rows.has(node)))
        console.warn(diagnostic('notification-center', `<${host.localName}>`, 'notification-center-not-a-row', __DEV__ && PROSE['notification-center-not-a-row']()));
    }, 0);

  return () => {
    if (__DEV__) win.clearTimeout(warning);
    win.clearTimeout(timer);
    observer.disconnect();
    host.removeEventListener('click', onPress);
    host.removeEventListener('auxclick', onPress);
    host.removeEventListener('keydown', onKeyDown);
    layer?.release();
    for (const row of [...told.keys()]) describe(row, undefined);
    for (const row of [...words.keys()]) word(row, false);
    giveCount();
    lent.giveBack(() => true);
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves them. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      host.setAttribute(`${MARK}-host`, '');
      const release = serve(host);
      return () => {
        release();
        host.removeAttribute(`${MARK}-host`);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
