/** The types that more than one file of the package uses, or that it gives out. */

/** A folder's path ends in `/`. `date` is an ISO date or instant, `thumbnail` an address. */
export type FileItem = { path: string; name: string; folder: boolean; size?: number; date?: string; thumbnail?: string };

/** What a person may do with files, by the name its source has for it. */
export type FileAction = 'open' | 'create' | 'rename' | 'move' | 'copy' | 'remove' | 'upload';

/** What has another path now. A folder's pair is for all below it too. */
export type FilePairs = readonly (readonly [from: string, to: string])[];

/** The pairs of what has another path, or those with what failed. Nothing where no path changed. */
export type FileAnswer = FilePairs | { moved?: FilePairs; failed?: readonly { path: string; message: string }[] } | null | undefined | void;

/** What is done where a name is there already. */
export type FileConflict = 'replace' | 'keep';

/** What a source's `upload` is handed beside the file. */
export type FileUploadOptions = { signal: AbortSignal; onprogress: (share: number) => void; conflict: FileConflict | null };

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
export interface FileBrowserHost extends HTMLElement { source: FileSource | null; path: string | null; layout: string | null; sort: string | null; refresh(): Promise<void> }

/** `filebrowsererror`: the act that failed (`list` for a folder that would not open) and what it failed with. */
export type FileBrowserErrorDetail = { action: string; error: unknown };

/** `filebrowseropen`: the file a press or Enter opened. */
export type FileBrowserOpenDetail = { item: FileItem };

/** `filebrowserpath`: the folder now shown. */
export type FileBrowserPathDetail = { path: string };

/** `before` is always null: a place between two items is a later version's. `files` is an upload's, and empty in every other act. */
export type FileBrowserActionDetail = { action: Exclude<FileAction, 'open'>; paths: string[]; to: string | null; before: null; files: File[] };
