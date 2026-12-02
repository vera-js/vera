/**
 * **<vera-file-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="file">` stays the control, the keyboard's and the screen reader's way in, and the form
 * participant: its `files` are the one truth, and the list only shows them. A drop and a remove write `input.files`
 * through a `DataTransfer` and fire `input` and `change`, as the platform's own pick does, because setting `files` fires
 * nothing. Where an engine cannot build a `DataTransfer` there is no drop zone and no remove button, and the input is as
 * it was.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, labelName, languageOf, ownNodes, ownValidity, words } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { announce } from '@vera-hooks/announce';
import { PROSE } from './diagnostics.js';
import { accepts } from './file-input/accepts.js';
import { filesUnder } from './file-input/folders.js';
import { LOOK, SHEET } from './file-input/sheet.js';
import { formatSize, parseSize } from './file-input/size.js';
import type { FileInputChangeDetail, FileInputDropDetail, FileInputFile, FileInputReason } from './types.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-file-input', ownsChildren: true } as const;

/** A file's row: what it shows, and the preview's URL, which must be given back. */
type Row = {
  key: string;
  file: File;
  li: HTMLLIElement;
  size: HTMLElement;
  reason: HTMLElement;
  remove: HTMLButtonElement;
  image: HTMLImageElement | null;
  url: string;
  /** The engine could not draw it, so it is not tried again. */
  undrawable: boolean;
};

/** Two `File` objects of one file are not promised to be the same object after a round through a `DataTransfer`. */
const keyOf = (file: File): string => JSON.stringify([file.webkitRelativePath, file.name, file.size, file.lastModified]);

const MARK = 'data-vera-file-input';
/** Attributes that change what is shown or allowed. */
const HEARD = ['type', 'disabled', 'multiple', 'accept', 'max-size', 'max-files', 'previews', 'lang'];

const canWrite = (win: Window & typeof globalThis): boolean => {
  try {
    return new win.DataTransfer().items !== undefined;
  } catch {
    return false;
  }
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement, input: HTMLInputElement | null) => {
  const subject = `<${host.localName}>`;
  const size = host.getAttribute('max-size');
  if (input === null) console.warn(diagnostic('file-input', subject, 'file-input-no-input', __DEV__ && PROSE['file-input-no-input']()));
  else if (labelName(input) === '') console.warn(diagnostic('file-input', subject, 'file-input-unnamed', __DEV__ && PROSE['file-input-unnamed']()));
  if (size !== null && parseSize(size) === null) console.warn(diagnostic('file-input', subject, 'file-input-bad-size', __DEV__ && PROSE['file-input-bad-size'](quoted(size))));
};

const serve = (host: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const writes = canWrite(win);
  let input: HTMLInputElement | null = null;
  let setValidity: (message: string) => void = () => {};
  let rows: Row[] = [];
  /** The list the rows are in: the author's, else one made with the first row. */
  let list: Element | null = null;
  let madeList: HTMLElement | null = null;
  /** The author's list we gave a role: the look takes its bullets, and Safari's accessibility tree its role with them. */
  let roled: Element | null = null;
  let refusal: HTMLElement | null = null;
  /** True while our own `input` and `change` are dispatched. */
  let writing = false;
  /** Counts the changes, so a folder still being read when another came is dropped. */
  let turn = 0;

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, part: string): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.setAttribute('data-vera-part', part);
    node.setAttribute(MARK, '');
    return node;
  };

  const unpreview = (row: Row) => {
    row.image?.remove();
    row.image = null;
    if (row.url !== '') win.URL.revokeObjectURL(row.url);
    row.url = '';
  };
  const preview = (row: Row) => {
    const wanted = host.hasAttribute('previews') && row.file.type.startsWith('image/') && !row.undrawable;
    if (!wanted) unpreview(row);
    else if (row.image === null) {
      const image = make('img', 'preview');
      /** The name is beside it. */
      image.alt = '';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        if (row.image !== image) return;
        row.undrawable = true;
        unpreview(row);
      });
      row.image = image;
      image.src = row.url = win.URL.createObjectURL(row.file);
      row.li.prepend(image);
    }
  };

  const makeRow = (file: File, key: string): Row => {
    const li = make('li', 'file');
    /** A file's name is text, and isolated: one written to run right to left cannot reorder the size after it. */
    const name = make('bdi', 'name');
    name.textContent = file.webkitRelativePath || file.name;
    const size = make('span', 'size');
    const reason = make('span', 'reason');
    reason.hidden = true;
    const remove = make('button', 'remove');
    remove.type = 'button';
    remove.hidden = !writes;
    remove.setAttribute('aria-label', words(host, 'remove-label', 'Remove {name}', { name: file.name }));
    li.append(name, size, reason, remove);
    return { key, file, li, size, reason, remove, image: null, url: '', undrawable: false };
  };

  /** The author's own list, else ours, empty and hidden while there is no file. */
  const place = () => {
    const theirs = ownNodes<HTMLElement>(host, `[data-vera-part="list"]`).find((node) => node !== madeList) ?? null;
    /** The author's one before was swapped, or taken out: it is as they wrote it. */
    if (list !== null && list !== theirs && list !== madeList) {
      list.removeAttribute(MARK);
      roled?.removeAttribute('role');
      roled = null;
    }
    if (theirs === null && madeList === null && rows.length > 0) {
      madeList = make('ul', 'list');
      /** A list with no bullets is no list to Safari's accessibility tree unless it says so. */
      madeList.setAttribute('role', 'list');
      madeList.setAttribute('aria-label', words(host, 'list-label', 'Chosen files'));
      host.append(madeList);
    } else if (theirs !== null) {
      madeList?.remove();
      madeList = null;
      theirs.setAttribute(MARK, '');
      if (!theirs.hasAttribute('role')) {
        theirs.setAttribute('role', 'list');
        roled = theirs;
      }
    }
    list = theirs ?? madeList;
    if (madeList !== null) {
      if (!madeList.isConnected) host.append(madeList);
      madeList.hidden = rows.length === 0;
    }
    /** Only a row out of its place is moved: a moved node loses focus. */
    for (let i = rows.length - 1; i >= 0; i--) {
      const next = rows[i + 1]?.li ?? null;
      if (rows[i].li.parentNode !== list || rows[i].li.nextElementSibling !== next) list!.insertBefore(rows[i].li, next);
    }
  };

  /** Each row's fault, and the control's: the message the platform and `<vera-field>` show. */
  const check = (): string => {
    const control = input!;
    const limit = parseSize(host.getAttribute('max-size') ?? '');
    const most = Number(host.getAttribute('max-files') ?? '');
    let first = most > 0 && rows.length > most ? words(host, 'max-files-message', 'Too many files: the most is {max}', { max: most }) : '';
    const language = languageOf(host);
    for (const row of rows) {
      const { name, size } = row.file;
      const shown = formatSize(size, language);
      if (row.size.textContent !== shown) row.size.textContent = shown;
      let fault = '';
      if (!accepts(control.accept, row.file)) fault = words(host, 'type-message', '{name} is not an accepted type', { name });
      else if (limit !== null && size > limit) fault = words(host, 'size-message', '{name} is larger than {max}', { name, max: formatSize(limit, language) });
      if (row.reason.textContent !== fault) row.reason.textContent = fault;
      row.reason.hidden = fault === '';
      row.li.toggleAttribute('data-invalid', fault !== '');
      /** The control's own attribute only: a disabled fieldset disables these buttons itself, and tells nobody when it ends. */
      if (row.remove.disabled !== control.disabled) row.remove.disabled = control.disabled;
      preview(row);
      first ||= fault;
    }
    setValidity(first);
    return first;
  };

  /** Brings the list, the validity and the page in step with `input.files`. Safe to call when nothing changed. */
  const refresh = (reason: FileInputReason) => {
    const files = [...(input?.files ?? [])];
    const before = new Map<string, Row[]>();
    for (const row of rows) before.set(row.key, [...(before.get(row.key) ?? []), row]);
    const added: FileInputFile[] = [];
    rows = files.map((file) => {
      const key = keyOf(file);
      const known = before.get(key)?.shift();
      if (known !== undefined) {
        known.file = file;
        return known;
      }
      const row = makeRow(file, key);
      added.push({ file, row: row.li });
      return row;
    });
    const gone = [...before.values()].flat();
    for (const row of gone) {
      unpreview(row);
      row.li.remove();
    }
    place();
    const fault = input === null ? '' : check();
    if (added.length === 0 && gone.length === 0) return;
    turn++;
    if (refusal !== null) refusal.hidden = true;
    const removed = gone.map(({ file, li }) => ({ file, row: li }));
    if (reason === 'pick' || reason === 'drop' || reason === 'remove') {
      const said =
        reason === 'remove' && removed.length === 1
          ? words(host, 'removed-message', '{name} removed', { name: removed[0].file.name })
          : words(host, 'chosen-message', ['{count} file chosen', '{count} files chosen'], { count: rows.length });
      announce(host, fault === '' ? said : `${said}. ${fault}`);
    }
    const detail: FileInputChangeDetail = { added, removed, reason };
    host.dispatchEvent(new win.CustomEvent('fileinputchange', { detail, bubbles: true }));
  };

  /** The list and the validity first, so the page's own listeners read them already in step. */
  const write = (files: readonly File[], reason: FileInputReason) => {
    const control = input!;
    const data = new win.DataTransfer();
    for (const file of files) data.items.add(file);
    control.files = data.files;
    refresh(reason);
    writing = true;
    try {
      control.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
      control.dispatchEvent(new win.Event('change', { bubbles: true }));
    } finally {
      writing = false;
    }
    refresh('script');
  };

  /** With `append`, what was chosen stays and what is new joins it; a file chosen twice is there once. */
  const joined = (files: readonly File[]): File[] => {
    if (!host.hasAttribute('append') || !input!.multiple) return [...files];
    const known = new Set(rows.map((row) => row.key));
    return [...rows.map((row) => row.file), ...files.filter((file) => !known.has(keyOf(file)) && known.add(keyOf(file)))];
  };

  /** A drop that changes nothing says why, in sight and aloud. */
  const refuse = (text: string) => {
    if (refusal === null) {
      refusal = make('p', 'refusal');
      host.append(refusal);
    }
    refusal.textContent = text;
    refusal.hidden = false;
    announce(host, text);
  };

  const choose = (files: readonly File[]) => {
    if (files.length === 0) return;
    if (files.length > 1 && !input!.multiple && !input!.webkitdirectory) return refuse(words(host, 'one-message', 'Only one file can be chosen'));
    const detail: FileInputDropDetail = { files };
    if (host.dispatchEvent(new win.CustomEvent('beforefileinputdrop', { detail, bubbles: true, cancelable: true }))) write(joined(files), 'drop');
  };

  const onPick = (event: Event) => {
    if (event.target !== input || writing) return;
    /** On `input`, before any listener of the page on the control: `change` finds the files already joined. */
    if (event.type === 'input' && event.isTrusted && writes && host.hasAttribute('append') && input!.multiple && rows.length > 0) {
      const data = new win.DataTransfer();
      for (const file of joined([...(input!.files ?? [])])) data.items.add(file);
      input!.files = data.files;
    }
    refresh('pick');
  };

  const onClick = (event: MouseEvent) => {
    /** The path, not the target: a press can land on what the page put in the button, in a shadow root too. */
    const path = event.composedPath();
    const at = rows.findIndex((row) => path.includes(row.remove));
    if (at === -1 || event.defaultPrevented || input!.matches(':disabled')) return;
    const { file, li } = rows[at];
    const detail: FileInputFile = { file, row: li };
    if (!host.dispatchEvent(new win.CustomEvent('beforefileinputremove', { detail, bubbles: true, cancelable: true }))) return;
    /** Before the button goes, so focus never falls to the page. */
    (rows[at + 1]?.remove ?? rows[at - 1]?.remove ?? input!).focus();
    write(
      rows.filter((row) => row.li !== li).map((row) => row.file),
      'remove',
    );
  };

  /**
   * A drag of files nobody inside has taken. The input's own drop is left to the engine when it takes folders: only the
   * engine can keep each file's path in its folder.
   */
  const ours = (event: DragEvent): boolean =>
    writes && input !== null && !event.defaultPrevented && event.dataTransfer !== null && [...event.dataTransfer.types].includes('Files') && !(input.webkitdirectory && event.target === input);
  /**
   * Where the drag last entered. Entering a child fires its `dragenter` before the old one's `dragleave`, so a leave from
   * anywhere but the last place entered is a move inside, and the zone does not flicker.
   */
  let over: EventTarget | null = null;
  const onDragEnter = (event: DragEvent) => {
    over = event.target;
    if (!ours(event)) return host.removeAttribute('data-dragging');
    event.preventDefault();
    host.toggleAttribute('data-dragging', !input!.matches(':disabled'));
  };
  const onDragOver = (event: DragEvent) => {
    if (!ours(event)) return;
    /** Taken when disabled too, with no effect: else the browser opens the file and the page is gone. */
    event.preventDefault();
    event.dataTransfer!.dropEffect = input!.matches(':disabled') ? 'none' : 'copy';
  };
  const onDragLeave = (event: DragEvent) => {
    if (event.target === over) host.removeAttribute('data-dragging');
  };
  const onDrop = (event: DragEvent) => {
    host.removeAttribute('data-dragging');
    if (!ours(event)) return;
    event.preventDefault();
    if (input!.matches(':disabled')) return;
    const data = event.dataTransfer!;
    /** Read now: the drag's data is gone after this event. */
    const files = [...data.files];
    const entries = [...data.items].flatMap((item) => (item.kind === 'file' ? (item.webkitGetAsEntry?.() ?? []) : []));
    if (!entries.some((entry) => entry.isDirectory)) return choose(files);
    if (!input!.webkitdirectory) return refuse(words(host, 'folder-message', 'A folder cannot be dropped here'));
    const mine = ++turn;
    const current = (): boolean => mine === turn && input !== null && !input.matches(':disabled');
    filesUnder(entries).then(
      (found) => {
        if (current()) choose(found);
      },
      () => {
        if (current()) refuse(words(host, 'unread-message', 'The folder could not be read'));
      },
    );
  };

  const release = () => {
    setValidity('');
    setValidity = () => {};
    input?.removeAttribute(MARK);
  };
  const track = () => {
    const found = ownNodes<HTMLInputElement>(host, 'input').find((node) => node.type === 'file') ?? null;
    if (found === input) return place();
    release();
    input = found;
    if (found !== null) {
      setValidity = ownValidity(found);
      found.setAttribute(MARK, '');
    }
    refresh('restore');
  };

  /** A reset reaches the form before the files go: read a task later. */
  let resetting = 0;
  const onReset = (event: Event) => {
    if (input !== null && event.target === input.form) {
      win.clearTimeout(resetting);
      resetting = win.setTimeout(() => refresh('reset'), 0);
    }
  };
  const onPageShow = () => refresh('restore');

  const observer = new win.MutationObserver((records) => {
    track();
    /** A row may hold a component of the page's that changes many times a second: only the host's and the control's count. */
    if (input !== null && records.some((record) => record.type === 'attributes' && (record.target === host || record.target === input))) check();
  });
  const root = host.getRootNode();
  host.setAttribute(`${MARK}-host`, '');
  track();
  observer.observe(host, { childList: true, subtree: true, attributeFilter: HEARD });
  let timer = 0;
  /** Development: a task later, so a framework that appends the input after the host, and a field's label, have run. */
  if (__DEV__) timer = win.setTimeout(() => warn(host, input), 0);
  host.addEventListener('input', onPick, true);
  host.addEventListener('change', onPick, true);
  host.addEventListener('click', onClick);
  host.addEventListener('dragenter', onDragEnter);
  host.addEventListener('dragover', onDragOver);
  host.addEventListener('dragleave', onDragLeave);
  host.addEventListener('drop', onDrop);
  root.addEventListener('reset', onReset);
  win.addEventListener('pageshow', onPageShow);
  return () => {
    turn++;
    win.clearTimeout(resetting);
    observer.disconnect();
    if (__DEV__) win.clearTimeout(timer);
    host.removeEventListener('input', onPick, true);
    host.removeEventListener('change', onPick, true);
    host.removeEventListener('click', onClick);
    host.removeEventListener('dragenter', onDragEnter);
    host.removeEventListener('dragover', onDragOver);
    host.removeEventListener('dragleave', onDragLeave);
    host.removeEventListener('drop', onDrop);
    root.removeEventListener('reset', onReset);
    win.removeEventListener('pageshow', onPageShow);
    for (const row of rows) {
      unpreview(row);
      row.li.remove();
    }
    rows = [];
    release();
    input = null;
    madeList?.remove();
    list?.removeAttribute(MARK);
    roled?.removeAttribute('role');
    refusal?.remove();
    host.removeAttribute('data-dragging');
    host.removeAttribute(`${MARK}-host`);
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      return serve(host);
    },
    { timing: 'layout' },
  );
  return undefined;
};
