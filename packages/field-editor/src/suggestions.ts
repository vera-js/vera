/**
 * **Changes somebody else suggests, shown in the text**: what would go is struck through, what would come is drawn after it, and each is accepted or
 * refused. The textarea's value has none of it until it is accepted. An entry of its own: an editor without it never loads it.
 *
 * A suggestion stays on its words while the text changes. One whose words are changed goes, and undo brings it back.
 */
import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { ChangeSet, Facet, Prec, StateEffect, StateField, Text } from '@codemirror/state';
import type { ChangeDesc, EditorState, Extension, Range } from '@codemirror/state';
import { Decoration, EditorView, keymap, WidgetType } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import { asHeld, DANGER, SUCCESS } from '@verajs/components-utils';
import { changesBetween, mergeOf } from './merge.js';
import { createNote, tell } from './note.js';
import { placesIn, viewIn } from './view-in.js';
import type { TextEdit, TextRange } from './types.js';

/** A change somebody proposes: other words for a stretch of the text, or none. */
export type Suggestion = {
  /** Its own in its list. */
  id: string;
  from: number;
  to: number;
  /** What would be in the place of the words, as text; left out, they are taken out. */
  insert?: string | null | undefined;
  /** Why, as text. */
  note?: string | undefined;
  /** Who suggests it, as text. */
  by?: string | undefined;
};
/** `beforesuggestion`: these are to be accepted, or refused. Canceled, they stay as they are. */
export type BeforeSuggestionDetail = { suggestions: readonly Suggestion[]; accept: boolean };
/** `suggestionschange`: the ids of those accepted, refused, gone with their words and brought back by undo, and how many are left. */
export interface SuggestionsChangeDetail extends Told { left: number }
/** In the page's language: the two buttons, and what a screen reader is told at a suggestion. */
export type SuggestionWords = { accept: string; refuse: string; removed: string; added: string; lineBreak: string };
/** The words of `suggestions()`. */
export type SuggestionsOptions = { words?: Partial<SuggestionWords> | undefined };

type Told = { accepted: readonly string[]; refused: readonly string[]; gone: readonly string[]; back: readonly string[] };
type Held = Omit<Suggestion, 'from' | 'to'> & { insert: string };
interface Placed extends TextRange { held: Held }
type State = {
  /** In the text's order, none over another. */
  list: readonly Placed[];
  /** How often the page gave a list: one that undo brings back is of a list the page has replaced. */
  turn: number;
  /** What the last change did to them. */
  told: Told | null;
};

/** Whether what would come starts on a new line after the one it is at: what is typed there is still that line's. */
const isAfterLine = ({ held, from, to }: Placed): boolean => from === to && held.insert.startsWith('\n');
/** Where one is after a change, or null where its words were changed. What is typed at an edge is outside. */
const follow = (placed: Placed, changes: ChangeDesc): Placed | null => {
  const { held, from, to } = placed;
  let kept = true;
  changes.iterChangedRanges((start, end) => {
    if (start === end ? from < start && start < to : start < to && from < end) kept = false;
  }, true);
  if (!kept) return null;
  if (from < to) return { held, from: changes.mapPos(from, 1), to: changes.mapPos(to, -1) };
  const at = changes.mapPos(from, isAfterLine(placed) ? 1 : -1);
  return { held, from: at, to: at };
};
const inOrder = (list: readonly Placed[]): Placed[] => [...list].sort((one, other) => one.from - other.from || one.to - other.to);

const give = StateEffect.define<readonly Placed[]>();
const settle = StateEffect.define<{ settled: ReadonlySet<Held>; accept: boolean }>();
const putBack = StateEffect.define<{ placed: Placed; turn: number; accepted: boolean }>({
  map: (value, changes) => {
    const placed = follow(value.placed, changes);
    return placed === null ? undefined : { ...value, placed };
  },
});

/** Words that are not in the text, or the sign of a line break, which has no words. */
class Drawn extends WidgetType {
  readonly added: boolean;
  readonly text: string;
  constructor(added: boolean, text: string) {
    super();
    this.added = added;
    this.text = text;
  }
  override eq({ added, text }: Drawn): boolean {
    return added === this.added && text === this.text;
  }
  override get lineBreaks(): number {
    return this.text.split('\n').length - 1;
  }
  /** A press on it is one in the text: it puts the caret there and opens the note. */
  override ignoreEvent(): boolean {
    return false;
  }
  override toDOM({ dom }: EditorView): HTMLElement {
    const node = dom.ownerDocument.createElement(this.added ? 'ins' : 'del');
    node.setAttribute('data-vera-part', this.added ? 'suggestion-added' : 'suggestion-removed');
    if (/^\n*$/.test(this.text)) node.setAttribute('data-break', '');
    node.textContent = this.text;
    return node;
  }
}
const REMOVED = Decoration.mark({ tagName: 'del', attributes: { 'data-vera-part': 'suggestion-removed' } });
const decorated = (state: EditorState, list: readonly Placed[]): DecorationSet =>
  Decoration.set(
    list.flatMap((placed): Range<Decoration>[] => {
      const { held, from, to } = placed;
      const drawn: Range<Decoration>[] = [];
      if (from < to) drawn.push(REMOVED.range(from, to));
      if (from < to && /^\n+$/.test(state.sliceDoc(from, to))) drawn.push(Decoration.widget({ widget: new Drawn(false, ''), side: -1 }).range(from));
      /** On the side of the caret that what is typed there is not on. */
      if (held.insert !== '') drawn.push(Decoration.widget({ widget: new Drawn(true, held.insert), side: isAfterLine(placed) ? 1 : -1 }).range(to));
      return drawn;
    }),
    true,
  );

const SUGGESTIONS = StateField.define<State>({
  create: () => ({ list: [], turn: 0, told: null }),
  update(value, { changes, docChanged, effects }) {
    let { list, turn } = value;
    const told: Record<keyof Told, string[]> = { accepted: [], refused: [], gone: [], back: [] };
    /** First those that are answered: accepting one changes its words too. */
    for (const effect of effects) {
      if (!effect.is(settle)) continue;
      const { settled, accept } = effect.value;
      for (const { held } of list) if (settled.has(held)) told[accept ? 'accepted' : 'refused'].push(held.id);
      list = list.filter(({ held }) => !settled.has(held));
    }
    if (docChanged && list.length > 0) {
      const kept: Placed[] = [];
      for (const placed of list) {
        const now = follow(placed, changes);
        if (now === null) told.gone.push(placed.held.id);
        else kept.push(now);
      }
      list = inOrder(kept);
    }
    for (const effect of effects) {
      if (effect.is(give)) {
        list = effect.value;
        turn++;
      } else if (effect.is(putBack) && effect.value.turn === turn) {
        list = inOrder([...list, effect.value.placed]);
        told.back.push(effect.value.placed.held.id);
      }
    }
    const some = Object.values(told).some((ids) => ids.length > 0);
    return list === value.list && turn === value.turn && !some && value.told === null ? value : { list, turn, told: some ? told : null };
  },
  provide: (field) => EditorView.decorations.compute([field], (state) => decorated(state, state.field(field).list)),
});

const DEFAULTS: SuggestionWords = { accept: 'Accept', refuse: 'Refuse', removed: 'removed', added: 'added', lineBreak: 'line break' };
const WORDS = Facet.define<Partial<SuggestionWords>, SuggestionWords>({ combine: (given) => ({ ...DEFAULTS, ...given[0] }) });

const suggestionOf = ({ held, from, to }: Placed): Suggestion => ({ ...held, from, to });
/** What it does, in words: "removed one, added two". */
const inWords = (state: EditorState, { held: { insert }, from, to }: Placed): string => {
  const { removed, added, lineBreak } = state.facet(WORDS);
  const said = (word: string, text: string): string => `${word} ${/^\n+$/.test(text) ? lineBreak : text}`;
  return [from < to ? said(removed, state.sliceDoc(from, Math.min(to, from + 100))) : '', insert === '' ? '' : said(added, insert.slice(0, 100))].filter(Boolean).join(', ');
};

/** Accepts or refuses those the page lets, all in one step. False where there are none, or the text would not be what they say. */
const answer = (view: EditorView, accept: boolean, isMeant: (held: Held) => boolean): boolean => {
  const asked = view.state.field(SUGGESTIONS, false)?.list.filter(({ held }) => isMeant(held)) ?? [];
  if (asked.length === 0 || (accept && view.state.readOnly)) return false;
  if (!tell(view, 'beforesuggestion', { suggestions: asked.map(suggestionOf), accept } satisfies BeforeSuggestionDetail, true)) return false;
  /** The page may have changed the text, or the list, as it heard. */
  const { state } = view;
  const meant = new Set(asked.map(({ held }) => held));
  const list = state.field(SUGGESTIONS, false)?.list.filter(({ held }) => meant.has(held)) ?? [];
  if (list.length === 0) return false;
  const effects = [settle.of({ settled: new Set(list.map(({ held }) => held)), accept }), NOTE.show.of(null)];
  if (!accept) {
    view.dispatch({ effects });
    return true;
  }
  const changes = state.changes(list.map(({ held, from, to }) => ({ from, to, insert: held.insert })));
  const transaction = state.update({ changes, effects, userEvent: 'input.replace', annotations: isolateHistory.of('full') });
  /** A filter, such as `maxlength`'s, takes the change out and leaves the effects: then nothing is sent, and they stay. */
  if (!transaction.newDoc.eq(changes.apply(state.doc))) return false;
  view.dispatch(transaction);
  return true;
};

const NOTE = createNote('suggestion-note', (state, at) => {
  const found = state.field(SUGGESTIONS).list.filter(({ from, to }) => from <= at && at <= to);
  if (found.length === 0) return null;
  const { accept, refuse } = state.facet(WORDS);
  const rows = found.map((placed) => {
    const { held } = placed;
    const press = (isAccept: boolean) => (view: EditorView): void => void answer(view, isAccept, (other) => other === held);
    return {
      /** Where two meet, which one a button is of. */
      lines: [found.length > 1 ? inWords(state, placed) : '', held.by ?? '', held.note ?? ''].filter(Boolean),
      buttons: state.readOnly ? [] : [{ label: accept, press: press(true) }, { label: refuse, press: press(false) }],
    };
  });
  return { from: found[0].from, rows };
});

const goTo = (view: EditorView, placed: Placed): void => {
  const { by, note } = placed.held;
  NOTE.goTo(view, placed, [inWords(view.state, placed), by, note].filter(Boolean).join('. '));
};
const step = (back: boolean) => (view: EditorView): boolean => {
  const next = NOTE.next(view.state, view.state.field(SUGGESTIONS).list, back);
  if (next !== undefined) goTo(view, next);
  return next !== undefined;
};

/** Told apart by a line through and a line under, which forced colors keep. The words in it have the highlighter's own colors, so they are named too. */
const LOOK = {
  '[data-vera-part=suggestion-removed], [data-vera-part=suggestion-removed] *': { color: DANGER },
  '[data-vera-part=suggestion-removed]': { textDecoration: 'line-through' },
  '[data-vera-part=suggestion-added]': { color: SUCCESS, textDecoration: 'underline 2px', textUnderlineOffset: '3px' },
  '[data-vera-part][data-break]::before': { content: '"↵"' },
};

/** Tells the page what a change did to them. */
const telling = ({ view, state, transactions }: ViewUpdate): void => {
  const told: Record<keyof Told, string[]> = { accepted: [], refused: [], gone: [], back: [] };
  let some = false;
  for (const transaction of transactions) {
    const value = transaction.state.field(SUGGESTIONS);
    if (value.told === null || value === transaction.startState.field(SUGGESTIONS, false)) continue;
    some = true;
    for (const name of ['accepted', 'refused', 'gone', 'back'] as const) told[name].push(...value.told[name]);
  }
  if (some) tell(view, 'suggestionschange', { left: state.field(SUGGESTIONS).list.length, ...told } satisfies SuggestionsChangeDetail);
};

/**
 * For a plugin's `extensions`. The seventh function key goes to the next suggestion, with Shift to the one before, with its note; Ctrl or Cmd with the period goes to the
 * note's buttons, and Escape closes it.
 */
export const suggestions = ({ words = {} }: SuggestionsOptions = {}): Extension => [
  SUGGESTIONS,
  WORDS.of(words),
  invertedEffects.of(({ startState, changes, docChanged, effects }) => {
    const { list, turn } = startState.field(SUGGESTIONS);
    const inverted: StateEffect<unknown>[] = [];
    const accepted = new Set<Held>();
    for (const effect of effects) {
      if (effect.is(settle) && effect.value.accept) for (const held of effect.value.settled) accepted.add(held);
      /** Undone, an accept is there to be done again. */
      if (effect.is(putBack) && effect.value.accepted) inverted.push(settle.of({ settled: new Set([effect.value.placed.held]), accept: true }));
    }
    if (docChanged)
      for (const placed of list) {
        const isAccepted = accepted.has(placed.held);
        if (isAccepted || follow(placed, changes) === null) inverted.push(putBack.of({ placed, turn, accepted: isAccepted }));
      }
    return inverted;
  }),
  keymap.of([{ key: 'F7', run: step(false), shift: step(true) }]),
  NOTE.extension,
  /** After the editor's own listener, which writes the textarea: the page reads the new text as it hears. */
  Prec.lowest(EditorView.updateListener.of(telling)),
  EditorView.theme(LOOK),
];

/** The live editor of an element whose plugins have `suggestions`. */
const viewOf = (editor: Element): EditorView | null => {
  const view = viewIn(editor);
  return view?.state.field(SUGGESTIONS, false) === undefined ? null : view;
};

/** `list`, whose places are in the text `counted`, in place of those that are there. */
const put = (view: EditorView, list: readonly Suggestion[], counted: string): void => {
  const now = view.state.doc.toString();
  const changes = ChangeSet.of(changesBetween(counted, now), counted.length);
  const kept: Placed[] = [];
  for (const { id, insert, note, by, ...given } of list) {
    const read = placesIn(given, counted.length);
    const placed = read && follow({ held: { id, insert: asHeld(insert ?? ''), note, by }, ...read }, changes);
    if (placed === null || now.slice(placed.from, placed.to) === placed.held.insert) continue;
    /** Two over the same words cannot both be accepted: the first is kept. */
    const meets = (other: Placed): boolean =>
      other.held.id === id || (other.from < placed.to && placed.from < other.to) || (other.from === placed.from && other.to === placed.to);
    if (!kept.some(meets)) kept.push(placed);
  }
  view.dispatch({ effects: [give.of(inOrder(kept)), NOTE.show.of(null)] });
};
/** Places are the textarea's where the page says no other text: it may have written it a moment ago. */
const countedIn = (editor: Element, view: EditorView, from: string | undefined): string =>
  from === undefined ? (editor.querySelector('textarea')?.value ?? view.state.doc.toString()) : asHeld(from);

/**
 * Puts these in place of the ones there. `from` is the text their places are counted in, where that is older than the textarea's value: each is moved past
 * what was written since, and one whose words changed is left out, as is one over the words of another before it in the list. False where the live
 * editor, or `suggestions`, is not there.
 */
export const setSuggestions = (editor: Element, list: readonly Suggestion[], { from }: { from?: string | undefined } = {}): boolean => {
  const view = viewOf(editor);
  if (view === null) return false;
  put(view, list, countedIn(editor, view, from));
  return true;
};

/**
 * One edit of those that are one to a person: in one line with no more than one space between them (words put in capitals are an edit for each letter), or
 * both only put in, or both only taken out (the signs around some words).
 */
const joined = (text: string, edits: readonly TextEdit[]): TextEdit[] => {
  const whole: TextEdit[] = [];
  for (const edit of edits) {
    const last = whole[whole.length - 1];
    const between = last === undefined || edit.from < last.to ? '\n' : text.slice(last.to, edit.from);
    const isPair = last !== undefined && ((last.from === last.to && edit.from === edit.to) || (last.insert === '' && edit.insert === ''));
    if (!between.includes('\n') && (isPair || between.split(/\s/).length < 3)) whole[whole.length - 1] = { from: last.from, to: edit.to, insert: last.insert + between + edit.insert };
    else whole.push(edit);
  }
  return whole;
};
/** A letter, a digit, or half of an emoji. Not in a script that writes no spaces: there a word would be the whole sentence. */
const WORD = /^(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}])[\p{L}\p{M}\p{N}\u200d\ud800-\udfff]$/u;
const isWord = (letter = ''): boolean => WORD.test(letter);
/** An edit inside a word takes the whole word, since "removed w, added o" tells nobody that "two" became "too". */
const widened = (text: string, edits: readonly TextEdit[]): TextEdit[] => {
  const whole: TextEdit[] = [];
  edits.forEach(({ from, to, insert }, i) => {
    const [first, last] = [whole.at(-1)?.to ?? 0, edits[i + 1]?.from ?? text.length];
    let [start, end] = [from, to];
    if (isWord(insert[0]) || (from < to && isWord(text[from]))) while (start > first && isWord(text[start - 1])) start--;
    if (isWord(insert.at(-1)) || (from < to && isWord(text[to - 1]))) while (end < last && isWord(text[end])) end++;
    whole.push({ from: start, to: end, insert: text.slice(start, from) + insert + text.slice(to, end) });
  });
  return whole;
};
/** `edits` of `base`, in `now`, without those that meet the person's own. `mergeOf` answers for a whole text, so where some meet it is asked by halves. */
const apart = (base: string, now: string, edits: readonly TextEdit[]): TextEdit[] => {
  const text = ChangeSet.of(edits, base.length).apply(Text.of(base.split('\n'))).toString();
  const merged = mergeOf(base, now, text);
  if ('edits' in merged) return merged.edits;
  if (edits.length < 2) return [];
  const half = Math.floor(edits.length / 2);
  return [...apart(base, now, edits.slice(0, half)), ...apart(base, now, edits.slice(half))];
};

/**
 * Cuts a whole new text into suggestions, in place of the ones there. `from` is the text it was made from, the text now without it: a line the person
 * changed since is theirs, and what `text` has for it is left out. False as `setSuggestions` is.
 */
export const propose = (editor: Element, text: string, { from, by, note }: { from?: string | undefined; by?: string | undefined; note?: string | undefined } = {}): boolean => {
  const view = viewOf(editor);
  if (view === null) return false;
  const base = countedIn(editor, view, from);
  const now = view.state.doc.toString();
  const edits = widened(now, joined(now, apart(base, now, joined(base, changesBetween(base, asHeld(text))))));
  put(view, edits.map((edit, i) => ({ ...edit, id: String(i + 1), by, note })), now);
  return true;
};

/** Those that are left, where they are now, in the text's order. */
export const suggestionsOf = (editor: Element): Suggestion[] => viewIn(editor)?.state.field(SUGGESTIONS, false)?.list.map(suggestionOf) ?? [];

const answerIn = (editor: Element, accept: boolean, id: string | undefined): boolean => {
  const view = viewOf(editor);
  return view !== null && answer(view, accept, (held) => id === undefined || held.id === id);
};
/**
 * Writes one into the text, or all of them without an `id`, as one undo step the page's `input` hears. False where there is none, the page canceled it,
 * or the text may not be written: then they stay.
 */
export const acceptSuggestion = (editor: Element, id?: string): boolean => answerIn(editor, true, id);
/** Takes one away, or all of them without an `id`. The text stays as it is. False where there is none, or the page canceled it. */
export const refuseSuggestion = (editor: Element, id?: string): boolean => answerIn(editor, false, id);

/** Selects the words one would take out, or puts the caret where it would write, scrolls there and opens its note. The focus stays where it is. */
export const goToSuggestion = (editor: Element, id: string): boolean => {
  const view = viewOf(editor);
  const placed = view?.state.field(SUGGESTIONS).list.find(({ held }) => held.id === id);
  if (view === null || placed === undefined) return false;
  goTo(view, placed);
  return true;
};
