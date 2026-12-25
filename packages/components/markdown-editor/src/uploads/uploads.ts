/**
 * **Files into the text, for a plugin of <vera-markdown-editor>**: where a file was pasted or dropped, a line in the text says that it is on its way, and its
 * address takes that place when the page's `upload` has it. What is on its way is drawn and never written, so the form holds no sign of it.
 *
 * A place follows its text, and people write on meanwhile. Each file is its own undo step and its own `input`, and moves nobody's caret.
 */
import { isolateHistory } from '@codemirror/commands';
import { Facet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import type { ViewUpdate } from '@codemirror/view';
import { ACCENT, BORDER, BORDER_CONTROL, DANGER, FG_MUTED, FOCUS, RADIUS, words } from '@verajs/components-utils';
import type { MarkdownFilesDetail, MarkdownPlugin } from '../types.js';
import { shownAs, written } from '../markdown-editor/address.js';
import { controlsOf, hostOf, liveIn } from '../markdown-editor/host-of.js';

/** How `uploads()` sends a file and writes it down. */
export type UploadOptions = {
  /** Sends a file, and answers its address. `signal` says that it is not wanted any more; `onprogress` takes a share from 0 to 1. */
  upload: (file: File, options: { signal: AbortSignal; onprogress: (share: number) => void }) => Promise<string>;
  /** Which files are taken. The rest are the page's, by `beforefiles`, or nobody's. Default: all. */
  takes?: ((file: File) => boolean) | undefined;
  /** What is written for a file. Default: a picture for an image, and a link for the rest. */
  write?: ((file: File, address: string) => string) | undefined;
};
/** A file that is on its way, or could not be sent. */
export type Upload = { file: File; failed: boolean };
/** `uploadschange`: how many are on their way, and how many could not be sent and still say so. */
export type UploadsChangeDetail = { waiting: number; failed: number };

declare global {
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    uploadschange: CustomEvent<UploadsChangeDetail>;
  }
}

/** Its share is drawn as it comes, with no transaction for each. */
type Sent = { file: File; share: number | undefined; bar: HTMLProgressElement | null; stop: AbortController | null };
type Placed = { sent: Sent; at: number; failed: boolean };

/** By attribute on the element, with `upload-` before it. */
const WORDS = { label: 'Uploading {name}', 'done-label': 'Uploaded {name}', 'failed-label': 'Could not upload {name}', 'cancel-label': 'Cancel', 'retry-label': 'Try again' } as const;
const wordOf = (view: EditorView, name: keyof typeof WORDS, file: string): string => words(hostOf(view) ?? view.dom, `${controlsOf(hostOf(view))?.prefix ?? ''}upload-${name}`, WORDS[name], { name: file });

const added = StateEffect.define<{ sent: readonly Sent[]; at: number }>();
const turned = StateEffect.define<{ sent: Sent; failed: boolean }>();
const removed = StateEffect.define<Sent>();

const defaultWrite = (file: File, address: string): string => {
  const isImage = file.type.startsWith('image/');
  return `${isImage ? '!' : ''}[${shownAs(isImage ? file.name.replace(/\.\w+$/, '') : file.name)}](${written(address)})`;
};

/** What the page gave. */
const OPTIONS = Facet.define<UploadOptions, UploadOptions | undefined>({ combine: ([options]) => options });
const spoken = (view: EditorView, name: keyof typeof WORDS, all: readonly Sent[]) => EditorView.announce.of(all.map(({ file }) => wordOf(view, name, file.name)).join('. '));

const PLACES = StateField.define<readonly Placed[]>({
  create: () => [],
  update(places, { changes, docChanged, effects }) {
    const done = effects.find((effect) => effect.is(removed))?.value;
    let next = places;
    if (docChanged && places.length > 0) {
      /** What comes at a place of several stands behind those before it and in front of those after it. */
      const index = places.findIndex(({ sent }) => sent === done);
      next = places.map((each, i) => ({ ...each, at: changes.mapPos(each.at, index >= 0 && i > index ? 1 : -1) }));
    }
    if (done !== undefined) next = next.filter(({ sent }) => sent !== done);
    for (const effect of effects) {
      if (effect.is(turned)) next = next.map((each) => (each.sent === effect.value.sent ? { ...each, failed: effect.value.failed } : each));
      else if (effect.is(added)) next = [...next, ...effect.value.sent.map((sent) => ({ sent, at: effect.value.at, failed: false }))];
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field, (places) => Decoration.set(places.map(({ sent, at, failed }) => Decoration.widget({ widget: new Line(sent, failed), side: -1 }).range(at)), true)),
});

const SENDER = ViewPlugin.define((view) => {
  const { upload, takes = () => true, write = defaultWrite } = view.state.facet(OPTIONS)!;
  let host: HTMLElement | null = null;
  let isGone = false;
  let told = '0 0';

  const placeOf = (sent: Sent): Placed | undefined => view.state.field(PLACES).find((each) => each.sent === sent);
  const put = (sent: Sent, address: string): boolean => {
    const { state } = view;
    const place = placeOf(sent);
    if (place === undefined || state.readOnly || address === '') return false;
    const { at } = place;
    const line = state.doc.lineAt(at);
    const insert = write(sent.file, address);
    /** Two pictures dropped together stand apart; a space, since a line break would end a table's row. */
    const before = /\S$/.test(line.text.slice(0, at - line.from)) ? ' ' : '';
    const after = /^\S/.test(line.text.slice(at - line.from)) ? ' ' : '';
    const changes = state.changes({ from: at, insert: before + insert + after });
    /** A limit of the textarea's may refuse it: then it is not in the text, and says so. */
    const change = state.update({
      changes,
      /** A caret at the place goes on behind what came. */
      selection: state.selection.map(changes, 1),
      effects: [removed.of(sent), spoken(view, 'done-label', [sent])],
      annotations: isolateHistory.of('full'),
      userEvent: 'input.upload',
    });
    if (!change.docChanged) return false;
    view.dispatch(change);
    return true;
  };
  const fail = (sent: Sent): void => view.dispatch({ effects: [turned.of({ sent, failed: true }), spoken(view, 'failed-label', [sent])] });
  const send = (sent: Sent): void => {
    const win = view.dom.ownerDocument.defaultView as Window & typeof globalThis;
    const stop = (sent.stop = new win.AbortController());
    const { signal } = stop;
    const onprogress = (share: number): void => {
      if (signal.aborted) return;
      sent.share = share;
      if (sent.bar !== null) sent.bar.value = share;
    };
    void new Promise<string>((resolve) => resolve(upload(sent.file, { signal, onprogress })))
      .then(
        async (address) => {
          /** A change from outside would end a composition. */
          while (view.composing && !signal.aborted) await new Promise((resolve) => setTimeout(resolve, 100));
          if (signal.aborted) return;
          let isIn = false;
          try {
            isIn = put(sent, address);
          } finally {
            /** Where `write` throws it says so too, and the error goes on to the console: `upload` knows of its own, and this one nobody would. */
            if (!isIn) fail(sent);
          }
        },
        () => signal.aborted || fail(sent),
      );
  };
  const add = (files: readonly File[], at: number): boolean => {
    const sent = files.filter(takes).map((file): Sent => ({ file, share: undefined, bar: null, stop: null }));
    if (sent.length === 0 || view.state.readOnly) return false;
    view.dispatch({ effects: [added.of({ sent, at: Math.max(0, Math.min(at, view.state.doc.length)) }), spoken(view, 'label', sent)] });
    for (const each of sent) send(each);
    return true;
  };
  /** One the page took is the page's. A picture beside words is a picture of them, as Excel and Word copy it: the words are pasted. */
  const onFiles = (event: Event): void => {
    const { files, at, text } = (event as CustomEvent<MarkdownFilesDetail>).detail;
    if (event.target === host && !event.defaultPrevented && text === '' && add(files, at)) event.preventDefault();
  };
  /** The view is made before it is put in the page. */
  queueMicrotask(() => {
    if (isGone) return;
    host = hostOf(view);
    host?.addEventListener('beforefiles', onFiles);
  });
  return {
    add,
    send,
    update: ({ state, startState }: ViewUpdate): void => {
      const places = state.field(PLACES);
      if (places === startState.field(PLACES)) return;
      const lost = places.filter((each) => each.failed).length;
      const now = `${places.length - lost} ${lost}`;
      if (now === told) return;
      told = now;
      /** Not in the update, where a page's listener could not write in the text. */
      const detail: UploadsChangeDetail = { waiting: places.length - lost, failed: lost };
      queueMicrotask(() => host?.dispatchEvent(new (host.ownerDocument.defaultView as Window & typeof globalThis).CustomEvent('uploadschange', { detail, bubbles: true })));
    },
    destroy: (): void => {
      isGone = true;
      host?.removeEventListener('beforefiles', onFiles);
      for (const { sent } of view.state.field(PLACES)) sent.stop?.abort();
    },
  };
});

const giveUp = (view: EditorView, sent: Sent): void => {
  sent.stop?.abort();
  view.focus();
  view.dispatch({ effects: removed.of(sent) });
};

class Line extends WidgetType {
  readonly sent: Sent;
  readonly failed: boolean;
  constructor(sent: Sent, failed: boolean) {
    super();
    this.sent = sent;
    this.failed = failed;
  }
  override eq(other: Line): boolean {
    return other.sent === this.sent && other.failed === this.failed;
  }
  override toDOM(view: EditorView): HTMLElement {
    const { sent, failed } = this;
    const { name } = sent.file;
    const doc = view.dom.ownerDocument;
    const box = doc.createElement('span');
    box.setAttribute('data-vera-part', 'upload');
    box.setAttribute('data-state', failed ? 'failed' : 'waiting');
    const text = wordOf(view, failed ? 'failed-label' : 'label', name);
    box.appendChild(doc.createElement('span')).textContent = text;
    if (!failed) {
      const bar = (sent.bar = box.appendChild(doc.createElement('progress')));
      bar.setAttribute('aria-label', text);
      if (sent.share !== undefined) bar.value = sent.share;
    }
    const button = (label: string, press: () => void): void => {
      const node = box.appendChild(doc.createElement('button'));
      node.type = 'button';
      node.textContent = label;
      node.setAttribute('aria-label', `${label} ${name}`);
      node.addEventListener('click', press);
    };
    if (failed)
      button(wordOf(view, 'retry-label', name), () => {
        view.focus();
        sent.share = undefined;
        view.dispatch({ effects: [turned.of({ sent, failed: false }), spoken(view, 'label', [sent])] });
        view.plugin(SENDER)?.send(sent);
      });
    button(wordOf(view, 'cancel-label', name), () => giveUp(view, sent));
    return box;
  }
}

const LOOK = EditorView.theme({
  '[data-vera-part=upload]': { display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', padding: '0 6px', color: FG_MUTED, border: `1px solid ${BORDER}`, borderRadius: RADIUS },
  '[data-vera-part=upload][data-state=failed]': { color: DANGER },
  '[data-vera-part=upload] progress': { inlineSize: '6em', accentColor: ACCENT },
  '[data-vera-part=upload] button': { font: 'inherit', minHeight: '24px', color: 'inherit', background: 'none', border: `1px solid ${BORDER_CONTROL}`, borderRadius: RADIUS },
  '[data-vera-part=upload] button:focus-visible': { outline: `2px solid ${FOCUS}`, outlineOffset: '1px' },
});

/** `editor.plugins = [uploads({ upload: async (file) => (await save(file)).url })]`. */
export const uploads = (options: UploadOptions): MarkdownPlugin & Required<Pick<MarkdownPlugin, 'extensions'>> => ({
  name: 'uploads',
  extensions: () => [OPTIONS.of(options), PLACES, SENDER, LOOK],
});

/** Sends files the page has, from an `<input type="file">`, to the caret or to a place in the text. False where the live editor is not there, or takes none. */
export const uploadFiles = (editor: Element, files: Iterable<File>, at?: number): boolean => {
  const live = liveIn(editor);
  if (live === null) return false;
  live.adopt();
  return live.view.plugin(SENDER)?.add([...files], live.inside(at, live.state.to)) ?? false;
};
/** The files that are not in the text yet: before a form is sent, say. */
export const uploadsOf = (editor: Element): Upload[] => liveIn(editor)?.view.state.field(PLACES, false)?.map(({ sent: { file }, failed }) => ({ file, failed })) ?? [];
