/**
 * **The one editor**: a field of the grid's own laid over the open cell, outside the `<table>`, so the page's renderer never meets it. It writes
 * nothing into the table: what was typed is told by an event, and the page renders its data.
 */
import { announce } from '@verajs/hooks/announce';
import { flatText, nextId } from '@verajs/components-utils';
import { headerOf, valueOf } from './cells.js';
import type { Cell, Data } from './cells.js';
import type { DataGridEditDetail } from '../types.js';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export type Editor = {
  /** The open cell, or null. */
  cell: () => Cell | null;
  field: () => Field | null;
  /** Opens `cell`, unless the page cancels, with `typed` in place of its value where given. Whatever was open is closed by the caller first. */
  open: (cell: Cell, typed?: string) => boolean;
  /** Whether what was typed is valid; what is wrong is shown and said. */
  check: () => boolean;
  /** Keeps what was typed and closes; false where it is not valid, and then it stays open. */
  keep: () => boolean;
  /** Closes and keeps nothing. With a reason the page is told what was typed. */
  drop: (reason?: 'removed' | 'left' | 'disconnected') => void;
  /** The page rendered the open row anew: the edit goes on in `cell`. */
  move: (cell: Cell) => void;
  release: () => void;
};

/** The input types whose value is one text. A checkbox's or a file's is not. */
export const TYPES = /^(?:text|number|date|time|datetime-local|month|week|email|tel|url|search)$/;

/** The fields a typed letter can begin: the others (a date, a `<select>`) open with the cell's value. */
const WRITES = /^(?:text|search|tel|url|email|number)$/;
/** What `typed` the field takes: an emptied one any input or textarea, a letter only one of text. */
const takes = (field: Field, typed: string): boolean =>
  field.localName === 'textarea' || (field.localName === 'input' && (typed === '' || WRITES.test((field as HTMLInputElement).type)));
/** Where the caret can be set: other types throw. */
const CARET = /^(?:text|search|tel|url|password)$/;

/** The column's own field (`<template data-vera-part="editor">` in its header), else an input of the type its own `editable` names. */
const fieldFor = (header: Cell, data: Data, doc: Document): Field => {
  const own = header.querySelector<HTMLTemplateElement>('template[data-vera-part="editor"]')?.content.querySelector('input,select,textarea');
  if (own != null) return doc.importNode(own, true) as Field;
  const field = doc.createElement('input');
  const type = header.getAttribute(`${data}editable`) ?? '';
  field.type = TYPES.test(type) ? type : 'text';
  if (field.type === 'number') field.step = 'any';
  return field;
};

/** `put` places the box in the page, outside the table. */
export const createEditor = (host: HTMLElement, table: HTMLTableElement, data: Data, put: (box: HTMLElement) => void): Editor => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  let open: { cell: Cell; box: HTMLElement; field: Field; message: HTMLElement; detail: DataGridEditDetail } | null = null;

  const fire = <K extends 'beforecelledit' | 'celledit' | 'celleditcancel'>(type: K, detail: GlobalEventHandlersEventMap[K]['detail'], cancelable = false): boolean => host.dispatchEvent(new win.CustomEvent(type, { detail, bubbles: true, cancelable }));

  /** Over its cell, whatever the box is placed against: from where it stands at 0, 0. */
  const place = (): void => {
    if (open === null) return;
    /** A table that is its own host is told by its size alone that it left the page, and the box is beside it. */
    if (!table.isConnected) return editor.drop('disconnected');
    const { box, cell } = open;
    box.style.left = box.style.top = '0';
    const from = box.getBoundingClientRect();
    const to = cell.getBoundingClientRect();
    box.style.left = `${to.left - from.left}px`;
    box.style.top = `${to.top - from.top}px`;
    box.style.width = `${to.width}px`;
    box.style.height = `${to.height}px`;
  };
  const tell = (text: string): void => {
    if (open === null) return;
    open.message.textContent = text;
    open.message.hidden = text === '';
    if (text === '') open.field.removeAttribute('aria-invalid');
    else open.field.setAttribute('aria-invalid', 'true');
  };
  const check = (): boolean => {
    if (open === null || open.field.checkValidity()) return true;
    tell(open.field.validationMessage);
    announce(host, open.field.validationMessage);
    return false;
  };
  const onInput = (): void => {
    if (open !== null && open.field.hasAttribute('aria-invalid') && open.field.validity.valid) tell('');
  };
  /** First nothing is open: the box's removal takes focus, and the listeners of that ask. */
  const close = (): void => {
    const was = open;
    open = null;
    was?.box.remove();
    watch?.disconnect();
    doc.removeEventListener('scroll', place, true);
    win.removeEventListener('resize', place);
  };
  const watch = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(place) : null;

  const editor: Editor = {
    cell: () => open?.cell ?? null,
    field: () => open?.field ?? null,
    open: (cell, typed) => {
      const row = cell.parentElement as HTMLTableRowElement;
      const header = headerOf(table, cell);
      if (header === null) return false;
      const value = valueOf(cell, data);
      const field = fieldFor(header, data, doc);
      const writes = typed !== undefined && takes(field, typed);
      const detail: DataGridEditDetail = { key: row.getAttribute(`${data}key`), column: header.getAttribute(`${data}key`), cell, before: value, value: writes ? typed : value };
      if (!fire('beforecelledit', detail, true)) return false;
      cell.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      const box = doc.createElement('div');
      box.setAttribute('data-vera-part', 'editor');
      box.setAttribute('data-vera-data-grid', '');
      const message = doc.createElement('span');
      message.setAttribute('data-vera-part', 'message');
      message.hidden = true;
      message.id = nextId('vu');
      field.setAttribute('aria-describedby', message.id);
      const named = row.querySelector(':scope>th');
      if (!field.hasAttribute('aria-label'))
        field.setAttribute('aria-label', [header, named === cell ? null : named].flatMap((each) => (each === null ? [] : [flatText(each.textContent ?? '')])).join(', '));
      box.append(field, message);
      /** No form owner: an invalid value left open must not block a form around the grid. */
      field.setAttribute('form', '');
      field.value = writes ? typed : value;
      field.addEventListener('input', onInput);
      put(box);
      open = { cell, box, field, message, detail };
      place();
      doc.addEventListener('scroll', place, true);
      win.addEventListener('resize', place);
      watch?.observe(table);
      field.focus({ preventScroll: true });
      /** What was typed goes on from its end; a value opened as it was is chosen whole, to be typed over. */
      if (!writes) {
        if (field.localName === 'input') (field as HTMLInputElement).select();
      } else if (field.localName === 'textarea' || CARET.test((field as HTMLInputElement).type)) {
        const end = field.value.length;
        (field as HTMLInputElement).setSelectionRange(end, end);
      }
      return true;
    },
    check,
    keep: () => {
      if (open === null) return true;
      if (!check()) return false;
      const { field, detail } = open;
      const { value } = field;
      const { cell } = open;
      close();
      if (value !== detail.before) fire('celledit', { ...detail, cell, value } satisfies DataGridEditDetail);
      return true;
    },
    drop: (reason) => {
      if (open === null) return;
      const { detail, cell, field } = open;
      const { value } = field;
      close();
      if (reason !== undefined && value !== detail.before) fire('celleditcancel', { ...detail, cell, value, reason });
    },
    move: (cell) => {
      if (open === null) return;
      open.cell = cell;
      place();
    },
    release: close,
  };
  return editor;
};
