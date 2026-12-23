/**
 * **The headings of a text, and a section's move past its neighbor.** Pure: text in, positions out. Read from the text and not from the editor's tree, which is made only
 * as far as the text on the screen and a little on.
 */
import { spansOf } from '../markdown-editor/inline.js';
import { endOf, fencesOf, frontOf, lineAt } from '../markdown-editor/lines.js';
import type { Line } from '../markdown-editor/lines.js';
import type { MarkdownChange, MarkdownState } from '../markdown-editor/commands.js';

export type MarkdownHeading = {
  /** Where its line begins. */
  at: number;
  level: number;
  /** Its words without their signs. */
  text: string;
  /** In no quote and no list: it has a section. */
  isTop: boolean;
  /** `===` or `---` under it makes it one. */
  isUnderlined: boolean;
};

/** A line that may be a heading, or the one under the words of one. One way to match each sign, so a long line of them is read once. */
const MAYBE = /^(?:[ \t>+*-]|\d{1,9}[.)])*#{1,6}(?=[ \t]|$)|^[ >]*(?:=+|-+)[ \t]*$/gm;
const DIVIDER = /^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
/** Four spaces make code of a line that is in no list. */
const CODE = /^(?: {0,3}\t| {4})/;
/** Whether words on a line go on with those of an item or a quote above, wherever they begin: a line under them is a divider then. */
const goesOn = (text: string, { from, quoted }: Line): boolean => {
  for (let at = from; at > 0; ) {
    const above = lineAt(text, at - 1);
    /** What `===` is under is no heading where it goes on itself. */
    if (above.under !== above.to) return goesOn(text, above);
    /** An empty line, a heading or a divider ends them. */
    if (above.words >= above.to || above.heading > 0 || DIVIDER.test(text.slice(above.quoted, above.to))) return false;
    if (above.list !== null || above.quoted - above.from !== quoted - from) return true;
    at = above.from;
  }
  return false;
};
/** Longer ones are read this far. */
const LONG = 500;

const wordsOf = (text: string, from: number, end: number): string => {
  let out = '';
  let at = from;
  const signs = spansOf(text, from, end).flatMap(({ open, close }) => [open, close]).sort((a, b) => a[0] - b[0]);
  for (const [start, stop] of signs) {
    out += text.slice(at, start);
    at = Math.max(at, stop);
  }
  /** An image's words are its own, and a backslash is not one. */
  return (out + text.slice(at, end)).replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\\([!-/:-@[-`{-~])/g, '$1').trim();
};

export const headingsOf = (text: string): MarkdownHeading[] => {
  const found: MarkdownHeading[] = [];
  const front = frontOf(text);
  const fences = fencesOf(text);
  let fence = 0;
  for (const { index } of text.matchAll(MAYBE)) {
    while (fence < fences.length && fences[fence][1] < index) fence++;
    if (index < front || (fence < fences.length && index >= fences[fence][0])) continue;
    let line = lineAt(text, index);
    const isUnderlined = line.heading === 0;
    if (isUnderlined) {
      /** Right under a fence's last line there are no words. */
      if (index === 0 || (fence > 0 && fences[fence - 1][1] === index - 1)) continue;
      line = lineAt(text, index - 1);
      if (line.heading === 0 || line.under !== endOf(text, index) || goesOn(text, line)) continue;
    }
    const { from, to, quoted, list, heading: level, words } = line;
    if (list === null && CODE.test(text.slice(quoted, words))) continue;
    const end = isUnderlined ? to : words + text.slice(words, to).replace(/(?:^|[ \t]+)#+[ \t]*$/, '').length;
    found.push({ at: from, level, text: wordsOf(text, words, Math.min(end, words + LONG)), isTop: quoted === from && list === null, isUnderlined });
  }
  return found;
};

/** The blank lines, and the last line's own end, that stand after a section's last words. */
const gapOf = (section: string): string => /\s*$/.exec(section)![0];

/** The section the caret is in, a heading with all that is under it, one place up or down among those of its level under the same heading. Null where there is none to pass. */
export const movedSection = ({ text, from, to }: MarkdownState, up: boolean): MarkdownChange | null => {
  const all = headingsOf(text);
  const tops = all.filter(({ isTop }) => isTop);
  const own = tops.filter(({ at }) => at <= from).length - 1;
  if (own < 0) return null;
  const { level } = tops[own];
  /** Where the section of the heading at `index` ends: the index of the next one that is no part of it. */
  const after = (index: number): number => {
    let next = index + 1;
    while (next < tops.length && tops[next].level > level) next++;
    return next;
  };
  let first = own;
  if (up) {
    do first--;
    while (first >= 0 && tops[first].level > level);
    if (first < 0) return null;
  }
  const second = after(first);
  if (second >= tops.length || tops[first].level !== level || tops[second].level !== level) return null;
  const last = after(second);
  const [begins, middle, ends] = [tops[first].at, tops[second].at, last < tops.length ? tops[last].at : text.length];
  const [above, below] = [text.slice(begins, middle), text.slice(middle, ends)];
  /** A fence that nothing closes would take in what comes after it. */
  if (fencesOf(below).some(([start, end]) => end === below.length && !/\n[ \t]*(?:`{3,}|~{3,})[ \t]*$/.test(below.slice(start, end)))) return null;
  const [gap, tail] = [gapOf(above), gapOf(below)];
  /** With no blank line between, words would go on into a heading that is told only by the line under it. */
  const wide = (space: string, next: MarkdownHeading | undefined): string => (next?.isUnderlined === true && !/\n[ \t]*\n/.test(space) ? `${space}\n` : space);
  const between = wide(gap, tops[first]);
  const lead = tops[second].isUnderlined && begins > 0 ? wide(gapOf(text.slice(0, begins)), tops[second]).slice(gapOf(text.slice(0, begins)).length) : '';
  const insert = lead + below.slice(0, below.length - tail.length) + between + above.slice(0, above.length - gap.length) + (last < tops.length ? wide(tail, tops[last]) : tail);
  const shift = lead.length + (up ? begins - middle : below.length - tail.length + between.length);
  /** A heading right under a divider on the first line would begin front matter. */
  if (frontOf(text.slice(0, begins) + insert + text.slice(ends)) !== frontOf(text)) return null;
  const [start, stop] = up ? [middle, ends] : [begins, middle];
  const place = (at: number): number => Math.min(Math.max(start, Math.min(at, stop)) + shift, begins + insert.length);
  return { from: begins, to: ends, insert, select: [place(from), place(to)] };
};
