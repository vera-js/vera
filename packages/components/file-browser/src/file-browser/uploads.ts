/**
 * **Files going up**: a row each with its name, a bar and Cancel; one that failed stays with Retry. Two at a time. It knows no request and no list: the
 * element gives it the source's method, where a folder is now, and what to do when a folder's last file has come.
 */
import { words } from '@verajs/components-utils';
import type { DroppedFile } from '@verajs/components-utils';

/** What is done where a name is there already. */
export type FileConflict = 'replace' | 'keep';
export type FileUploadOptions = { signal: AbortSignal; onprogress: (share: number) => void; conflict: FileConflict | null };
export type Send = (file: File, to: string, options: FileUploadOptions) => Promise<unknown>;

type Going = { file: File; to: string; conflict: FileConflict | null; row: HTMLElement; bar: HTMLProgressElement; reason: HTMLElement; retry: HTMLElement; abort: AbortController | null };

const AT_ONCE = 2;

export const serveUploads = (
  host: HTMLElement,
  make: (tag: string, attributes?: Record<string, string>, ...children: (Node | string)[]) => HTMLElement,
  /** Read at each start, since the source may be another object by then. */
  send: () => Send | null,
  ended: (folder: string) => void,
  failed: (error: unknown) => void,
) => {
  const win = host.ownerDocument.defaultView as Window & typeof globalThis;
  const rows = make('ul', { 'aria-label': words(host, 'uploads-label', 'Uploads') });
  /** The start and the end are said, and no step between. */
  const status = make('span', { role: 'status' });
  const box = make('div', { 'data-vera-part': 'uploads' }, status, rows);
  let all: Going[] = [];
  /** Those whose turn has not come. A failed one is not among them: it waits for its button. */
  const waiting = new Set<Going>();
  let done = 0;
  let lost = 0;

  const leave = (going: Going): void => {
    const inside = going.row.contains(host.ownerDocument.activeElement);
    const next = (going.row.nextElementSibling ?? going.row.previousElementSibling)?.querySelector<HTMLElement>('button:not([hidden])');
    all = all.filter((each) => each !== going);
    going.row.remove();
    if (inside) next?.focus();
  };
  const after = (to: string): void => {
    /** Read once, when its last file has come: not after each, and not for one that failed and waits for its button. */
    if (!all.some((each) => each.to === to && (each.abort !== null || waiting.has(each)))) ended(to);
    next();
    if (all.some((each) => each.abort !== null) || done + lost === 0) return;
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
    try {
      const work = send();
      /** The source is another now, and takes none. */
      if (work === null) {
        going.abort = null;
        leave(going);
        next();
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
    after(going.to);
  };
  const next = (): void => {
    for (const going of waiting) {
      if (all.filter((each) => each.abort !== null).length >= AT_ONCE) return;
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
      const going: Going = { file, to: to + folder, conflict: conflictOf(dropped), row, bar, reason, retry, abort: null };
      retry.addEventListener('click', () => {
        cancel.focus();
        waiting.add(going);
        next();
      });
      cancel.addEventListener('click', () => {
        const under = going.abort;
        waiting.delete(going);
        going.abort = null;
        leave(going);
        if (under === null) return;
        under.abort();
        after(going.to);
      });
      all.push(going);
      waiting.add(going);
      rows.append(row);
    }
    if (files.length > 0) status.textContent = words(host, 'uploading-message', ['{count} file is uploading.', '{count} files are uploading.'], { count: files.length });
    next();
  };
  return {
    box,
    add,
    /** A folder that moved takes what has not begun with it; what is under way is the source's to finish. */
    follow: (where: (path: string) => string): void => {
      for (const going of all) going.to = where(going.to);
    },
    release: (): void => {
      waiting.clear();
      for (const going of all) going.abort?.abort();
      all = [];
    },
  };
};
