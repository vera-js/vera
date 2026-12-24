/**
 * **Events that go on over days**: where each of their parts stands, and the nodes of ours for the parts after the first. The page's own node is stretched to the
 * end of its row of days; only a part in a later row, or in a day of hours, is a box of ours. It is `aria-hidden` and no tab stop, since the event itself is in
 * the list and the day's name counts it, and a press on it presses the event.
 */
import { borrowStyle, parseDay } from '@verajs/components-utils';
import { eventsOf, lastDay } from './days.js';
import { columnsOf } from './hours.js';
import type { SchedulerDay } from './views.js';
import { ownName } from './words-on.js';

/** A part over `span` days from the day `at`, in a line that no other part of its row has. `first`: the page's own node; `last`: the event ends in it. */
export type Part = { event: HTMLElement; at: number; span: number; line: number; first: boolean; last: boolean };

/** The parts in a range cut into rows of `every` days, the first of them from the day `begin`, of the events that `takes` answers true for. */
export const partsOf = (days: readonly SchedulerDay[], [from, to]: readonly [number, number], every: number, takes: (event: HTMLElement, until: number, day: number) => boolean, begin = from): Part[] => {
  const rows = new Map<number, Part[]>();
  for (const each of days) {
    const day = parseDay(each.day) as number;
    for (const event of eventsOf(each)) {
      const until = Math.max(day, lastDay(event) ?? day);
      if (event.hidden || !takes(event, until, day)) continue;
      for (let row = begin + Math.floor((Math.max(day, from) - begin) / every) * every; row <= Math.min(until, to); row += every) {
        const at = Math.max(day, row, from);
        const span = Math.min(until, to, row + every - 1) - at + 1;
        const part = { event, at, span, line: 0, first: at === day, last: at + span - 1 === until };
        rows.set(row, [...(rows.get(row) ?? []), part]);
      }
    }
  }
  for (const row of rows.values()) columnsOf(row.map(({ at, span }) => [at, at + span])).forEach(({ column }, index) => (row[index].line = column));
  return [...rows.values()].flat();
};

/** How many lines each day of the range keeps free: up to the last one that is taken in it. */
export const linesOf = (parts: readonly Part[]): Map<number, number> => {
  const lines = new Map<number, number>();
  for (const { at, span, line } of parts) for (let day = at; day < at + span; day++) lines.set(day, Math.max(lines.get(day) ?? 0, line + 1));
  return lines;
};

/** What our box stands for. On the node, so that the element and a view of another bundle agree; `_$`, so no build mangles it. */
type Later = HTMLElement & { _$veraEvent$?: HTMLElement };
export const eventOf = (node: Element | null): HTMLElement | null => (node?.closest('[data-vera-own="later"]') as Later | null)?._$veraEvent$ ?? null;

/** What a view writes on events, and gives back on those that it did not write again. `marks` are attributes of ours. */
export type Painter = {
  begin: () => void;
  /** `ends`: the event ends in this part, and has its edge there. */
  write: (node: HTMLElement, values: Readonly<Record<string, number>>, mark?: string, ends?: boolean) => void;
  /** Our box for a part, in a day's list, with the event's name in it. */
  later: (event: HTMLElement, at: number, list: HTMLElement) => HTMLElement;
  end: () => void;
};

/** Only where it differs: the same value written again has an engine style the node, and for a list all in it, anew. */
export const putStyle = (node: HTMLElement, borrowed: ReturnType<typeof borrowStyle>, name: string, value: string): void => {
  if (node.style.getPropertyValue(name) !== value) borrowed.write(name, value);
};

export const painter = (): Painter => {
  type Held = { style: ReturnType<typeof borrowStyle>; mark: string | undefined; names: string };
  let before = new Map<HTMLElement, Held>();
  let now = new Map<HTMLElement, Held>();
  let boxes = new Map<string, Later>();
  let kept = new Map<string, Later>();
  /** Weak: a framework renders events anew, and the view may stand for days. */
  const ids = new WeakMap<HTMLElement, number>();
  let count = 0;
  const drop = (node: HTMLElement, { style, mark }: Held): void => {
    style.giveBack();
    if (mark !== undefined) node.removeAttribute(mark);
    node.removeAttribute('data-vera-ends');
  };
  return {
    begin: () => {
      before = now;
      now = new Map();
      kept = boxes;
      boxes = new Map();
    },
    write: (node, values, mark, ends = false) => {
      const names = Object.keys(values).join();
      let held = before.get(node);
      /** Another kind of part now: what the last one had is not this one's. */
      if (held !== undefined && (held.mark !== mark || held.names !== names)) {
        drop(node, held);
        held = undefined;
      }
      before.delete(node);
      held ??= { style: borrowStyle(node), mark, names };
      now.set(node, held);
      for (const [name, value] of Object.entries(values)) putStyle(node, held.style, name, String(value));
      if (mark !== undefined && !node.hasAttribute(mark)) node.setAttribute(mark, '');
      node.toggleAttribute('data-vera-ends', ends);
    },
    later: (event, at, list) => {
      if (!ids.has(event)) ids.set(event, count++);
      const key = `${ids.get(event)} ${at}`;
      let box = kept.get(key);
      kept.delete(key);
      if (box === undefined) {
        box = list.ownerDocument.createElement('li');
        box.setAttribute('data-vera-own', 'later');
        box.setAttribute('data-vera-part', 'later');
        box.setAttribute('aria-hidden', 'true');
        box._$veraEvent$ = event;
      }
      boxes.set(key, box);
      const name = ownName(event);
      if (box.textContent !== name) box.textContent = name;
      if (box.parentNode !== list) list.append(box);
      return box;
    },
    end: () => {
      for (const [node, held] of before) drop(node, held);
      for (const box of kept.values()) box.remove();
      before.clear();
      kept.clear();
    },
  };
};
