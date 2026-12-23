/** One mistake found. `code` names it for good; `level` decides the exit code. */
export type Problem = { code: string; level: 'error' | 'warning'; file: string; line: number; column: number; subject: string; message: string; fix: string };
/** What a run read, and what it could not, so a silence is never taken for an answer. */
export type Report = {
  version: string;
  problems: Problem[];
  /** Vera's packages met in the pages, the modules or the lockfile. */
  packages: string[];
  read: { pages: number; modules: number; lockfile: string | null };
  notRead: { file: string; line: number; why: string }[];
};

/** By key, in the order each key is met. (`Map.groupBy` is newer than the library this repository's own type check reads.) */
export const grouped = <Item>(items: Item[], keyOf: (item: Item) => string): Map<string, Item[]> => {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
};

/** Files named before the rest are counted. The JSON names them all. */
const NAMED = 5;
const listed = (places: string[]): string => places.slice(0, NAMED).join(', ') + (places.length > NAMED ? ` and ${places.length - NAMED} more` : '');
const many = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

/**
 * Why a run has no answer, or undefined when it has one: a folder with nothing of Vera's in it, or one whose every page and
 * module was there and could not be read. A lockfile alone is an answer when it lists something of Vera's.
 */
const unanswered = ({ packages, read, notRead }: Report): string | undefined =>
  read.pages + read.modules === 0 && notRead.length > 0 ? 'no page or module could be read'
  : packages.length === 0 ? "nothing of Vera's was found"
  : undefined;

/** 0: no error, warnings allowed. 1: an error. 2: no answer (`unanswered`), which is never a 0. */
export const exitCodeOf = (report: Report): 0 | 1 | 2 =>
  report.problems.some(({ level }) => level === 'error') ? 1 : unanswered(report) ? 2 : 0;

/** A file may be named, and a parser's message may quote, what would color or rewrite a terminal: a control or a direction mark is written out. */
export const plain = (text: string): string =>
  text.replace(/[\p{Cc}\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu, (each) => `\\u${each.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** The report for a person: a line a problem, by file and place, then what was read and what was not. */
export const printed = (report: Report): string => {
  const { problems, read, notRead } = report;
  const at = ({ file, line }: { file: string; line: number }): string => `${file}:${line}`;
  const order = (a: Problem, b: Problem): number => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line || a.column - b.column);
  const errors = problems.filter(({ level }) => level === 'error').length;
  const why = unanswered(report);
  /** By reason, since one missing parser is the reason for every module. */
  const unread = [...grouped(notRead, (each) => each.why)].map(([reason, files]) => `${listed(files.map(at))} (${reason})`).join('; ');
  const files = [read.pages && many(read.pages, 'page'), read.modules && many(read.modules, 'module'), read.lockfile].filter(Boolean);
  return [
    ...[...problems].sort(order).map((p) => `${at(p)}  ${p.level === 'warning' ? 'warning: ' : ''}${p.message} ${p.fix} (${p.code})`),
    `${many(errors, 'error')}, ${many(problems.length - errors, 'warning')}. Read: ${files.join(', ') || 'nothing'}.` +
      (notRead.length ? ` Not read: ${unread}.` : '') +
      (why ? ` No answer: ${why}.` : ''),
  ].map(plain).join('\n');
};
