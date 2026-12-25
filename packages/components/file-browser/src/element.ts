/**
 * **<vera-file-browser>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The page gives one object, `source`: what it can do is what it has. The element makes a `<vera-tree>` of folders, the open folder as a
 * `<vera-listbox>`, its path as links, a menu and a dialog, and holds one state of its own, the open folder. What an act answers is the truth: the
 * folders it touched are read again, and what has another path is followed by the pairs it gives.
 */
import { adopt } from '@vera-components/breadcrumb';
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, filesIn, languageOf, words } from '@verajs/components-utils';
import type { DroppedFile } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { isName, mapped, nameOf, parentOf, stepsTo, within } from './file-browser/paths.js';
import type { FilePairs } from './file-browser/paths.js';
import { LOOK, SHEET } from './file-browser/sheet.js';
import { serveUploads } from './file-browser/uploads.js';
import type { FileConflict, FileUploadOptions } from './file-browser/uploads.js';

/** A folder's path ends in `/`. `date` is an ISO date or instant, `thumbnail` an address. */
export type FileItem = { path: string; name: string; folder: boolean; size?: number; date?: string; thumbnail?: string };
/** What a person may do with files, by the name its source has for it. */
export type FileAction = 'open' | 'create' | 'rename' | 'move' | 'copy' | 'remove' | 'upload';
export type { FileConflict, FileUploadOptions } from './file-browser/uploads.js';
/** The pairs of what has another path, or those with what failed. Nothing where no path changed. */
export type FileAnswer = FilePairs | { moved?: FilePairs; failed?: readonly { path: string; message: string }[] } | null | undefined | void;
/** Only `list` is needed. Each other method that is missing takes its act, its key and its menu item away. */
export type FileSource = {
  list(path: string, options: { signal: AbortSignal }): Promise<readonly FileItem[]>;
  create?(folder: string, name: string, options: { folder: boolean }): Promise<unknown>;
  rename?(path: string, name: string): Promise<FileAnswer>;
  move?(paths: string[], to: string): Promise<FileAnswer>;
  /** Into the folder they are in: the source finds a free name. */
  copy?(paths: string[], to: string): Promise<unknown>;
  /** Answers what `restore` is given. */
  remove?(paths: string[]): Promise<unknown>;
  restore?(token: unknown): Promise<unknown>;
  /** One file. `to` may be a folder that is not there yet: one was dropped with folders in it. */
  upload?(file: File, to: string, options: FileUploadOptions): Promise<unknown>;
  /** Whether an act may be done on these now; asked as the menu opens and at a key. */
  can?(action: FileAction, items: FileItem[]): boolean;
};
/** The element, with its attributes as properties. */
export type FileBrowserHost = HTMLElement & { source: FileSource | null; path: string | null; layout: string | null; sort: string | null; refresh(): Promise<void> };
/** `filebrowsererror`: the act that failed (`list` for a folder that would not open) and what it failed with. */
export type FileBrowserErrorDetail = { action: string; error: unknown };
/** `filebrowseropen`: the file a press or Enter opened. */
export type FileBrowserOpenDetail = { item: FileItem };
/** `filebrowserpath`: the folder now shown. */
export type FileBrowserPathDetail = { path: string };
/** `before` is always null: a place between two items is a later version's. `files` is an upload's, and empty in every other act. */
export type FileBrowserActionDetail = { action: Exclude<FileAction, 'open'>; paths: string[]; to: string | null; before: null; files: File[] };

type Tree = HTMLElement & { expand?(item: Element, open: boolean): boolean; takeDrag?(event: DragEvent, data: unknown, may: (to: Element | null) => boolean): boolean };
/** What the page or the user wants on show, as the properties say it: an attribute becomes its property, and never the other way. */
type Asked = { path: string; layout: string | null; sort: string | null };
type Served = { refresh: () => Promise<void>; follow: (asked: Asked) => void; release: () => void };
const SERVED = Symbol('file-browser.served');
type Marked = HTMLElement & { [SERVED]?: Served };

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-file-browser',
  attributes: ['path', 'layout', 'sort'],
  props: { source: null },
  ownsChildren: true,
  methods: {
    /** Reads the open folder and the tree's open branches again. */
    refresh(this: HTMLElement): Promise<void> {
      return (this as Marked)[SERVED]?.refresh() ?? Promise.resolve();
    },
  },
} as const;

const MARK = 'data-vera-file-browser';
const SORTS = { name: 'Name', size: 'Size', date: 'Date' } as const;
type Sort = keyof typeof SORTS;
const ACTS = { open: 'Open', file: 'New file', folder: 'New folder', rename: 'Rename', cut: 'Cut', copy: 'Copy', paste: 'Paste', up: 'Move to the folder above', remove: 'Delete' } as const;
type Act = keyof typeof ACTS;
const KEYS: Partial<Record<Act, string>> = { rename: 'F2', remove: 'Delete' };
/** What the source must have for each. Opening needs nothing, and pasting whichever of the two it ends in. */
const NEEDS: Partial<Record<Act, 'create' | 'rename' | 'move' | 'copy' | 'remove'>> = { file: 'create', folder: 'create', rename: 'rename', cut: 'move', copy: 'copy', up: 'move', remove: 'remove' };

const pathOf = (node: Element | null | undefined): string => (node as HTMLElement | null | undefined)?.dataset.path ?? '';

const serve = (host: FileBrowserHost): Served => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const make = (tag: string, attributes: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElement => {
    const node = doc.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  };
  const part = (name: string): Record<string, string> => ({ 'data-vera-part': name });

  /** The open folder, and the one asked for, which is shown when it answers. Neither is what is chosen. */
  let open = '';
  let wanted: string | null = null;
  let items: readonly FileItem[] = [];
  let loading: AbortController | null = null;
  let live = true;
  let given = false;
  let asks: Asked = { path: '', layout: null, sort: null };
  /** Both, so that a page reads the same in either. */
  const write = (name: keyof Asked, value: string): void => {
    if ((host.getAttribute(name) ?? '') !== value) host.setAttribute(name, value);
    if ((host[name] ?? '') !== value) host[name] = value;
  };
  /** The last `path` that was followed or written here. It says where the user is only once the folder has answered. */
  let handled = '';
  /** The folder that was told last: the open one can also get another path. */
  let told = '';
  /** Whether the tree has the top's folders; it may have none. */
  let rooted = false;
  /** Cut or copied here. The clipboard is neither read nor written. */
  let kept: { paths: string[]; cut: boolean } | null = null;
  let undo: { token: unknown; paths: string[] } | null = null;
  /** One act at a time, in order. */
  let queue: Promise<void> = Promise.resolve();

  const roots = make('ul');
  const tree = make('vera-tree', { ...part('folders'), 'aria-label': words(host, 'folders-label', 'Folders'), selection: 'single' }, roots) as Tree;
  const steps = make('ol');
  const path = make('nav', { 'data-vera-breadcrumb': '', 'aria-label': words(host, 'path-label', 'Folder') }, steps);
  const finding = words(host, 'search-label', 'Find in this folder');
  const search = make('input', { ...part('search'), type: 'search', 'aria-label': finding, placeholder: finding }) as HTMLInputElement;
  const sortText = make('span');
  const sorts = make('div', { slot: 'menu', popover: 'auto' }, ...(Object.keys(SORTS) as Sort[]).map((by) => make('button', { type: 'button', role: 'menuitemradio', value: by }, words(host, `${by}-text`, SORTS[by]))));
  const sorter = make('vera-menu', part('sort'), make('button', { slot: 'trigger', type: 'button' }, sortText), sorts);
  const layout = make('button', { ...part('layout'), type: 'button' }, words(host, 'grid-text', 'Grid'));
  const rows = make('ul');
  /** The part is the listbox: it names its own list. */
  const list = make('vera-listbox', { ...part('rows'), slot: 'target', 'aria-label': words(host, 'files-label', 'Files'), selection: 'extended' }, rows);
  const entries = new Map(
    (Object.keys(ACTS) as Act[]).map((act) => [act, make('button', { type: 'button', value: act }, words(host, `${act}-text`, ACTS[act]), ...(KEYS[act] === undefined ? [] : [' ', make('kbd', {}, KEYS[act])]))]),
  );
  const actions = make('div', { slot: 'menu', popover: 'auto', 'aria-label': words(host, 'actions-label', 'File actions') }, ...entries.values());
  const menu = make('vera-menu', { opener: 'context' }, list, actions);
  const empty = make('p', { ...part('empty'), hidden: '' });
  /** The live region is always there, and the buttons are outside it: a reader would say them with each message. */
  const said = make('span', { role: 'status' });
  const back = make('button', { ...part('undo'), type: 'button', hidden: '' }, words(host, 'undo-text', 'Undo'));
  const close = make('button', { ...part('dismiss'), type: 'button', 'aria-label': words(host, 'dismiss-label', 'Dismiss'), hidden: '' }, '×');
  const message = make('div', part('message'), said, back, close);
  const question = make('span');
  const field = make('input', { autocomplete: 'off', required: '', autofocus: '', pattern: '(?!\\.\\.?$)[^\\/]+', title: words(host, 'pattern-text', 'A name has no "/", and is not "." or "..".') }) as HTMLInputElement;
  const buttons = [make('button', { value: 'yes' }, words(host, 'ok-text', 'OK')), make('button', { value: '', formnovalidate: '' }, words(host, 'cancel-text', 'Cancel'))];
  const dialog = make('dialog', part('dialog'), make('form', { method: 'dialog' }, make('label', {}, question, ' ', field), ' ', ...buttons)) as HTMLDialogElement;
  /** The button is the control: the field has no look of ours to give. */
  const pick = make('input', { type: 'file', multiple: '', hidden: '' }) as HTMLInputElement;
  const picker = make('button', { ...part('upload'), type: 'button', hidden: '' }, words(host, 'upload-text', 'Upload'));
  const uploads = serveUploads(
    host,
    make,
    () => (has('upload') ? (host.source as Required<FileSource>).upload.bind(host.source) : null),
    (folder) => {
      if (!live) return;
      const here = wanted ?? open;
      /** The open folder may be one that the drop brought, below the one it went to. */
      if (folder === '' || within(folder, here)) void show(here);
      if (folder !== here) void fill(folder);
    },
    (error) => host.dispatchEvent(new win.CustomEvent('filebrowsererror', { detail: { action: 'upload', error } satisfies FileBrowserErrorDetail, bubbles: true })),
    picker,
  );
  const asked = make('span');
  const clash = make(
    'dialog',
    part('conflict'),
    make('form', { method: 'dialog' }, make('p', {}, asked), make('button', { value: 'replace' }, words(host, 'replace-text', 'Replace')), ' ', make('button', { value: 'keep' }, words(host, 'keep-text', 'Keep both')), ' ', make('button', { value: '', autofocus: '' }, words(host, 'skip-text', 'Skip'))),
  ) as HTMLDialogElement;
  const contents = make('section', { ...part('contents'), 'aria-label': words(host, 'contents-label', 'Contents') }, path, make('div', part('tools'), search, sorter, layout, picker, pick), menu, empty, message, uploads.box);
  const body = make('div', part('body'), tree, contents);

  const focused = (): HTMLElement | null => (host.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
  const say = (text: string): void => {
    said.textContent = text;
    back.hidden = undo === null;
    close.hidden = text === '' && undo === null;
  };
  const fail = (action: string, error: unknown): void => {
    say(String((error as Error | null)?.message ?? error));
    host.dispatchEvent(new win.CustomEvent('filebrowsererror', { detail: { action, error } satisfies FileBrowserErrorDetail, bubbles: true }));
  };
  const has = (name: keyof FileSource): boolean => typeof host.source?.[name] === 'function';
  /** Made once for a language, and not at each key of Find for each row. */
  type Formats = { collator: Intl.Collator; bytes: Intl.NumberFormat; day: Intl.DateTimeFormat; instant: Intl.DateTimeFormat };
  const formats = new Map<string, Formats>();
  const formatsOf = (language: string | undefined): Formats => {
    let found = formats.get(language ?? '');
    if (found === undefined)
      formats.set(
        language ?? '',
        (found = {
          collator: new Intl.Collator(language, { numeric: true }),
          bytes: new Intl.NumberFormat(language, { notation: 'compact', style: 'unit', unit: 'byte', unitDisplay: 'narrow' }),
          /** A date alone is a day and no instant: in any zone it stays that day. */
          day: new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }),
          instant: new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }),
        }),
      );
    return found;
  };
  const collator = (): Intl.Collator => formatsOf(languageOf(host)).collator;
  /** Makes `group` hold `nodes` in order. What stands right is not moved, and focus stays where it was. */
  const arrange = (group: Element, nodes: readonly Element[]): void => {
    const had = focused();
    const stay = new Set(nodes);
    for (const node of [...group.children]) if (!stay.has(node)) node.remove();
    nodes.forEach((node, i) => {
      if (group.children[i] !== node) group.insertBefore(node, group.children[i] ?? null);
    });
    if (had !== null && group.contains(had) && focused() !== had) had.focus();
  };

  /** The folders. */
  const branches = (): HTMLElement[] => [...tree.querySelectorAll<HTMLElement>('li')];
  const branchOf = (folder: string): HTMLElement | undefined => branches().find((item) => pathOf(item) === folder);
  const groupOf = (folder: string): Element | null => (folder === '' ? roots : (branchOf(folder)?.querySelector('ul') ?? null));
  const lazy = (folder: string): boolean => groupOf(folder)?.hasAttribute('data-vera-lazy') === true;
  const branch = ({ path: at, name }: FileItem, known: ReadonlyMap<string, HTMLElement>): HTMLElement => {
    const item = known.get(at) ?? make('li', { 'data-path': at, 'aria-expanded': 'false' }, make('span'), make('ul', { 'data-vera-lazy': '' }));
    const label = item.firstElementChild as Element;
    if (label.textContent !== name) label.textContent = name;
    return item;
  };
  /** The folders among `found`, as the branches in `folder`. One that was never loaded is left for its opening. */
  const grow = (folder: string, found: readonly FileItem[], opening: boolean): void => {
    const group = groupOf(folder);
    if (group === null || (!opening && lazy(folder))) return;
    const { compare } = collator();
    const folders = found.filter((each) => each.folder).sort((a, b) => compare(a.name, b.name));
    const known = new Map(branches().map((item) => [pathOf(item), item]));
    if (folder === '') rooted = true;
    arrange(group, folders.map((each) => branch(each, known)));
    /** Nothing came: this is how the tree is told that the wait is over. */
    if (folders.length === 0) group.removeAttribute('data-vera-lazy');
  };
  /** Two answers for one folder can come in the other order: only the one that was asked for last is put into the tree. */
  const turns = new Map<string, number>();
  let count = 0;
  /** One count for all, so that a folder's entry can go when its last answer came and a later ask is never taken for an earlier one. */
  const take = (folder: string): (() => boolean) => {
    const turn = ++count;
    turns.set(folder, turn);
    return () => live && turns.get(folder) === turn;
  };
  const done = (folder: string, last: () => boolean): void => {
    if (last()) turns.delete(folder);
  };
  const ask = async (folder: string, signal: AbortSignal = new win.AbortController().signal): Promise<readonly FileItem[]> => {
    const found = has('list') ? await (host.source as FileSource).list(folder, { signal }) : [];
    if (__DEV__) {
      const odd = found.find((item) => item.folder !== item.path.endsWith('/'));
      if (odd !== undefined) console.warn(diagnostic('file-browser', `<${host.localName}>`, 'file-browser-folder', __DEV__ && PROSE['file-browser-folder'](odd.path)));
    }
    return found;
  };
  /** Answers false where it failed. */
  const fill = async (folder: string, opening = false): Promise<boolean> => {
    if (!opening && (groupOf(folder) === null || lazy(folder))) return true;
    const last = take(folder);
    try {
      const found = await ask(folder);
      if (last()) grow(folder, found, opening);
      done(folder, last);
      return true;
    } catch (error) {
      /** Another was asked for since, and may have filled it. */
      if (!last()) return false;
      done(folder, last);
      /** Closed, so that opening it asks again. */
      const item = branchOf(folder);
      if (opening && item !== undefined) {
        item.removeAttribute('aria-busy');
        tree.expand?.(item, false);
      }
      fail('list', error);
      return false;
    }
  };
  /** The branches down to `folder`, loaded where they were not, so that the tree shows where it is. */
  const reveal = async (folder: string, signal: AbortSignal): Promise<void> => {
    if (!rooted && !(await fill('', true))) return;
    for (const step of stepsTo(parentOf(folder))) {
      if (signal.aborted) return;
      if (lazy(step) && !(await fill(step, true))) return;
      const item = branchOf(step);
      /** A tree that is not served yet reads the attribute when it is. */
      if (item !== undefined && item.querySelector('li') !== null && tree.expand?.(item, true) !== true) item.setAttribute('aria-expanded', 'true');
    }
    if (!signal.aborted) for (const item of branches()) item.setAttribute('aria-selected', String(pathOf(item) === folder));
  };

  /** The contents: a row's text, kept while its item is the same object and the language and the word for a folder are the same. */
  const rowText = new WeakMap<FileItem, readonly [string, string]>();
  const about = (item: FileItem, language: string | undefined): string => {
    const { folder, size, date } = item;
    const kindText = folder ? words(host, 'kind-text', 'Folder') : '';
    const key = `${language ?? ''} ${kindText}`;
    const known = rowText.get(item);
    if (known !== undefined && known[0] === key) return known[1];
    const { bytes, day: dayFormat, instant } = formatsOf(language);
    const when = date === undefined ? null : new Date(date);
    const kind = folder ? kindText : size === undefined ? '' : bytes.format(size);
    const day = when === null ? '' : Number.isNaN(when.getTime()) ? (date as string) : (/^\d{4}-\d\d-\d\d$/.test(date ?? '') ? dayFormat : instant).format(when);
    const text = [kind, day].filter((each) => each !== '').join(', ');
    rowText.set(item, [key, text]);
    return text;
  };
  const row = (item: FileItem, old: ReadonlyMap<string, HTMLElement>, cut: ReadonlySet<string>, language: string | undefined): HTMLElement => {
    const node = old.get(item.path) ?? make('li', { 'data-path': item.path }, make('span', { 'aria-hidden': 'true' }), ' ', make('span'), ' ', make('small', part('description')));
    const [picture, name, text] = [...node.children] as [Element, Element, Element];
    node.draggable = has('move');
    if (name.textContent !== item.name) name.textContent = item.name;
    const said = about(item, language);
    if (text.textContent !== said) text.textContent = said;
    if (item.thumbnail === undefined) picture.textContent = item.folder ? '📁' : '📄';
    else if (picture.querySelector('img')?.getAttribute('src') !== item.thumbnail) picture.replaceChildren(make('img', { ...part('thumbnail'), loading: 'lazy', alt: '', draggable: 'false', src: item.thumbnail }));
    node.toggleAttribute('data-vera-cut', cut.has(item.path));
    return node;
  };
  const order = (): { by: Sort; down: boolean } => {
    const text = asks.sort ?? '';
    const by = text.replace(/^-/, '');
    return { by: Object.hasOwn(SORTS, by) ? (by as Sort) : 'name', down: text.startsWith('-') };
  };
  const draw = (): void => {
    const language = languageOf(host);
    const text = search.value.trim().toLocaleLowerCase(language);
    const { by, down } = order();
    const { compare } = collator();
    /** A missing size or date is the least, and one that is no date. A date is an instant, and a day alone its UTC midnight: by text two zones sort wrongly. */
    const valueOf = (item: FileItem): number | undefined => {
      const value = by === 'size' ? item.size : item.date === undefined ? undefined : Date.parse(item.date);
      return value === undefined || Number.isNaN(value) ? undefined : value;
    };
    const least = (a: number | undefined, b: number | undefined): number => (a === b ? 0 : a === undefined ? -1 : b === undefined ? 1 : a < b ? -1 : 1);
    const shown = items.filter((item) => item.name.toLocaleLowerCase(language).includes(text));
    shown.sort((a, b) => Number(b.folder) - Number(a.folder) || (down ? -1 : 1) * ((by === 'name' ? 0 : least(valueOf(a), valueOf(b))) || compare(a.name, b.name)));
    const old = new Map(([...rows.children] as HTMLElement[]).map((node) => [pathOf(node), node]));
    const cut = new Set(kept?.cut === true ? kept.paths : []);
    arrange(rows, shown.map((item) => row(item, old, cut, language)));
    empty.hidden = shown.length > 0 || wanted !== null;
    empty.textContent = empty.hidden ? '' : text === '' ? words(host, 'empty-text', 'Nothing here.') : words(host, 'unfound-text', 'Nothing found.');
    const grid = asks.layout === 'grid';
    list.setAttribute('layout', grid ? 'grid' : 'list');
    layout.setAttribute('aria-pressed', String(grid));
    for (const item of sorts.children) item.setAttribute('aria-checked', String((item as HTMLButtonElement).value === by));
    const direction = down ? words(host, 'descending-text', 'descending') : words(host, 'ascending-text', 'ascending');
    sortText.textContent = words(host, 'sort-text', 'Sort: {by}, {direction}', { by: words(host, `${by}-text`, SORTS[by]), direction });
    const way = ['', ...stepsTo(open)];
    /** The links that stay are kept, and the focus of someone who went up by one. */
    while (steps.children.length > way.length) steps.lastElementChild?.remove();
    while (steps.children.length < way.length) steps.append(make('li', {}, make('a', { href: '#' })));
    way.forEach((at, i) => {
      const link = steps.children[i]?.firstElementChild as HTMLElement;
      link.dataset.path = at;
      link.textContent = i === 0 ? words(host, 'top-text', 'Files') : (branchOf(at)?.firstElementChild?.textContent ?? nameOf(at));
      if (i === way.length - 1) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };
  const mark = (folder: string): void => {
    handled = folder;
    write('path', folder);
  };
  /** A folder that answers late, after another was asked for, is thrown away. */
  const show = async (folder: string): Promise<void> => {
    loading?.abort();
    const { signal } = (loading = new win.AbortController());
    wanted = folder;
    list.setAttribute('aria-busy', 'true');
    /** A branch that was never opened keeps its own asking. */
    const last = lazy(folder) ? null : take(folder);
    try {
      const found = await ask(folder, signal);
      if (signal.aborted) return;
      const other = folder !== open;
      const inside = rows.contains(focused());
      if (other) search.value = '';
      open = folder;
      wanted = null;
      items = found;
      if (last?.() === true) grow(folder, found, folder === '');
      draw();
      mark(folder);
      if (folder !== told) {
        told = folder;
        host.dispatchEvent(new win.CustomEvent('filebrowserpath', { detail: { path: folder } satisfies FileBrowserPathDetail, bubbles: true }));
      }
      /** The row that was opened is gone, and the focus with it. A task's step later: the list makes its new rows focusable in its own. */
      if (other && inside) {
        await null;
        if (signal.aborted) return;
        (nodes()[0] ?? (steps.lastElementChild?.firstElementChild as HTMLElement)).focus();
      }
      await reveal(folder, signal);
      /** The path's links take the branches' own names. */
      if (!signal.aborted) draw();
    } catch (error) {
      if (signal.aborted) return;
      wanted = null;
      mark(open);
      fail('list', error);
    } finally {
      if (!signal.aborted) list.removeAttribute('aria-busy');
    }
  };

  /** The acts. */
  const nodes = (): HTMLElement[] => [...rows.children] as HTMLElement[];
  const chosen = (): string[] => nodes().filter((node) => node.getAttribute('aria-selected') === 'true').map(pathOf);
  /** What is known of them: a branch of the tree, or what was cut in another folder, is told by its path alone. */
  const itemsAt = (paths: readonly string[]): FileItem[] => {
    const known = new Map(items.map((item) => [item.path, item]));
    return paths.map((at) => known.get(at) ?? { path: at, name: nameOf(at), folder: at === '' || at.endsWith('/') });
  };
  const can = (action: FileAction, paths: readonly string[]): boolean => !has('can') || (host.source as Required<FileSource>).can(action, itemsAt(paths));
  const focusOn = (paths: readonly string[]): void => nodes().find((node) => paths.includes(pathOf(node)))?.focus();
  const followPairs = (pairs: FilePairs): void => {
    for (const node of [...branches(), ...nodes()]) node.dataset.path = mapped(pathOf(node), pairs);
    items = items.map((item) => ({ ...item, path: mapped(item.path, pairs) }));
    open = mapped(open, pairs);
    if (wanted !== null) wanted = mapped(wanted, pairs);
    uploads.follow((folder) => mapped(folder, pairs));
    if (kept !== null) kept.paths = kept.paths.map((each) => mapped(each, pairs));
  };
  /**
   * Asks the page, does it, follows the pairs, and reads again what it touched. A partial success is an answer; an act that throws says that nothing is
   * known, so the folders are read all the same. Answers whether it was done.
   */
  const act = (action: FileBrowserActionDetail['action'] | 'restore', paths: string[], to: string | null, work: (source: Required<FileSource>) => Promise<unknown>, after?: (answer: unknown) => void): Promise<boolean> => {
    const detail = { action, paths, to, before: null, files: [] };
    if (action !== 'restore' && !host.dispatchEvent(new win.CustomEvent('beforefilebrowseraction', { detail, bubbles: true, cancelable: true }))) return Promise.resolve(false);
    let done = false;
    const turn = queue.then(async () => {
      if (!live || host.source === null) return;
      const last = undo;
      undo = null;
      say('');
      /** Where things go is read first: a branch that moved is then taken over, open as it was, before its old place lets it go. */
      const touched = new Set([...(to === null ? [] : [to]), ...paths.map(parentOf)]);
      try {
        const answer = await work(host.source as Required<FileSource>);
        if (!live) return;
        done = true;
        if (action === 'rename' || action === 'move') {
          const { moved = [], failed = [] } = (Array.isArray(answer) ? { moved: answer } : (answer ?? {})) as { moved?: FilePairs; failed?: { message: string }[] };
          followPairs(moved);
          for (const folder of [...touched]) touched.add(mapped(folder, moved));
          if (failed.length > 0) say(failed.map((each) => each.message).join(' '));
        }
        after?.(answer);
      } catch (error) {
        if (!live) return;
        /** An undo that failed can be tried again. */
        if (action === 'restore') undo = last;
        fail(action, error);
      }
      touched.add(wanted ?? open);
      for (const folder of touched) {
        if (!live) return;
        if (folder === (wanted ?? open)) await show(folder);
        else await fill(folder);
      }
    });
    queue = turn;
    return turn.then(() => done);
  };
  /** The pattern reads the field before it is trimmed: " .." passes it and is ".." after. */
  const named = (name: string): string | null => {
    if (name !== '' && !isName(name)) say(field.title);
    return isName(name) ? name : null;
  };
  /** A name where `value` is one, else yes (an empty text) or no. */
  const inquire = (text: string, value: string | null): Promise<string | null> =>
    new Promise((resolve) => {
      if (dialog.open) {
        resolve(null);
        return;
      }
      question.textContent = text;
      field.hidden = field.disabled = value === null;
      field.value = value ?? '';
      dialog.setAttribute('aria-label', text);
      dialog.returnValue = '';
      dialog.addEventListener('close', () => resolve(dialog.returnValue !== 'yes' ? null : value === null ? '' : named(field.value.trim())), { once: true });
      dialog.showModal();
      /** Enter deletes nothing by itself. */
      if (value === null) (buttons[1] as HTMLElement).focus();
      else field.setSelectionRange(0, value.lastIndexOf('.') > 0 ? value.lastIndexOf('.') : value.length);
    });
  /** Answers whether there was nothing to do or it was done. */
  const move = async (paths: readonly string[], to: string): Promise<boolean> => {
    const going = paths.filter((each) => parentOf(each) !== to && !within(each, to));
    return going.length === 0 || (await act('move', going, to, (source) => source.move(going, to)));
  };
  const create = async (folder: boolean): Promise<void> => {
    const to = open;
    const name = await inquire(words(host, folder ? 'folder-text' : 'file-text', ACTS[folder ? 'folder' : 'file']), folder ? words(host, 'folder-name', 'New folder') : words(host, 'file-name', 'untitled.txt'));
    if (name === null) return;
    search.value = '';
    if (await act('create', [], to, (source) => source.create(to, name, { folder }))) focusOn([`${to}${name}${folder ? '/' : ''}`]);
  };
  const rename = async (at: string): Promise<void> => {
    const was = itemsAt([at])[0]?.name ?? '';
    const name = await inquire(words(host, 'rename-text', ACTS.rename), was);
    if (name !== null && name !== was) await act('rename', [at], null, (source) => source.rename(at, name));
  };
  const remove = async (paths: string[]): Promise<void> => {
    const count = paths.length;
    if (!has('restore') && (await inquire(words(host, 'remove-question', ['Delete {count} item?', 'Delete {count} items?'], { count }), null)) === null) return;
    /** The focus goes to the row after the last of them, else to the one before the first. */
    const all = nodes().map(pathOf);
    const inside = rows.contains(focused());
    const next = all.slice(Math.max(...paths.map((each) => all.indexOf(each))) + 1)[0] ?? all.filter((each) => !paths.includes(each)).at(-1);
    const done = await act('remove', paths, null, (source) => source.remove(paths), (token) => {
      if (has('restore')) undo = { token, paths };
      say(words(host, 'removed-message', ['{count} item deleted.', '{count} items deleted.'], { count }));
    });
    if (done && inside) {
      if (next === undefined) (back.hidden ? search : back).focus();
      else focusOn([next]);
    }
  };
  const restore = async (): Promise<void> => {
    const last = undo;
    if (last !== null && (await act('restore', last.paths, null, (source) => source.restore(last.token)))) focusOn(last.paths);
  };
  const paste = async (): Promise<void> => {
    if (kept === null) return;
    const { paths, cut } = kept;
    const to = open;
    /** Kept until it is done: where the source fails the user need not cut again. Another cut made meanwhile stays. */
    if (cut) {
      const was = kept;
      if ((await move(paths, to)) && kept === was) {
        kept = null;
        draw();
      }
      return;
    }
    const going = paths.filter((each) => !within(each, to));
    if (going.length > 0) await act('copy', going, to, (source) => source.copy(going, to));
  };
  const keep = (paths: string[], cut: boolean): void => {
    kept = { paths, cut };
    draw();
    say(words(host, cut ? 'cut-message' : 'copied-message', cut ? ['{count} item to move.', '{count} items to move.'] : ['{count} item to copy.', '{count} items to copy.'], { count: paths.length }));
  };
  /** Whether it can be done now; null where the source cannot do it at all. */
  const may = (name: Act, paths: readonly string[]): boolean | null => {
    const need = name === 'paste' ? (kept?.cut === false || !has('move') ? 'copy' : 'move') : NEEDS[name];
    if (need !== undefined && !has(need)) return null;
    const few = name === 'open' || name === 'rename' ? paths.length === 1 : name === 'file' || name === 'folder' ? true : name === 'paste' ? kept !== null : paths.length > 0;
    const asked = need === 'create' ? [open] : name === 'paste' ? (kept?.paths ?? []) : paths;
    return few && (name !== 'up' || open !== '') && can(need ?? 'open', asked);
  };
  const run = (name: Act, paths: string[]): void => {
    if (may(name, paths) !== true) return;
    const first = paths[0] as string;
    if (name === 'file' || name === 'folder') void create(name === 'folder');
    else if (name === 'rename') void rename(first);
    else if (name === 'cut' || name === 'copy') keep(paths, name === 'cut');
    else if (name === 'paste') void paste();
    else if (name === 'up') void move(paths, parentOf(open));
    else if (name === 'remove') void remove(paths);
    else if (first.endsWith('/')) void show(first);
    else host.dispatchEvent(new win.CustomEvent('filebrowseropen', { detail: { item: itemsAt(paths)[0] } satisfies FileBrowserOpenDetail, bubbles: true }));
  };

  /**
   * Whether a name is there already is asked once for all of them, and only of what is dropped itself: in a folder it is the folder's name. One that is
   * still on its way counts, and so does the second of two in one drop.
   */
  const upload = async (files: readonly DroppedFile[], to: string): Promise<void> => {
    if (!live || files.length === 0 || !has('upload') || !can('upload', [to])) return;
    const detail = { action: 'upload', paths: [], to, before: null, files: files.map(({ file }) => file) };
    if (!host.dispatchEvent(new win.CustomEvent('beforefilebrowseraction', { detail, bubbles: true, cancelable: true }))) return;
    const topOf = ({ file, folder }: DroppedFile): string => (folder === '' ? file.name : folder.slice(0, folder.indexOf('/')));
    let there: ReadonlySet<string>;
    try {
      const found = await ask(to);
      there = new Set([...found.map((item) => item.name), ...uploads.coming(to)]);
    } catch (error) {
      if (live) fail('upload', error);
      return;
    }
    if (!live) return;
    const seen = new Set<string>();
    const clashing = new Set(
      files.filter((each) => {
        const at = each.folder + each.file.name;
        const twice = seen.has(at);
        seen.add(at);
        return twice || there.has(topOf(each));
      }),
    );
    const count = new Set([...clashing].map(topOf)).size;
    let choice = '';
    if (count > 0) {
      asked.textContent = words(host, 'conflict-question', ['{count} name is there already.', '{count} names are there already.'], { count });
      clash.setAttribute('aria-label', asked.textContent);
      clash.returnValue = '';
      clash.showModal();
      await new Promise((resolve) => clash.addEventListener('close', resolve, { once: true }));
      if (!live) return;
      choice = clash.returnValue;
    }
    uploads.add(choice === '' ? files.filter((each) => !clashing.has(each)) : files, to, (each) => (clashing.has(each) ? (choice as FileConflict) : null));
  };
  /** One drop after the other: each may ask. */
  let drops: Promise<void> = Promise.resolve();
  const brought = async (entries: readonly FileSystemEntry[], files: readonly File[], to: string): Promise<void> => {
    try {
      let missed = 0;
      const dropped = entries.some((entry) => !entry.isFile) ? await filesIn(entries, () => missed++) : files.map((file) => ({ file, folder: '' }));
      /** One that cannot be read loses none of the rest. */
      if (missed > 0 && live) say(words(host, 'unread-message', ['{count} could not be read.', '{count} could not be read.'], { count: missed }));
      const turn = drops.then(() => upload(dropped, to));
      drops = turn.catch(() => {});
      await turn;
    } catch (error) {
      if (live) fail('upload', error);
    }
  };
  picker.addEventListener('click', () => pick.click());
  pick.addEventListener('change', () => {
    const files = [...(pick.files ?? [])];
    /** So that the same file can be picked again. */
    pick.value = '';
    void brought([], files, open);
  });
  /** The folder a drop would go into: a row, or the contents for the open one. */
  let marked: Element | null = null;
  /** Our rows being dragged, from their `dragstart` to their `dragend`. */
  let dragging: readonly string[] | null = null;
  const point = (node: Element | null): void => {
    if (node === marked) return;
    marked?.removeAttribute('data-vera-drop');
    node?.setAttribute('data-vera-drop', '');
    marked = node;
  };
  contents.addEventListener('dragleave', (event) => {
    if (!contents.contains(event.relatedTarget as Node | null)) point(null);
  });
  /** Where nothing takes it the drop is refused, or the browser opens the file and the page is gone. */
  for (const type of ['dragover', 'drop'] as const)
    contents.addEventListener(type, (event) => {
      const data = event.dataTransfer;
      /** Our own rows, onto a folder among them: what every file manager does in one list. Files first: a drag of ours that ended unheard must not keep a file from being taken. */
      if (dragging !== null && data !== null && !data.types.includes('Files')) {
        const node = rowAt(event.target);
        const into = pathOf(node);
        const moving = dragging;
        const takes = node !== null && into.endsWith('/') && can('move', moving) && moving.some((each) => parentOf(each) !== into) && !moving.some((each) => each === into || within(each, into));
        point(takes && type === 'dragover' ? node : null);
        if (!takes) return;
        event.preventDefault();
        if (data !== null) data.dropEffect = 'move';
        if (type === 'drop') void move(moving, into);
        return;
      }
      if (data === null || !data.types.includes('Files')) return;
      event.preventDefault();
      const node = rowAt(event.target);
      const into = pathOf(node).endsWith('/') ? pathOf(node) : open;
      const taken = has('upload') && can('upload', [into]);
      data.dropEffect = taken ? 'copy' : 'none';
      point(taken && type === 'dragover' ? (into === open ? contents : node) : null);
      if (!taken || type === 'dragover') return;
      const entries = [...data.items].map((item) => (item.kind === 'file' ? item.webkitGetAsEntry() : null)).filter((entry) => entry !== null);
      void brought(entries, [...data.files], into);
    });
  tree.addEventListener('treefiles', (event) => {
    const { files, entries, to } = (event as CustomEvent<{ files: File[]; entries: FileSystemEntry[]; to: Element | null }>).detail;
    void brought(entries, files, pathOf(to));
  });

  /** What the user does. A right-click on a row that is not chosen chooses it alone, as a file manager does. */
  const rowAt = (target: EventTarget | null): HTMLElement | null => nodes().find((node) => node.contains(target as Node)) ?? null;
  rows.addEventListener('contextmenu', ({ target }) => {
    const node = rowAt(target);
    if (node?.getAttribute('aria-selected') === 'false') node.click();
  });
  actions.addEventListener('beforetoggle', (event) => {
    if ((event as ToggleEvent).newState !== 'open') return;
    const paths = chosen();
    for (const [name, node] of entries) {
      const now = may(name, paths);
      node.hidden = now === null;
      if (now === false) node.setAttribute('aria-disabled', 'true');
      else node.removeAttribute('aria-disabled');
    }
  });
  /** A task later: the menu gives the focus back as it closes. */
  menu.addEventListener('menuaction', (event) => {
    const { value } = (event as CustomEvent<{ value: string }>).detail;
    win.setTimeout(() => {
      if (live) run(value as Act, chosen());
    }, 0);
  });
  sorter.addEventListener('menuaction', (event) => {
    const { value } = (event as CustomEvent<{ value: string }>).detail;
    const { by, down } = order();
    write('sort', value === by && !down ? `-${value}` : value);
  });
  layout.addEventListener('click', () => write('layout', asks.layout === 'grid' ? 'list' : 'grid'));
  search.addEventListener('input', draw);
  rows.addEventListener('dblclick', ({ target }) => {
    const node = rowAt(target);
    if (node !== null) run('open', [pathOf(node)]);
  });
  list.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.shiftKey) return;
    const node = nodes().find((each) => each === event.target);
    const key = event.key.toLowerCase();
    if (key === 'escape' && kept !== null) {
      event.preventDefault();
      kept = null;
      draw();
      say('');
      return;
    }
    const held = event.ctrlKey || event.metaKey;
    if (held && key === 'z' && undo !== null) {
      event.preventDefault();
      void restore();
      return;
    }
    const keys: Record<string, Act> = held ? { c: 'copy', x: 'cut', v: 'paste' } : { enter: 'open', f2: 'rename', delete: 'remove' };
    const name = Object.hasOwn(keys, key) ? keys[key] : undefined;
    if (name === undefined || (node === undefined && name !== 'paste')) return;
    /** Text that is selected is the clipboard's. */
    if (held && name !== 'paste' && win.getSelection()?.isCollapsed === false) return;
    const all = chosen();
    const paths = node !== undefined && (name === 'open' || name === 'rename' || all.length === 0) ? [pathOf(node)] : all;
    if (may(name, paths) !== true) return;
    event.preventDefault();
    run(name, paths);
  });
  rows.addEventListener('dragstart', (event) => {
    const node = rowAt(event.target);
    if (node === null || event.dataTransfer === null) return;
    const all = chosen();
    const paths = all.includes(pathOf(node)) ? all : [pathOf(node)];
    if (!can('move', paths)) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData('text/plain', paths.join('\n'));
    event.dataTransfer.effectAllowed = 'move';
    tree.takeDrag?.(event, paths, (to) => pathOf(to) !== open && !paths.some((each) => within(each, pathOf(to))));
    dragging = paths;
    /** No pointer moves during a drag: the first that does is after it, where the row dragged was taken out and its `dragend` went to nobody. */
    win.addEventListener('pointermove', dropped, { capture: true, once: true });
  });
  const dropped = (): void => {
    dragging = null;
    point(null);
  };
  rows.addEventListener('dragend', dropped);
  tree.addEventListener('treedrop', (event) => {
    const { data, to } = (event as CustomEvent<{ data: string[]; to: Element | null }>).detail;
    void move(data, pathOf(to));
  });
  /** Canceled: the tree would move or name its own items, and no file. */
  tree.addEventListener('beforetreemove', (event) => {
    event.preventDefault();
    const { items: moving, to } = (event as CustomEvent<{ items: Element[]; to: Element | null }>).detail;
    const paths = moving.map(pathOf);
    if (can('move', paths)) void move(paths, pathOf(to));
  });
  tree.addEventListener('beforetreerename', (event) => {
    event.preventDefault();
    const { item, name } = (event as CustomEvent<{ item: Element; name: string }>).detail;
    const at = pathOf(item);
    if (!isName(name)) say(field.title);
    else if (can('rename', [at])) void act('rename', [at], null, (source) => source.rename(at, name));
  });
  tree.addEventListener('treeselect', (event) => {
    const [item] = (event as CustomEvent<{ items: Element[] }>).detail.items;
    if (item !== undefined) void show(pathOf(item));
  });
  tree.addEventListener('treeload', (event) => void fill(pathOf((event as CustomEvent<{ item: Element }>).detail.item), true));
  path.addEventListener('click', (event) => {
    const link = (event.target as Element).closest('a');
    if (link === null) return;
    event.preventDefault();
    void show(pathOf(link));
  });
  back.addEventListener('click', () => void restore());
  close.addEventListener('click', () => {
    undo = null;
    say('');
    (rows.querySelector<HTMLElement>('[tabindex="0"]') ?? search).focus();
  });

  return {
    /** The acts under way are not waited for: one of them may be waiting for this. */
    refresh: async () => {
      const shown = wanted ?? open;
      /** Every one that is not closed: a folder with no folder in it says neither, and may have one now. */
      for (const folder of ['', ...branches().filter((item) => item.getAttribute('aria-expanded') !== 'false').map(pathOf)]) if (live && folder !== shown) await fill(folder);
      if (live) await show(wanted ?? open);
    },
    follow: (asked) => {
      asks = asked;
      tree.toggleAttribute('movable', has('move'));
      tree.toggleAttribute('renamable', has('rename'));
      tree.toggleAttribute('accepts-files', has('upload'));
      picker.hidden = !has('upload');
      /** Only now, so that the tree is served once, with what it may do. */
      if (body.parentNode === null) host.append(body, dialog, clash);
      const folder = asked.path;
      /** The first source loads; a later object is only used from then on, since a framework may make one at each render. */
      if (has('list') && (!given || folder !== handled)) {
        given = true;
        handled = folder;
        void show(folder);
      } else draw();
    },
    release: () => {
      live = false;
      loading?.abort();
      uploads.release();
      for (const each of [dialog, clash]) if (each.open) each.close();
      for (const each of [body, dialog, clash]) each.remove();
    },
  };
};

/** No render: what it shows is made once. One effect makes it, another follows the source and the attributes. */
export const setup = (host: FileBrowserHost) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const view = host.ownerDocument.defaultView;
      if (view === null) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      adopt(host.getRootNode() as Document | ShadowRoot);
      host.setAttribute(MARK, '');
      const served = serve(host);
      (host as Marked)[SERVED] = served;
      const timer = __DEV__
        ? view.setTimeout(() => {
            if (typeof host.source?.list !== 'function') console.warn(diagnostic('file-browser', `<${host.localName}>`, 'file-browser-source', __DEV__ && PROSE['file-browser-source']()));
          }, 1000)
        : 0;
      return () => {
        if (__DEV__) view.clearTimeout(timer);
        served.release();
        delete (host as Marked)[SERVED];
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  effect(
    () => {
      /** Handed over, so that a change of any of them runs this again: a read whose value goes nowhere is taken out of the production build. The source is read in there. */
      const { path, layout, sort } = host;
      (host as Marked)[SERVED]?.follow({ path: path ?? '', layout, sort });
    },
    { timing: 'layout' },
  );
  return undefined;
};
