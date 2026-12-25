/**
 * **A menu at the caret, for a plugin of <vera-markdown-editor>**, opened by signs the page names: `/` for blocks, `:` for emoji, `@` for people, `[[`
 * for pages. The page gives the items; the list, the keys, the place and the writing are here. It is no part of `./suggestions`, which is about changes to
 * the text that somebody suggests.
 *
 * Focus and the caret stay in the text. A choice is one change by the live editor's own `apply`: one undo step, and one `input` for the form.
 */
import { Prec, StateEffect, StateField } from '@codemirror/state';
import type { EditorState, Extension } from '@codemirror/state';
import { EditorView, repositionTooltips, showTooltip, ViewPlugin } from '@codemirror/view';
import type { Tooltip, TooltipView } from '@codemirror/view';
import { adoptOwnSheet, asHeld, composing, languageOf, nextId, optionNode, revealIn, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { MarkdownChange, MarkdownFormatDetail, MarkdownPlugin } from '../types.js';
import { controlsOf, hostOf, liveIn } from '../markdown-editor/host-of.js';
import { endOf } from '../markdown-editor/lines.js';
import { LOOK, MARK, SHEET } from './look.js';
import { foundIn, placeAt } from './place.js';
import type { SuggestSign } from './place.js';

export type { SuggestSign } from './place.js';

/** One row. Everything in it is text, never markup. It writes `insert`, or runs `command`. */
export type SuggestItem = {
  label: string;
  /** What is written in place of the sign and what was typed after it. Default: the label. */
  insert?: string | undefined;
  /** What is selected after that, counted in `insert`; the same place twice for the caret. Default: its end. */
  select?: readonly [from: number, to: number] | undefined;
  /** A command of the editor or of a plugin, by its name, run where the sign was. */
  command?: string | undefined;
  /** The command's value: a heading's level. */
  value?: string | undefined;
  /** A second line. */
  note?: string | undefined;
  /** A sign or an emoji before the label. */
  icon?: string | undefined;
  /** The heading above it. Items of one group stand together. */
  group?: string | undefined;
  /** Other words that find it. */
  words?: readonly string[] | undefined;
};
/**
 * A list is searched as one types, by the words of each label. What a function answers is shown as it is; it is asked at each letter, and `signal` says
 * when its answer is of no use any more.
 */
export type SuggestItems = readonly SuggestItem[] | ((query: string, options: { signal: AbortSignal }) => readonly SuggestItem[] | Promise<readonly SuggestItem[]>);
/** A sign and what its menu has. */
export interface SuggestTrigger extends SuggestSign {
  items: SuggestItems;
  /** The menu's name for a screen reader. Default: the element's `suggest-label`. */
  label?: string | undefined;
}
/** What `suggest()` answers to: a list for each trigger. */
export type SuggestOptions = { triggers: readonly SuggestTrigger[] };
/** `beforesuggest`: the item that was chosen, and the change it makes. */
export type SuggestDetail = { open: string; query: string; item: SuggestItem; change: MarkdownChange };

/** One question to `items`: its answer is known by it. */
type Asked = { trigger: SuggestTrigger; text: string };
type Menu = {
  asked: Asked;
  /** Where the sign begins. */
  from: number;
  /** Those of the question before stand until the answer is here, and none of them is taken. */
  rows: readonly SuggestItem[];
  total: number;
  waiting: boolean;
  /** The row a key chooses; -1 for none. */
  active: number;
};
type State = {
  menu: Menu | null;
  /** The sign whose menu was closed: it stays closed until the caret leaves it. -1 for none. */
  refused: number;
};

/** The most rows drawn at once. */
const LIMIT = 100;
/** How long typing rests before the count is said: a message in the middle of it talks over the typed letters. */
const SAY_MS = 1000;
/** By attribute on the element, with `suggest-` before it; `{shown}` and `{total}` in the page's numerals. */
const WORDS = { label: 'Results', 'count-label': 'Results: {total}', 'more-label': '{shown} of {total}', 'empty-label': 'No results', 'loading-label': 'Loading' } as const;

const answered = StateEffect.define<{ asked: Asked; rows: readonly SuggestItem[]; total: number }>();
const activated = StateEffect.define<number>();
/** True where the sign's menu is to stay closed. */
const closed = StateEffect.define<boolean>();

const wordOf = (view: EditorView, name: keyof typeof WORDS, { rows, total }: Menu): string =>
  words(hostOf(view) ?? view.dom, `${controlsOf(hostOf(view))?.prefix ?? ''}suggest-${name}`, WORDS[name], { count: total, shown: rows.length, total });
/** What stands under the rows, or in their place. */
const remark = ({ waiting, rows, total }: Menu): 'loading-label' | 'empty-label' | 'more-label' | null =>
  waiting ? 'loading-label' : total === 0 ? 'empty-label' : total > rows.length ? 'more-label' : null;

/** The sign and what was typed, out of a change that was made of the text without them. */
const over = (text: string, from: number, to: number, made: MarkdownChange): MarkdownChange => {
  const rest = text.slice(0, from) + text.slice(to);
  const [start, end] = [Math.min(made.from, from), Math.max(made.to, from)];
  return { from: start, to: end + to - from, insert: rest.slice(start, made.from) + made.insert + rest.slice(made.to, end), select: made.select };
};

/** How much of what an item ends with stands after the caret already: a space, or a bracket that was closed as it was opened. */
const doubled = (insert: string, after: string): number => {
  const end = /[\s\p{Pe}]*$/u.exec(insert)![0];
  let size = end.length;
  while (size > 0 && !after.startsWith(end.slice(-size))) size--;
  return size;
};

/** The change an item makes of a text whose sign begins at `from`, with the caret at `to`. */
const changeOf = (host: HTMLElement, { command, value, label, insert = label, select }: SuggestItem, text: string, from: number, to: number): MarkdownChange => {
  if (command === undefined) {
    const written = asHeld(insert);
    const [start, end] = select ?? [written.length, written.length];
    return { from, to: to + doubled(written, text.slice(to, endOf(text, to))), insert: written, select: [from + start, from + end] };
  }
  const rest = { text: text.slice(0, from) + text.slice(to), from, to: from };
  const its = controlsOf(host);
  const own = its?.plugins().find(({ commands }) => commands !== undefined && Object.hasOwn(commands, command))?.commands;
  const live = liveIn(host);
  if (__DEV__ && own === undefined && live?.names.includes(command) === false)
    console.warn(diagnostic('markdown-editor', its!.subject, 'markdown-editor-unknown-item', __DEV__ && PROSE['markdown-editor-unknown-item'](command, its!.prefix === '' ? 'editor.commands()' : 'commands(box)')));
  const made = own === undefined ? live?.format(command, value, rest) : own[command]!(rest, value);
  /** One that has nothing to do there still takes the sign out. */
  return over(text, from, to, made ?? { from, to: from, insert: '', select: [from, from] });
};

const menuOf = (triggers: readonly SuggestTrigger[]): Extension => {
  const MENU = StateField.define<State>({
    create: () => ({ menu: null, refused: -1 }),
    update(value, transaction) {
      let { menu, refused } = value;
      const { changes, docChanged, state } = transaction;
      if (docChanged || transaction.selection !== undefined || transaction.reconfigured) {
        /** Only typing opens it: a press or an arrow into a sign does not, nor does a paste or an undo. */
        const typed = transaction.isUserEvent('input.type') || transaction.isUserEvent('delete.backward');
        if (refused >= 0) refused = changes.mapPos(refused, 1);
        if (menu !== null || typed || refused >= 0) {
          const place = /*@__NOINLINE__*/ placeAt(state, triggers);
          const was = menu === null ? -1 : changes.mapPos(menu.from, 1);
          /** Words go on after a name that is not there. */
          if (menu !== null && !menu.waiting && menu.total === 0 && place?.from === was && /\s$/.test(place.text)) refused = was;
          if (place?.from !== refused) refused = -1;
          if (place === null || refused >= 0 || (!typed && place.from !== was)) menu = null;
          else {
            const { trigger, from, text } = place;
            const same = menu !== null && menu.asked.trigger === trigger && from === was ? menu : null;
            menu =
              same !== null && same.asked.text === text
                ? { ...same, from }
                : { asked: { trigger, text }, from, rows: same?.rows ?? [], total: same?.total ?? 0, waiting: true, active: -1 };
          }
        }
      }
      for (const effect of transaction.effects) {
        if (effect.is(closed)) {
          refused = effect.value && menu !== null ? menu.from : refused;
          menu = null;
        } else if (menu === null) continue;
        else if (effect.is(activated)) menu = { ...menu, active: effect.value };
        else if (effect.is(answered) && effect.value.asked === menu.asked) {
          const { rows, total } = effect.value;
          menu = { ...menu, rows, total, waiting: false, active: rows.length > 0 ? 0 : -1 };
        }
      }
      return menu === value.menu && refused === value.refused ? value : { menu, refused };
    },
    provide: (field) => showTooltip.compute([field], (state): Tooltip | null => {
      const menu = shownIn(state);
      return menu && { pos: menu.from, above: false, create };
    }),
  });
  /** The menu where it is seen. `:)` finds nothing and was no question, so nothing is said of it. */
  const shownIn = (state: EditorState): Menu | null => {
    const { menu } = state.field(MENU);
    return menu === null || (!menu.waiting && menu.total === 0 && !/[\p{L}\p{N}]/u.test(menu.asked.text)) ? null : menu;
  };

  /** Asks the page, and says what came of it. */
  const asker = ViewPlugin.define((view) => {
    let asked: Asked | null = null;
    let stop: AbortController | null = null;
    let timer = 0;
    let said = '';
    const win = view.dom.ownerDocument.defaultView as Window & typeof globalThis;
    const say = (): void => {
      win.clearTimeout(timer);
      timer = win.setTimeout(() => {
        const menu = shownIn(view.state);
        const text = menu === null ? '' : wordOf(view, remark(menu) ?? 'count-label', menu);
        if (text !== '' && text !== said) view.dispatch({ effects: EditorView.announce.of(text) });
        said = text;
      }, SAY_MS);
    };
    const ask = (question: Asked): void => {
      const { items } = question.trigger;
      const take = (found: readonly SuggestItem[]): void => {
        view.dispatch({ effects: answered.of({ asked: question, rows: found.slice(0, LIMIT), total: found.length }) });
        say();
      };
      if (typeof items !== 'function') return take(foundIn(items, question.text, languageOf(view.dom)));
      const { signal } = (stop = new win.AbortController());
      let answer: ReturnType<typeof items>;
      try {
        answer = items(question.text, { signal });
      } catch (error) {
        answer = Promise.reject(error);
      }
      if (!('then' in answer)) return take(answer);
      say();
      void answer.then(
        (found) => signal.aborted || take(found),
        (error: unknown) => {
          if (signal.aborted) return;
          take([]);
          /** The page's own fault, told as any other promise's. */
          throw error;
        },
      );
    };
    return {
      id: nextId('vera-suggest-'),
      follow: (): void => {
        const now = view.state.field(MENU).menu?.asked ?? null;
        if (now === asked) return;
        asked = now;
        stop?.abort();
        stop = null;
        if (now !== null) return ask(now);
        win.clearTimeout(timer);
        said = '';
      },
      destroy: (): void => {
        stop?.abort();
        win.clearTimeout(timer);
      },
    };
  });

  const choose = (view: EditorView, item: SuggestItem): void => {
    const host = hostOf(view);
    const live = liveIn(host);
    if (host === null || live === null) return;
    /** The page may have written its textarea since. */
    live.adopt();
    const { menu } = view.state.field(MENU);
    if (menu === null) return;
    const { text, to } = live.state;
    const { command, value } = item;
    const change = changeOf(host, item, text, menu.from, to);
    const win = view.dom.ownerDocument.defaultView as Window & typeof globalThis;
    const allowed = (name: string, detail: SuggestDetail | MarkdownFormatDetail): boolean => host.dispatchEvent(new win.CustomEvent(name, { detail, bubbles: true, cancelable: true }));
    if (!allowed('beforesuggest', { open: menu.asked.trigger.open, query: menu.asked.text, item, change })) return;
    if (command !== undefined && !allowed('beforeformat', { name: command, value, change })) return;
    /** Closed first, so no row is active while the text changes. */
    view.dispatch({ effects: closed.of(true) });
    live.apply(change);
  };

  const onKeyDown = (event: KeyboardEvent, view: EditorView): boolean => {
    const menu = shownIn(view.state);
    if (menu === null || composing(event) || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    const { rows, waiting, active } = menu;
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (by !== 0) {
      if (active >= 0) view.dispatch({ effects: activated.of((active + by + rows.length) % rows.length) });
      return waiting || active >= 0;
    }
    if (event.key === 'Escape') {
      view.dispatch({ effects: closed.of(true) });
      /** Spent: a dialog around the editor stays. */
      event.stopPropagation();
      return true;
    }
    const chooses = event.key === 'Enter' || event.key === 'Tab';
    /** Pressed to choose, and before the answer: no line break in the name, and no way out of the text. */
    if (active < 0) return waiting && chooses;
    if (chooses) {
      choose(view, rows[active]!);
      return true;
    }
    /** NVDA says no deletion while a row is active. */
    if (event.key === 'Backspace') view.dispatch({ effects: activated.of(-1) });
    return false;
  };

  /** One function for the plugin's life: by it CodeMirror knows the menu it has drawn. */
  const create = (view: EditorView): TooltipView => {
    const doc = view.dom.ownerDocument;
    const { id } = view.plugin(asker)!;
    const host = hostOf(view);
    adoptOwnSheet(host ?? view.dom, SHEET, LOOK);
    const made = (name: string, part = name): HTMLElement => {
      const node = doc.createElement('div');
      node.setAttribute(MARK, name);
      node.setAttribute('data-vera-part', part);
      return node;
    };
    const dom = doc.createElement('div');
    dom.setAttribute(MARK, 'menu');
    const its = host?.getAttribute('data-vera-look');
    if (its != null) dom.setAttribute('data-vera-look', its);
    const list = dom.appendChild(made('list', 'suggest-list'));
    list.id = id;
    list.setAttribute('role', 'listbox');
    /** Seen only: what it says is announced, and a listbox holds options alone. */
    const more = made('more');
    more.setAttribute('aria-hidden', 'true');
    let drawn: readonly SuggestItem[] | null = null;
    let options: HTMLElement[] = [];

    const fill = (rows: readonly SuggestItem[]): void => {
      const parts: HTMLElement[] = [];
      let group: HTMLElement | null = null;
      options = rows.map((item, i) => {
        const { label, note = label, icon, group: name } = item;
        const option = optionNode(doc, MARK, `${id}-${i}`, { value: label, label: note, disabled: false });
        if (icon !== undefined) {
          const sign = doc.createElement('span');
          sign.setAttribute(MARK, 'option-icon');
          sign.setAttribute('data-vera-part', 'option-icon');
          sign.setAttribute('aria-hidden', 'true');
          sign.textContent = icon;
          option.prepend(sign);
        }
        if (name === undefined) group = null;
        else if (group?.getAttribute('aria-label') !== name) {
          group = made('group');
          group.setAttribute('role', 'group');
          group.setAttribute('aria-label', name);
          const heading = group.appendChild(made('group-label'));
          heading.setAttribute('aria-hidden', 'true');
          heading.textContent = name;
          parts.push(group);
        }
        if (group === null) parts.push(option);
        else group.append(option);
        return option;
      });
      list.replaceChildren(...parts, more);
      list.scrollTop = 0;
    };
    const draw = (): void => {
      const menu = shownIn(view.state);
      if (menu === null) return;
      const { rows, waiting, active, asked } = menu;
      list.setAttribute('aria-label', asked.trigger.label ?? wordOf(view, 'label', menu));
      list.setAttribute('aria-busy', String(waiting));
      const name = remark(menu);
      more.hidden = name === null;
      more.textContent = name === null ? '' : wordOf(view, name, menu);
      if (rows !== drawn) fill((drawn = rows));
      for (const [i, option] of options.entries()) option.setAttribute('aria-selected', String(i === active));
      if (active >= 0) revealIn(list, options[active]!);
      /** Above the line it stands on its foot, so another height is another place. */
      repositionTooltips(view);
    };
    /** Focus and the caret stay in the text. */
    list.addEventListener('mousedown', (event) => event.preventDefault());
    list.addEventListener('click', (event) => {
      /** In a `<label>` around the element a press here would press the field too. */
      event.preventDefault();
      const menu = shownIn(view.state);
      const at = options.findIndex((option) => option.contains(event.target as Node));
      if (menu !== null && !menu.waiting && at >= 0) choose(view, menu.rows[at]!);
    });
    draw();
    let last = shownIn(view.state);
    /** The sign's line goes the other way than the text. */
    let isTurned = false;
    return {
      dom,
      update: () => {
        const now = shownIn(view.state);
        if (now === last) return;
        last = now;
        draw();
      },
      /** Asked while the editor measures. The offset is asked as it writes, where a line's direction may not be read. */
      getCoords: (at) => {
        isTurned = view.textDirectionAt(at) !== view.textDirection;
        return view.coordsAtPos(at)!;
      },
      /** It begins where the sign does, on a line that goes the other way than the text too. */
      get offset() {
        return { x: isTurned ? -dom.offsetWidth : 0, y: 4 };
      },
    };
  };

  return [
    MENU,
    asker,
    /** Before the element's own keys, where Enter goes on with a list. */
    Prec.highest(EditorView.domEventHandlers({ keydown: onKeyDown })),
    EditorView.contentAttributes.of((view): Record<string, string> => {
      const attributes: Record<string, string> = { 'aria-autocomplete': 'list' };
      const menu = shownIn(view.state);
      const id = view.plugin(asker)?.id;
      if (menu !== null && id !== undefined) {
        attributes['aria-controls'] = id;
        if (menu.active >= 0) attributes['aria-activedescendant'] = `${id}-${menu.active}`;
      }
      return attributes;
    }),
    EditorView.focusChangeEffect.of((_state, focusing) => (focusing ? null : closed.of(false))),
    /** After the editor's own listener: by then the textarea has the text the page may read in `items`. */
    Prec.lowest(EditorView.updateListener.of(({ view }) => view.plugin(asker)?.follow())),
    EditorView.theme({
      [`.cm-tooltip[${MARK}]`]: { display: 'flex', flexDirection: 'column', border: '0', background: 'none', pointerEvents: 'none' },
      [`.cm-tooltip-above[${MARK}]`]: { justifyContent: 'end' },
    }),
  ];
};

/** `editor.plugins = [suggest({ triggers: [{ open: '/', items: [{ label: 'Heading', command: 'heading', value: '2' }] }] })]`. */
export const suggest = ({ triggers }: SuggestOptions): MarkdownPlugin & Required<Pick<MarkdownPlugin, 'extensions'>> => ({ name: 'suggest', extensions: () => menuOf(triggers) });
