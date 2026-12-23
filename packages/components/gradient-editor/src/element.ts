/**
 * **<vera-gradient-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's text field is the value and works with no script. The panel after it is a list of the stops in native controls, for every
 * key and at any zoom, and a bar that only the pointer uses. An edit writes one token of the text (`gradient-editor/text.ts`).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, dragOn, labelName, onReset, serveFound, tellField, words as wordsOf, writeField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { between, canvas, opaque, START, withAlpha } from './gradient-editor/color.js';
import type { Canvas } from './gradient-editor/color.js';
import { CHECKS, LOOK, SHEET, WORKS } from './gradient-editor/sheet.js';
import { along, around, clause, drawable, insert, isToken, move, positions, read, remove, setClause, setColor, setKind, setPlace, slice, widest } from './gradient-editor/text.js';
import type { Gradient, Item, Kind, Moved } from './gradient-editor/text.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-gradient-editor', ownsChildren: true } as const;

const MARK = 'data-vera-gradient-editor';
/** `{n}` is the stop's number, `{unit}` what its position counts in. */
const WORDS = {
  'color-text': 'Color of stop {n}',
  'opacity-text': 'Opacity of stop {n}, %',
  'position-text': 'Position of stop {n}, {unit}',
  'midpoint-text': 'Midpoint {n}, {unit}',
  'remove-text': 'Remove stop {n}',
  'remove-midpoint-text': 'Remove midpoint {n}',
  'add-text': 'Add a stop',
  'undo-text': 'Undo remove',
  'kind-text': 'Type',
  'kinds-text': 'Linear, Radial, Conic, Repeating linear, Repeating radial, Repeating conic',
  'angle-text': 'Angle, {unit}',
  'across-text': 'Center across, %',
  'down-text': 'Center down, %',
  'space-text': 'Blend in',
  'auto-text': 'Automatic',
} as const;
const KINDS = ['linear', 'radial', 'conic', 'repeating-linear', 'repeating-radial', 'repeating-conic'] as const;
const SPACES = ['srgb', 'srgb-linear', 'oklab', 'oklch', 'lab', 'lch', 'hsl', 'hwb', 'display-p3'] as const;
/** How far from the bar a stop is let go to be removed. */
const OFF = 56;
const AMOUNT = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|[a-z]*)$/i;
const CENTER = /^at\s+([+-]?[\d.]+)%\s+([+-]?[\d.]+)%$/i;

type Control = HTMLInputElement | HTMLSelectElement | HTMLButtonElement;
type Row = {
  node: HTMLElement;
  shape: string;
  color: HTMLInputElement | null;
  /** Beside a color the native input holds, which has no opacity of its own. */
  opacity: HTMLInputElement | null;
  places: HTMLInputElement[];
  units: string[];
  remove: HTMLButtonElement | null;
};
/** What a drag or the typing in one control goes out from: a stop that passes another and comes back leaves no trace. */
type Base = { text: string; rows: Row[] };

/** Ours are in the panel, so the first text field outside it is the author's. */
const fieldIn = (host: Element): HTMLInputElement | null =>
  [...host.querySelectorAll('input')].find((input) => input.type === 'text' && input.closest(`[${MARK}-panel]`)?.parentNode !== host) ?? null;

const serve = (host: HTMLElement, field: HTMLInputElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  /** The host's words, else ours; a number in the page's numerals. */
  const words = (name: keyof typeof WORDS, values: Readonly<Record<string, string | number>> = {}): string => wordsOf(host, name, WORDS[name], values);
  /** A label written only where it differs: a drag draws at each move, and each write is a change a reader is told of. */
  const labelAs = (node: Element, text: string): void => {
    if (node.getAttribute('aria-label') !== text) node.setAttribute('aria-label', text);
  };
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, parent: Element): HTMLElementTagNameMap[K] => {
    const node = parent.appendChild(doc.createElement(tag));
    node.setAttribute('data-vera-part', name);
    return node;
  };
  const button = (name: string, text: string, parent: Element): HTMLButtonElement => {
    const node = make('button', name, parent);
    node.type = 'button';
    node.textContent = text;
    return node;
  };
  /** `form=""`: in no form's data, no form's validity, and its Enter sends none. */
  const input = (type: string, name: string, parent: Element): HTMLInputElement => {
    const node = make('input', name, parent);
    node.type = type;
    node.setAttribute('form', '');
    node.step = 'any';
    node.spellcheck = false;
    return node;
  };
  const labeled = <T extends Control>(control: T, name: string): T => {
    const label = doc.createElement('label');
    const text = doc.createElement('span');
    text.textContent = name;
    control.replaceWith(label);
    label.append(text, control);
    return control;
  };

  /** A fieldset turns everything in it off at once. */
  const panel = doc.createElement('fieldset');
  panel.setAttribute('data-vera-part', 'panel');
  panel.setAttribute(`${MARK}-panel`, '');
  const name = (): void => {
    const named = labelName(field);
    if (named !== '') panel.setAttribute('aria-label', named);
  };
  /** Before the panel is in: a label around everything would hold its words too. */
  name();
  const preview = make('div', 'preview', panel);
  /** The gradient over the checks; the color between two is asked of it too. */
  const probe = preview.appendChild(doc.createElement('span'));
  const bar = make('div', 'bar', panel);
  /** The list says it all, and better. Left is 0 in every language: the colors are drawn so. */
  bar.setAttribute('aria-hidden', 'true');
  bar.dir = 'ltr';
  const list = make('ol', 'stops', panel);
  /** Its numbers are in the names; Safari says no list of a list with no marks. */
  list.setAttribute('role', 'list');
  const add = button('add', words('add-text'), panel);
  const undo = button('undo', words('undo-text'), panel);
  undo.hidden = true;
  const more = make('div', 'options', panel);
  const kind = labeled(make('select', 'kind', more), words('kind-text'));
  const names = words('kinds-text').split(',');
  KINDS.forEach((each, i) => kind.add(new win.Option((names[i] ?? each).trim(), each)));
  const angle = labeled(input('number', 'angle', more), '');
  const dial = make('div', 'dial', angle.parentElement as Element);
  dial.setAttribute('aria-hidden', 'true');
  const across = labeled(input('number', 'across', more), words('across-text'));
  const down = labeled(input('number', 'down', more), words('down-text'));
  const space = labeled(make('select', 'space', more), words('space-text'));
  space.add(new win.Option(words('auto-text'), ''));
  for (const each of SPACES) space.add(new win.Option(each, each));
  for (const select of [kind, space]) select.setAttribute('form', '');

  const marks = borrow();
  /** Only for a color that is no hex. */
  let drawn: Canvas | undefined;
  const asked = (): Canvas => (drawn === undefined ? (drawn = canvas(doc)) : drawn);
  /** In the list's order, which is the text's but for the length of a gesture. */
  let rows: Row[] = [];
  let base: Base | null = null;
  /** The control being typed in: nothing is written over it. */
  let typing: EventTarget | null = null;
  /** The field's value before a gesture's first write: one that comes back to it has changed nothing. */
  let began: string | null = null;
  let undone: { before: string; after: string } | null = null;
  const off = (): boolean => field.matches(':disabled') || field.readOnly;
  /**
   * CSS closes what is open where a text ends, so an unclosed one is a background alone, and takes in what follows it in a page's sheet.
   * One that is still a background with a bracket more was not closed.
   */
  const supports = (text: string): boolean => win.CSS?.supports === undefined || (win.CSS.supports('background', text) && !win.CSS.supports('background', `${text})`));

  const put = (control: HTMLInputElement | HTMLSelectElement, value: string): void => {
    if (control !== typing && control.value !== value) control.value = value;
  };
  /** The row's controls, made again only where there are more or fewer. A kind that changes keeps the node, and its focus. */
  const fill = (row: Row, g: Gradient, item: Item, at: (number | null)[], number: number): void => {
    const color = item.color === null ? null : slice(g, item.color);
    const rgb = color === null ? null : opaque(asked, color);
    const tokens = item.places.map((place) => slice(g, place));
    /** A place the engine gives can be written; a lone `var()` has none. */
    if (tokens.length === 0 && !item.locked) tokens.push(at[0] === null || at[0] === undefined ? '%' : `${Number((at[0] * 100).toFixed(1))}%`);
    const amounts = tokens.map((each) => (each === '%' ? ['', '', '%'] : AMOUNT.exec(each)));
    /**
     * A color being typed keeps the kind it was made as, known by its opacity beside it, not by its type: an engine with no color input
     * (Playwright's WebKit on Windows) reads one back as "text", and the opacity went away under the typist.
     */
    const colorType = color === null ? '' : row.color === typing && typing !== null ? (row.opacity === null ? 'text' : 'color') : rgb === null ? 'text' : 'color';
    const types = amounts.map((each, k) => (row.places[k] === typing && typing !== null ? row.places[k]!.type : each === null ? 'text' : 'number'));
    /** The native color input holds no opacity, so one is beside it; a color written as text holds its own. */
    const tinted = colorType === 'color';
    const shape = `${color === null} ${tinted} ${types.length}`;
    if (row.shape !== shape) {
      /** By its place, the opacity's held even where there is none, so a control that comes or goes moves no focus to another. */
      const focused = [row.color, row.opacity, ...row.places, row.remove].findIndex((each) => each !== null && each.matches(':focus'));
      row.shape = shape;
      row.node.replaceChildren();
      row.color = color === null ? null : input(colorType, 'color', row.node);
      row.opacity = tinted ? input('number', 'opacity', row.node) : null;
      if (row.opacity !== null) Object.assign(row.opacity, { min: '0', max: '100' });
      row.places = types.map((type) => input(type, 'position', row.node));
      row.remove = button('remove', '×', row.node);
      if (focused >= 0) ([row.color, row.opacity, ...row.places, row.remove][focused] ?? row.color ?? row.remove).focus({ preventScroll: true });
    }
    if (row.color !== null && row.color.type !== colorType) row.color.type = colorType;
    row.places.forEach((place, k) => {
      if (place.type !== types[k]) place.type = types[k] as string;
    });
    row.node.toggleAttribute('data-midpoint', color === null);
    if (row.color !== null) {
      put(row.color, rgb !== null && tinted ? rgb.hex : (color as string));
      labelAs(row.color, words('color-text', { n: number }));
    }
    if (row.opacity !== null && rgb !== null) {
      put(row.opacity, String(Math.round(rgb.alpha * 100)));
      labelAs(row.opacity, words('opacity-text', { n: number }));
    }
    row.units = amounts.map((each) => (each === null ? '' : each[2] || '%'));
    row.places.forEach((place, k) => {
      put(place, amounts[k]?.[1] ?? (amounts[k] === null ? (tokens[k] as string) : ''));
      labelAs(place, words(color === null ? 'midpoint-text' : 'position-text', { n: number, unit: row.units[k] ?? '' }).replace(/,\s*$/, ''));
    });
    if (row.remove !== null) labelAs(row.remove, words(color === null ? 'remove-midpoint-text' : 'remove-text', { n: number }));
  };
  const handles = (g: Gradient, at: (number | null)[][]): void => {
    let n = 0;
    at.forEach((each, i) =>
      each.forEach((value, k) => {
        if (value === null) return;
        const handle = (bar.children[n++] as HTMLElement | undefined) ?? make('span', 'handle', bar);
        handle.style.left = `${Math.min(Math.max(value, 0), 1) * 100}%`;
        handle.dataset['at'] = `${i} ${k}`;
        handle.toggleAttribute('data-midpoint', g.items[i]?.color === null);
      }),
    );
    while (bar.children.length > n) bar.lastElementChild?.remove();
  };
  /** The colors, where every function in the text is a gradient's or a color's: a `url()` would be fetched. */
  const paint = (g: Gradient | null): void => {
    const safe = g !== null && drawable(g.text) && supports(g.text);
    probe.style.background = safe ? g.text : '';
    bar.style.backgroundImage = safe ? `${along(g)},${CHECKS}` : '';
  };
  const draw = (): void => {
    const text = field.value;
    const g = read(text);
    /** The field's own two: a `<fieldset>` around it turns ours off itself, and nothing is heard when it is enabled again. */
    panel.disabled = field.disabled || field.readOnly;
    paint(g);
    for (const node of [preview, bar, list, more]) node.hidden = g === null;
    /** An empty field is started from; a text that is no gradient is the author's. */
    add.disabled = g === null && text.trim() !== '';
    undo.hidden = undone === null || undone.after !== text;
    if (g === null) return;
    const at = positions(g);
    while (rows.length > g.items.length) rows.pop()?.node.remove();
    while (rows.length < g.items.length) rows.push(newRow());
    let stops = 0;
    let hints = 0;
    g.items.forEach((item, i) => fill(rows[i] as Row, g, item, at[i] as (number | null)[], item.color === null ? ++hints : ++stops));
    for (const [i, row] of rows.entries()) if (row.remove !== null) row.remove.disabled = g.items[i]?.color !== null && stops < 3;
    handles(g, at);

    const own = `${g.repeating ? 'repeating-' : ''}${g.kind}`;
    put(kind, own);
    /** Not in a drag: it asks the engine six times. */
    if (base === null)
      for (const option of kind.options) {
        const [, again, to] = /^(repeating-)?(\w+)$/.exec(option.value) as unknown as [string, string | undefined, Kind];
        option.disabled = option.value !== own && !supports(setKind(g, to, again !== undefined));
      }
    const turn = clause(g, g.kind === 'conic' ? 'from' : '');
    const given = turn?.replace(/^from\s+/i, '') ?? (clause(g, 'to') === null ? (g.kind === 'conic' ? '0deg' : '180deg') : '');
    const amount = AMOUNT.exec(given);
    const unit = amount?.[2] || 'deg';
    (angle.parentElement as HTMLElement).hidden = g.kind === 'radial';
    (angle.previousElementSibling as HTMLElement).textContent = words('angle-text', { unit });
    angle.dataset['unit'] = unit;
    put(angle, amount?.[1] ?? '');
    /** A corner or a `calc()` is shown, and stays until another is given. */
    angle.placeholder = amount === null ? (turn ?? clause(g, 'to') ?? '') : '';
    const degrees = amount === null ? null : Number(amount[1]) * ({ turn: 360, rad: 180 / Math.PI, grad: 0.9 }[unit.toLowerCase()] ?? 1);
    dial.style.setProperty('--_vera-gradient-editor-angle', `${degrees ?? 0}deg`);
    dial.toggleAttribute('data-empty', degrees === null);

    const center = clause(g, 'at');
    const [, x, y] = center === null ? ['', '50', '50'] : (CENTER.exec(center) ?? []);
    for (const [control, value] of [[across, x], [down, y]] as const) {
      (control.parentElement as HTMLElement).hidden = g.kind === 'linear';
      /** Another way to say it is the field's. */
      control.disabled = x === undefined;
      put(control, value ?? '');
    }
    const within = clause(g, 'in')?.replace(/^in\s+/i, '') ?? '';
    if ([...space.options].every(({ value }) => value !== within)) space.add(new win.Option(within, within));
    put(space, within);
  };

  /** Writes the text as the user would have, if the engine takes it. */
  const write = (text: string | null): boolean => {
    if (text === null || !supports(text)) return false;
    began ??= field.value;
    const same = field.value === text;
    if (!same) writeField(field, text);
    draw();
    if (!same) tellField(field, 'input');
    return true;
  };
  /** The gesture is over: the rows stand in the text's order, and what changed is told. */
  const settle = (): void => {
    base = null;
    typing = null;
    draw();
    /** The others move around the row with focus: a moved node loses it, and a Tab may be on its way out of it. */
    const still = rows.findIndex(({ node }) => node.matches(':focus-within'));
    if (rows.some(({ node }, i) => list.children[i] !== node))
      rows.forEach(({ node }, i) => {
        if (i !== still) list.insertBefore(node, i < still ? (rows[still] as Row).node : null);
      });
    const was = began;
    began = null;
    if (was !== null && field.value !== was) tellField(field, 'change');
  };
  /** The gradient that rows stand for. Null where the page has written the field meanwhile, with no event: that is drawn. */
  const standing = (text: string, its: Row[]): Gradient | null => {
    const g = read(text);
    if (g !== null && g.items.length === its.length) return g;
    draw();
    return null;
  };
  /** `row`'s place `k` at `to`, 0 to 1, from where the gesture began. */
  const shift = (from: Base, row: Row, k: number, to: number): void => {
    const g = standing(from.text, from.rows);
    const index = from.rows.indexOf(row);
    const moved = g === null ? null : move(g, index, k, to);
    if (g === null || moved === null || !supports(moved.text)) return;
    rows = [...from.rows];
    if (moved.index !== index) {
      /** The stops trade places; the hints keep theirs. */
      const slots = g.items.flatMap(({ color }, i) => (color === null ? [] : [i]));
      const order = slots.filter((i) => i !== index);
      order.splice(slots.indexOf(moved.index), 0, index);
      slots.forEach((slot, n) => (rows[slot] = from.rows[order[n] as number] as Row));
    }
    write(moved.text);
  };
  const rowOf = (target: EventTarget | null): Row | undefined => rows.find(({ node }) => node.contains(target as Node));
  const enter = (): Base => (base ??= { text: field.value, rows: [...rows] });

  const colorAt = (g: Gradient, to: number): string => {
    const [a, b, part] = around(g, to);
    return between(asked, probe, a, b, part, clause(g, 'in')?.replace(/^in\s+/i, '') ?? '');
  };
  const inserted = (g: Gradient, to: number): Moved => insert(g, to, colorAt(g, to));
  const newRow = (): Row => ({ node: make('li', 'stop', list), shape: '-', color: null, opacity: null, places: [], units: [], remove: null });
  /** The new stop's row, filled by the next draw. A band it parts has one more after it, for its other half. */
  const addRow = (index: number, more: number): Row => {
    const row = newRow();
    rows.splice(index, 0, row, ...Array.from({ length: more - 1 }, newRow));
    return row;
  };
  const added = (g: Gradient, text: string): number => (read(text) as Gradient).items.length - g.items.length;
  const focusRow = (row: Row | undefined): void => (row?.places[0] ?? row?.color ?? row?.remove)?.focus({ preventScroll: true });
  const onAdd = (): void => {
    const g = read(field.value);
    if (g === null) {
      if (write(START)) settle();
      return focusRow(rows[0]);
    }
    const { text, index } = inserted(g, widest(g));
    if (!supports(text)) return;
    const row = addRow(index, added(g, text));
    write(text);
    settle();
    focusRow(row);
  };
  /** `before` is what an undo brings back. */
  const take = (row: Row, before: string): boolean => {
    const g = standing(field.value, rows);
    const index = rows.indexOf(row);
    if (g === null || index < 0) return false;
    const left = remove(g, index);
    if (left === null || !supports(left)) return false;
    /** A hint can go with it: the rows that stay are those of the same items. */
    const gone = g.items.length - (read(left) as Gradient).items.length;
    rows.splice(index, 1)[0]?.node.remove();
    if (gone > 1) for (const each of rows.splice(Math.max(index - 1, 0), gone - 1)) each.node.remove();
    undone = { before, after: left };
    write(left);
    settle();
    focusRow(rows[Math.min(index, rows.length - 1)]);
    return true;
  };
  const onClick = (event: MouseEvent): void => {
    const target = (event.target as Element).closest('button');
    /** In a label around everything a press on what is no control would go on to the field. */
    const own = (event.target as Element).closest('input,select,button,label');
    if (own === null || !panel.contains(own)) event.preventDefault();
    if (target === null || off()) return;
    if (target === add) return onAdd();
    if (target === undo && undone !== null) {
      const { before } = undone;
      undone = null;
      add.focus({ preventScroll: true });
      if (write(before)) settle();
      return;
    }
    const row = rowOf(target);
    if (row !== undefined && target === row.remove) take(row, field.value);
  };

  /** What a control of the list or of the options says. */
  const edit = (control: HTMLInputElement | HTMLSelectElement): void => {
    const row = rowOf(control);
    const { value } = control;
    if (row !== undefined) {
      const from = enter();
      const g = standing(from.text, from.rows);
      if (g === null) return;
      const index = from.rows.indexOf(row);
      const k = row.places.indexOf(control as HTMLInputElement);
      /**
       * The native color and its opacity are one color: each writes it with the other's part, as "#rrggbb" or "#rrggbbaa". Known by the
       * row and the value, not the input's type: an engine with no color input makes it a text, where another color may be typed.
       */
      if (control === row.opacity || (control === row.color && row.opacity !== null && /^#[0-9a-f]{6}$/i.test(value))) {
        const token = g.items[index]?.color;
        const now = token === null || token === undefined ? null : opaque(asked, slice(g, token));
        const alpha = control === row.opacity ? Number(value) / 100 : (now?.alpha ?? 1);
        const hex = control === row.color ? value : now?.hex;
        if (value !== '' && hex !== undefined && Number.isFinite(alpha)) write(setColor(g, index, withAlpha(hex, Math.min(Math.max(alpha, 0), 1))));
      }
      /** One word that is a color: "red 10%" would be two tokens. */
      else if (k < 0) {
        const text = value.trim();
        if (text !== '' && (win.CSS?.supports === undefined || win.CSS.supports('color', text))) write(setColor(g, index, text));
      } else if (control.type === 'text') {
        if (isToken(value)) write(setPlace(g, index, k, value.trim()));
      }
      else if (value !== '') {
        if (row.units[k] === '%') shift(from, row, k, Number(value) / 100);
        else write(setPlace(g, index, k, `${value}${row.units[k]}`));
      }
      return;
    }
    const g = read(field.value);
    if (g === null || (value === '' && control !== space)) return;
    if (control === kind) write(setKind(g, value.replace('repeating-', '') as Kind, value.startsWith('repeating-')));
    else if (control === space) write(setClause(g, 'in', value === '' ? '' : `in ${value}`));
    else if (control === angle) write(turned(g, `${value}${angle.dataset['unit']}`));
    else if (across.value !== '' && down.value !== '') write(setClause(g, 'at', `at ${across.value}% ${down.value}%`));
  };
  const turned = (g: Gradient, value: string): string => (g.kind === 'conic' ? setClause(g, 'from', `from ${value}`) : setClause(g, '', value));
  /** Our controls' own events stay here: the page listens to its field. */
  const onControl = (event: Event): void => {
    event.stopPropagation();
    if (event.type === 'input') {
      typing = event.target;
      if (!off()) edit(event.target as HTMLInputElement | HTMLSelectElement);
    } else settle();
  };
  /** Typed and typed back: the engine tells of no change, and the gesture is over all the same. */
  const onLeave = (): void => {
    if (typing !== null && held === null) settle();
  };
  const onField = (event: Event): void => {
    if (event.target !== field) return;
    if (event.type === 'input') {
      /** Ours is drawn already. */
      if (began === null) draw();
      return;
    }
    began = null;
    sync();
  };

  /** A text that is no background is left as typed, and marked. */
  const sync = (): void => {
    const bad = field.value.trim() !== '' && !supports(field.value);
    /** Written as it turns bad and given back as it turns good, not at each key: a reader is told once. */
    if (bad) {
      if (!field.hasAttribute('aria-invalid')) marks.write(field, 'aria-invalid', 'true');
    } else if (marks.isOurs(field, 'aria-invalid')) marks.undo(field, 'aria-invalid');
    draw();
  };

  /** Which row a press took, and which of its places; what Escape brings back; and whether it is far enough off to go. */
  let held: { row: Row; k: number; was: Base; away: boolean; made: boolean } | null = null;
  const barAt = ({ clientX }: PointerEvent): number => {
    const { left, width } = bar.getBoundingClientRect();
    return Math.min(Math.max((clientX - left) / width, 0), 1);
  };
  const dropBar = dragOn(bar, {
    start: (event) => {
      const g = off() ? null : standing(field.value, rows);
      if (g === null) return false;
      const was: Base = { text: field.value, rows: [...rows] };
      const [i, k] = (event.target as HTMLElement).dataset['at']?.split(' ').map(Number) ?? [];
      let row = rows[i ?? -1];
      const made = row === undefined;
      if (row === undefined) {
        const { text, index } = inserted(g, barAt(event));
        if (!supports(text)) return false;
        row = addRow(index, added(g, text));
        write(text);
      }
      base = { text: field.value, rows: [...rows] };
      held = { row, k: k ?? 0, was, away: false, made };
      /** The bar has no focus of its own: the keys go on in the list. */
      (row.places[held.k] ?? row.places[0] ?? row.remove)?.focus({ preventScroll: true });
      return true;
    },
    move: (event) => {
      if (held === null || base === null || off()) return false;
      const { top, bottom } = bar.getBoundingClientRect();
      const g = standing(base.text, base.rows);
      if (g === null) return false;
      const left = event.clientY < top - OFF || event.clientY > bottom + OFF ? remove(g, base.rows.indexOf(held.row)) : null;
      held.away = left !== null && held.k === 0;
      /** It only looks gone: coming back brings it back. */
      bar.toggleAttribute('data-away', held.away);
      if (held.away) paint(read(left as string));
      else shift(base, held.row, held.k, barAt(event));
      const at = rows.indexOf(held.row);
      for (const handle of bar.children) handle.toggleAttribute('data-held', (handle as HTMLElement).dataset['at'] === `${at} ${held.k}`);
      return true;
    },
    end: (back) => {
      if (held === null) return;
      const { row, was, away, made } = held;
      held = null;
      bar.removeAttribute('data-away');
      for (const handle of bar.children) handle.removeAttribute('data-held');
      /** One this press made, let go off the bar, never was. */
      if (back || (away && made)) {
        for (const each of rows) if (!was.rows.includes(each)) each.node.remove();
        rows = [...was.rows];
        write(was.text);
      } else if (away && !off() && take(row, was.text)) return;
      settle();
    },
  });
  let dialed: string | null = null;
  const dropDial = dragOn(dial, {
    start: (event) => {
      if (off() || read(field.value) === null) return false;
      dialed = field.value;
      angle.focus({ preventScroll: true });
      turnTo(event);
      return true;
    },
    move: (event) => !off() && turnTo(event),
    end: (back) => {
      if (back && dialed !== null) write(dialed);
      settle();
    },
  });
  /** Up is 0 and it goes with the clock, as CSS counts. Shift goes by 15. */
  const turnTo = (event: PointerEvent): boolean => {
    const { left, top, width, height } = dial.getBoundingClientRect();
    const by = event.shiftKey ? 15 : 1;
    const degrees = (Math.atan2(event.clientX - left - width / 2, top + height / 2 - event.clientY) * 180) / Math.PI;
    const g = read(field.value);
    if (g !== null) write(turned(g, `${(Math.round(degrees / by) * by + 360) % 360}deg`));
    return g !== null;
  };

  const dropReset = onReset(
    host,
    () => field.form,
    () => {
      began = null;
      sync();
    },
  );
  const observer = new win.MutationObserver(draw);
  observer.observe(field, { attributes: true, attributeFilter: ['disabled', 'readonly', 'value'] });
  host.append(panel);
  /** A task later, so a `<vera-field>` around it has labeled the field. */
  const naming = win.setTimeout(() => {
    if (!panel.hasAttribute('aria-label')) name();
  }, 0);
  sync();
  for (const type of ['input', 'change'] as const) {
    field.addEventListener(type, onField);
    panel.addEventListener(type, onControl);
  }
  panel.addEventListener('click', onClick);
  panel.addEventListener('focusout', onLeave);
  return () => {
    win.clearTimeout(naming);
    dropReset();
    dropBar();
    dropDial();
    observer.disconnect();
    for (const type of ['input', 'change'] as const) field.removeEventListener(type, onField);
    panel.remove();
    marks.giveBack();
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the rules and serves the field. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
      host.setAttribute(MARK, '');
      const release = serveFound(
        host,
        () => ({ field: fieldIn(host) }),
        ({ field }) => (field === null ? null : serve(host, field)),
        ({ field }) => {
          if (!__DEV__) return;
          if (field === null) console.warn(diagnostic('gradient-editor', `<${host.localName}>`, 'gradient-editor-no-field', __DEV__ && PROSE['gradient-editor-no-field']()));
        },
      );
      return () => {
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
