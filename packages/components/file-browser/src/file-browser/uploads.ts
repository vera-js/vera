/**
 * **Files going up**: a row each with its name, a bar and Cancel; one that failed stays with Retry. Two at a time. It knows no request and no list: the
 * element gives it the source's method, where a folder is now, and what to do when a folder's last file has come.
 */
import { words } from '@verajs/components-utils';
import type { DroppedFile } from '@verajs/components-utils';

/** What is done where a name is there already. */
export type FileConflict = 'replace' | 'keep';
/** What a source's `upload` is handed beside the file. */
export type FileUploadOptions = { signal: AbortSignal; onprogress: (share: number) => void; conflict: FileConflict | null };
type Send = (file: File, to: string, options: FileUploadOptions) => Promise<unknown>;

/** `base` is the folder the whole drop went to: `to` may be deeper. */
type Going = { file: File; to: string; base: string; conflict: FileConflict | null; row: HTMLElement; bar: HTMLProgressElement; reason: HTMLElement; retry: HTMLElement; abort: AbortController | null };

const AT_ONCE = 2;

export const serveUploads = (
  host: HTMLElement,
  make: (tag: string, attributes?: Record<string, string>, ...children: (Node | string)[]) => HTMLElement,
  /** Read at each start, since the source may be another object by then. */
  send: () => Send | null,
  ended: (folder: string) => void,
  failed: (error: unknown) => void,
  /** Takes the focus when the row that had it was the last. */
  home: HTMLElement,
) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  const rows = make('ul', { 'aria-label': words(host, 'uploads-label', 'Uploads') });
  /** The start and the end are said, and no step between. */
  const status = make('span', { role: 'status' });
  /** "3 of 120", at each end: shown, not said. */
  const total = make('span', { 'data-vera-part': 'upload-total', hidden: '' });
  const box = make('div', { 'data-vera-part': 'uploads' }, status, total, rows);
  let given = 0;
  let settled = 0;
  const count = (): void => {
    total.hidden = given === 0;
    total.textContent = given === 0 ? '' : words(host, 'total-text', '{done} of {count}', { done: settled, count: given });
  };
  let all: Going[] = [];
  /** Those whose turn has not come. A failed one is not among them: it waits for its button. */
  const waiting = new Set<Going>();
  let done = 0;
  let lost = 0;
  const under = (): Going[] => all.filter((each) => each.abort !== null);

  const leave = (going: Going): void => {
    const inside = going.row.contains((host.getRootNode() as Document | ShadowRoot).activeElement);
    const next = (going.row.nextElementSibling ?? going.row.previousElementSibling)?.querySelector<HTMLElement>('button:not([hidden])');
    all = all.filter((each) => each !== going);
    going.row.remove();
    if (inside) (next ?? home).focus();
  };
  const after = (base: string): void => {
    /** Read once, when the last file of the drop has come: not after each, nor after each folder in it, nor for one that failed and waits for its button. */
    if (!all.some((each) => each.base === base && (each.abort !== null || waiting.has(each)))) ended(base);
    settled++;
    next();
    if (under().length > 0) return count();
    given = settled = 0;
    count();
    /** Empty where all were canceled: nothing is uploading any more. */
    status.textContent = [
      ...(done > 0 ? [words(host, 'uploaded-message', ['{count} file uploaded.', '{count} files uploaded.'], { count: done })] : []),
      ...(lost > 0 ? [words(host, 'unuploaded-message', ['{count} file failed.', '{count} files failed.'], { count: lost })] : []),
    ].join(' ');
    done = lost = 0;
  };
  const start = async (going: Going): Promise<void> => {
    const { signal } = (going.abort = new win.AbortController());
    going.retry.hidden = true;
    going.reason.textContent = '';
    going.bar.removeAttribute('value');
    going.bar.hidden = false;
    /** A source that throws at once would go from one file to the next on one stack. */
    await null;
    if (signal.aborted) return;
    try {
      const work = send();
      /** The source is another now, and takes none. */
      if (work === null) {
        going.abort = null;
        leave(going);
        after(going.base);
        return;
      }
      const onprogress = (share: number): void => {
        if (!signal.aborted && Number.isFinite(share)) going.bar.value = share;
      };
      await work(going.file, going.to, { signal, onprogress, conflict: going.conflict });
      if (signal.aborted) return;
      going.abort = null;
      done++;
      leave(going);
    } catch (error) {
      /** Canceled, or the element went: nobody waits for it. */
      if (signal.aborted) return;
      going.abort = null;
      lost++;
      going.bar.hidden = true;
      going.reason.textContent = String((error as Error | null)?.message ?? error);
      going.retry.hidden = false;
      failed(error);
    }
    after(going.base);
  };
  const next = (): void => {
    for (const going of [...waiting]) {
      const now = under();
      if (now.length >= AT_ONCE) return;
      /** Two of one name go one after the other, so the source sees the first. */
      if (!waiting.has(going) || now.some((each) => each.to === going.to && each.file.name === going.file.name)) continue;
      waiting.delete(going);
      void start(going);
    }
  };
  const add = (files: readonly DroppedFile[], to: string, conflictOf: (dropped: DroppedFile) => FileConflict | null): void => {
    for (const dropped of files) {
      const { file, folder } = dropped;
      const name = `${folder}${file.name}`;
      const bar = make('progress', { max: '1', 'aria-label': name }) as HTMLProgressElement;
      const reason = make('span');
      const retry = make('button', { type: 'button', hidden: '', 'aria-label': words(host, 'retry-label', 'Retry {name}', { name }) }, words(host, 'retry-text', 'Retry'));
      const cancel = make('button', { type: 'button', 'aria-label': words(host, 'cancel-label', 'Cancel {name}', { name }) }, '×');
      const row = make('li', {}, make('bdi', {}, name), ' ', bar, ' ', reason, ' ', retry, ' ', cancel);
      const going: Going = { file, to: to + folder, base: to, conflict: conflictOf(dropped), row, bar, reason, retry, abort: null };
      retry.addEventListener('click', () => {
        given++;
        count();
        cancel.focus();
        waiting.add(going);
        next();
      });
      cancel.addEventListener('click', () => {
        const { abort } = going;
        waiting.delete(going);
        going.abort = null;
        leave(going);
        abort?.abort();
        after(going.base);
      });
      all.push(going);
      waiting.add(going);
      rows.append(row);
    }
    given += files.length;
    count();
    if (files.length > 0) status.textContent = words(host, 'uploading-message', ['{count} file is uploading.', '{count} files are uploading.'], { count: files.length });
    next();
  };
  return {
    box,
    add,
    /** A folder that moved takes what has not begun with it; what is under way is the source's to finish. */
    follow: (where: (path: string) => string): void => {
      for (const going of all) {
        going.to = where(going.to);
        going.base = where(going.base);
      }
    },
    /** The names that are on their way into `folder`, which no list shows yet. */
    coming: (folder: string): string[] =>
      all.filter((each) => (each.abort !== null || waiting.has(each)) && each.to.startsWith(folder)).map((each) => `${each.to}${each.file.name}`.slice(folder.length).split('/')[0] as string),
    release: (): void => {
      waiting.clear();
      for (const going of all) going.abort?.abort();
      all = [];
    },
  };
};
