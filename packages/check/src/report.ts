/** One mistake found. `code` names it for good; `level` decides the exit code. */
export type Problem = { code: string; level: 'error' | 'warning'; file: string; line: number; column: number; subject: string; message: string; fix: string };
/** What a run read, and what it could not, so a silence is never taken for an answer. */
export type Report = {
  version: string;
  problems: Problem[];
  read: { pages: number; modules: number; lockfile: string | null };
  notRead: { file: string; line: number; why: string }[];
};

const many = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

/**
 * 0: no error, warnings allowed. 1: an error. 2: nothing was read, so there is no answer. An empty scan never says 0.
 */
export const exitCodeOf = ({ problems, read }: Report): 0 | 1 | 2 =>
  problems.some(({ level }) => level === 'error') ? 1 : read.pages + read.modules === 0 && read.lockfile === null ? 2 : 0;

/** The report for a person: a line a problem, by file and place, then what was read and what was not. */
export const printed = (report: Report): string => {
  const { problems, read, notRead } = report;
  const at = ({ file, line }: { file: string; line: number }): string => `${file}:${line}`;
  const order = (a: Problem, b: Problem): number => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line || a.column - b.column);
  const errors = problems.filter(({ level }) => level === 'error').length;
  const files = [read.pages && many(read.pages, 'page'), read.modules && many(read.modules, 'module'), read.lockfile].filter(Boolean);
  return [
    ...[...problems].sort(order).map((p) => `${at(p)}  ${p.level === 'warning' ? 'warning: ' : ''}${p.message} ${p.fix} (${p.code})`),
    `${many(errors, 'error')}, ${many(problems.length - errors, 'warning')}. Read: ${files.join(', ') || 'nothing'}.` +
      (notRead.length ? ` Not read: ${notRead.map((n) => `${at(n)} (${n.why})`).join(', ')}.` : ''),
  ].join('\n');
};
