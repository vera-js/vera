/**
 * **A rich paste as Markdown, for a plugin of <vera-markdown-editor>**: what a web page, Word or Google Docs puts beside the plain text becomes the
 * Markdown that says the same. It is read in a document that runs and loads nothing, and only what Markdown has a sign for is kept. Text that has
 * none of it is left to the browser's own paste, so words alone come in as they are.
 *
 * What the signs would be read as is escaped, and only that: `snake_case` and `2 * 3` stay as they look.
 */
import { written } from '../markdown-editor/address.js';
import { fencesOf, lineAt } from '../markdown-editor/lines.js';
import { spansOf } from '../markdown-editor/inline.js';
import type { MarkdownChange, MarkdownPlugin, MarkdownState } from '../types.js';

/** Words of one look. `raw` is Markdown already: a picture, or a line break. */
type Run = { text: string; marks: string; href: string; raw: boolean };
type Block = {
  text: string;
  kind: 'words' | 'list' | 'other';
  /** Word's lists are paragraphs with a level: the numbers so far, by level, and how wide each level's sign is. */
  levels?: { count: number; width: number }[];
};
/** Whether anything was met that plain text would lose. */
type Read = { rich: boolean };

const BLOCK = new Set(
  'ADDRESS ARTICLE ASIDE BLOCKQUOTE CAPTION CENTER DD DETAILS DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR LEGEND LI MAIN NAV OL P PRE SECTION SUMMARY TABLE TD TH TR UL'.split(' '),
);
const BLOCKS = [...BLOCK].join().toLowerCase();
/** No words of the page's: nobody sees them, or they are a control's ("Copy" on a code block). */
const LEFT_OUT = new Set('SCRIPT STYLE TITLE TEMPLATE NOSCRIPT IFRAME OBJECT SVG HEAD META LINK SELECT TEXTAREA INPUT BUTTON AUDIO VIDEO CANVAS'.split(' '));
/** Deeper than any text a person wrote: from here on the words alone. */
const DEEP = 100;

const styleOf = (node: Element): string => node.getAttribute('style') ?? '';
/** Word writes a list's sign into the text, marked so. An svg's tag name is in small letters. */
const isNoWords = (node: Element): boolean => LEFT_OUT.has(node.tagName.toUpperCase()) || /mso-list:\s*ignore/i.test(styleOf(node));
const TITLES = 'h1,h2,h3,h4,h5,h6,dt';
/** The questions of an FAQ are buttons in its headings, or around them: where a heading has no other words, its button's are the heading. */
const isTitle = (node: Element): boolean => {
  if (node.tagName !== 'BUTTON') return false;
  const title = node.closest(TITLES);
  if (title === null) return node.querySelector(TITLES) !== null;
  const rest = title.cloneNode(true) as Element;
  for (const el of rest.querySelectorAll('*')) if (isNoWords(el)) el.remove();
  return !/\p{L}/u.test(rest.textContent ?? '');
};
const leftOut = (node: Element): boolean => isNoWords(node) && !isTitle(node);
/** Mail and social sites draw an emoji as a picture named by it. */
const EMOJI = /^(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u{e0020}-\u{e007f}]|\u200d|\ufe0f|[\d#*]\ufe0f?\u20e3)+$/u;

/** The marks around a node's words: its tag's and its style's, which is all that Google Docs gives. A weight taken off is taken off. */
const marksIn = (node: Element, marks: string): string => {
  const { fontWeight = '', fontStyle = '', textDecoration = '' } = (node as HTMLElement).style ?? {};
  const tag = node.tagName;
  const weight = fontWeight === 'bold' || fontWeight === 'bolder' ? 700 : fontWeight === 'normal' || fontWeight === 'lighter' ? 400 : Number(fontWeight);
  const now = new Set(marks);
  const say = (mark: string, on: boolean | null): void => void (on === null || (on ? now.add(mark) : now.delete(mark)));
  say('b', weight > 0 ? weight >= 600 : tag === 'B' || tag === 'STRONG' || null);
  say('i', fontStyle !== '' ? fontStyle !== 'normal' : tag === 'I' || tag === 'EM' || tag === 'CITE' || null);
  say('s', textDecoration.includes('line-through') || tag === 'S' || tag === 'DEL' || tag === 'STRIKE' || null);
  say('c', tag === 'CODE' || tag === 'KBD' || tag === 'SAMP' || tag === 'TT' || null);
  return [...now].join('');
};

const ADDRESS = /^(?:https?:|mailto:|tel:)/i;

/** An address in the words is left as it is; of the rest, what would be read as a sign gets a backslash. */
const escaped = (text: string): string =>
  text
    .split(/(https?:\/\/\S+)/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/\\(?=[!-/:-@[-`{-~])|[`[\]]|~~|<(?=[a-z/!?])|&(?=#?\w+;)/gi, '\\$&')
            .replace(/(?<!\s)\*|\*(?!\s)/g, '\\*')
            .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_'),
    )
    .join('');
/** What starts a line and would be read as a heading, a list, a quote, a divider or a fence. */
const startEscaped = (text: string): string => text.replace(/^(#{1,6}(?=\s|$)|>|[-+](?=\s|$)|-{2,}\s*$|=+\s*$|~{3})/gm, '\\$1').replace(/^(\d{1,9})([.)])(?=\s|$)/gm, '$1\\$2');

/** The signs stand right at the words: one beside a space is none, and one between a full stop and a letter is none either. */
const signed = (sign: string, text: string, after: string): string => {
  const [, before, words, space] = /^(\s*)([^]*?)(\s*)$/.exec(text)!;
  if (words === '') return text;
  const point = /[\p{L}\p{N}]/u.test(after) && space === '' ? /[.,:;!?)]+$/.exec(words)?.[0] ?? '' : '';
  return point.length === words!.length ? text : `${before}${sign}${words!.slice(0, words!.length - point.length)}${sign}${point}${space}`;
};
type Signs = readonly (readonly [mark: string, sign: string])[];
const SIGNS: Signs = [['b', '**'], ['i', '*'], ['s', '~~']];
const UNDERSCORED: Signs = [['b', '**'], ['i', '_'], ['s', '~~']];

const plainOf = ({ text, marks, raw }: Run): string => {
  if (raw) return text;
  if (!marks.includes('c')) return escaped(text);
  const ticks = '`'.repeat(1 + Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length)));
  const pad = /^`|`$/.test(text) ? ' ' : '';
  return text.trim() === '' ? text : signed(`${ticks}${pad}`, text, '').replace(new RegExp(`${pad}${ticks}(\\s*)$`), `${pad}${ticks}$1`);
};
/** The runs cut where `same` changes, each stretch with whether it has it. */
const cut = (runs: Run[], key: (run: Run) => string): [key: string, runs: Run[]][] => {
  const found: [string, Run[]][] = [];
  for (const run of runs) {
    const last = found[found.length - 1];
    if (last !== undefined && last[0] === key(run)) last[1].push(run);
    else found.push([key(run), [run]]);
  }
  return found;
};
const marked = (runs: Run[], signs: Signs, after = '', depth = 0): string => {
  const [mark, sign] = signs[depth] ?? [];
  if (mark === undefined || sign === undefined) return cut(runs, ({ raw, marks }) => (raw ? 'raw' : marks)).map(([key, some]) => (key === 'raw' ? some.map(plainOf).join('') : plainOf({ ...some[0]!, text: some.map(({ text }) => text).join('') }))).join('');
  const parts = cut(runs, ({ marks }) => String(marks.includes(mark)));
  return parts
    .map(([on, some], i) => {
      const next = parts[i + 1]?.[1][0]!.text[0] ?? after;
      const inner = marked(some, signs, next, depth + 1);
      return on === 'true' ? signed(sign, inner, next) : inner;
    })
    .join('');
};

/** A letter, a space or a point for each character: all that decides what a sign beside it is. */
const shapeOf = (text: string): string => text.replace(/\s/g, ' ').replace(/[\p{L}\p{N}]/gu, 'a').replace(/[^a ]/g, '.');
const KINDS: Record<string, string> = { bold: 'b', italic: 'i', strike: 's' };
/** Whether the signs would be read as these looks on these words, by the editor's own reading of a line. */
const readsAs = (runs: Run[], signs: Signs, before: string, after: string): boolean => {
  const shapes = runs.map((run) => ({ ...run, text: shapeOf(run.text), marks: run.marks.replace('c', ''), raw: false }));
  const text = shapeOf(before) + marked(shapes, signs, shapeOf(after)) + shapeOf(after);
  const spans = spansOf(text, 0, text.length);
  const want = [...shapeOf(before)].map((char) => [char, '']);
  for (const { text: words, marks } of shapes) for (const char of words) want.push([char, [...marks].sort().join('')]);
  want.push(...[...shapeOf(after)].map((char) => [char, '']));
  let n = 0;
  for (let at = 0; at < text.length; at++) {
    if (spans.some(({ open, close }) => (at >= open[0] && at < open[1]) || (at >= close[0] && at < close[1]))) continue;
    const [char, marks] = want[n++] ?? [];
    if (text[at] !== char) return false;
    /** What a space or a point at an edge looks like is nothing to anybody. */
    if (char === 'a' && marks !== spans.filter(({ open, close }) => at >= open[1] && at < close[0]).map(({ kind }) => KINDS[kind]).sort().join('')) return false;
  }
  return n === want.length;
};
/** The looks as signs. Where words of several looks touch, no signs may say it: then the fewer looks that can be said, and never a stray sign. */
const looked = (runs: Run[]): string => {
  const stretches: Run[][] = [[]];
  for (const run of runs) {
    stretches[stretches.length - 1]!.push(run);
    if (run.marks === '' && /\s/.test(run.text)) stretches.push([]);
  }
  return stretches
    .map((some, i) => {
      if (!some.some(({ marks }) => /[bis]/.test(marks))) return marked(some, SIGNS);
      const before = stretches[i - 1]?.at(-1)?.text.at(-1) ?? '';
      const after = stretches[i + 1]?.[0]?.text[0] ?? '';
      const only = (marks: RegExp): Run[] => some.map((run) => ({ ...run, marks: (run.marks.includes('c') ? 'c' : '') + (marks.exec(run.marks)?.[0] ?? '') }));
      for (const [fewer, signs] of [[some, SIGNS], [some, UNDERSCORED], [only(/[bis]/), SIGNS], [only(/[bis]/), UNDERSCORED], [only(/b/), SIGNS], [only(/i/), SIGNS]] as const) if (readsAs(fewer, signs, before, after)) return marked(fewer, signs, after);
      return marked(only(/(?!)/), SIGNS);
    })
    .join('');
};

/** The runs as one text: white space as a page shows it, links, and marks. */
const inline = (runs: Run[]): string => {
  let open = true;
  const shown: Run[] = [];
  for (const run of runs) {
    let text = run.raw ? run.text : run.text.replace(/[ \t\n\r\f\u00a0]+/g, ' ');
    if (open) text = text.replace(/^ /, '');
    if (text === '') continue;
    open = /\s$/.test(text);
    if (run.raw && run.text === BREAK && shown.length > 0 && !shown[shown.length - 1]!.raw) shown[shown.length - 1]!.text = shown[shown.length - 1]!.text.trimEnd();
    shown.push({ ...run, text });
  }
  return cut(shown, ({ href }) => href)
    .map(([href, some]) => {
      const words = some.map(({ text }) => text).join('');
      if (href === '' || words.trim() === '') return looked(some);
      if (words.trim() === href) return words;
      const [, before, inner, after] = /^(\s*)([^]*?)(\s*)$/.exec(looked(some))!;
      return `${before}[${inner}](${written(href)})${after}`;
    })
    .join('')
    .replace(/(?:\\\n|\s)+$/, '');
};
const BREAK = '\\\n';
const onOneLine = (text: string): string => text.replaceAll(BREAK, ' ').replace(/\s+/g, ' ').trim();

/** The words of a node, with their looks. Blocks in it are words with a space between. */
const runsOf = (node: Node, marks: string, href: string, read: Read, runs: Run[], depth: number): Run[] => {
  if (node.nodeType === 3) runs.push({ text: node.nodeValue ?? '', marks, href, raw: false });
  if (node.nodeType !== 1) return runs;
  const el = node as Element;
  const tag = el.tagName.toUpperCase();
  if (leftOut(el)) return runs;
  if (depth > DEEP) return runs.push({ text: el.textContent ?? '', marks, href, raw: false }), runs;
  if (tag === 'BR') return runs.push({ text: BREAK, marks, href, raw: true }), runs;
  if (tag === 'IMG') {
    const src = el.getAttribute('src') ?? '';
    const alt = (el.getAttribute('alt') ?? '').trim();
    if (EMOJI.test(alt)) {
      read.rich = true;
      return runs.push({ text: alt, marks, href, raw: false }), runs;
    }
    if (!/^https?:/i.test(src)) return runs;
    read.rich = true;
    return runs.push({ text: `![${escaped(onOneLine(alt))}](${written(src)})`, marks, href, raw: true }), runs;
  }
  const own = marksIn(el, marks);
  const address = tag === 'A' ? (el.getAttribute('href') ?? '').trim() : '';
  const to = ADDRESS.test(address) ? address : href;
  if (own !== '' || to !== '') read.rich = true;
  /** A block's words stand apart from those before it and after it; `inline` makes one space of several. */
  const apart = BLOCK.has(tag) || tag === 'BUTTON';
  if (apart) runs.push({ text: ' ', marks: '', href: '', raw: false });
  for (const child of el.childNodes) runsOf(child, own, to, read, runs, depth + 1);
  if (apart) runs.push({ text: ' ', marks: '', href: '', raw: false });
  return runs;
};

const wordsOf = (node: Element, read: Read, depth: number, marks = ''): string => {
  const runs: Run[] = [];
  for (const child of node.childNodes) runsOf(child, marks, '', read, runs, depth + 1);
  return inline(runs);
};

/** A code block's text as a page draws it: a block in it begins a line and ends one, and a tab stands between the cells of a table's row. */
const linesOf = (pre: Element): string => {
  let text = '';
  /** What comes before the next words, unless they begin a line already. */
  let gap = '';
  const say = (words: string): void => {
    if (words === '') return;
    if (text !== '' && !text.endsWith('\n')) text += gap;
    gap = '';
    text += words;
  };
  const walk = (parent: Element): void => {
    for (const node of parent.childNodes) {
      const words = node.nodeType === 3 ? (node.nodeValue ?? '') : '';
      /** White space between a table's rows and cells is not drawn. */
      if (!/^(?:TABLE|T(?:HEAD|BODY|FOOT|R))$/.test(parent.tagName) || /\S/.test(words)) say(words.replace(/\r\n?/g, '\n'));
      if (node.nodeType !== 1 || leftOut(node as Element)) continue;
      const el = node as Element;
      if (el.tagName === 'BR') say('\n');
      else if (/^T[DH]$/.test(el.tagName)) {
        const [before, length] = [gap, text.length];
        if (gap === '') gap = '\t';
        walk(el);
        gap = text.length === length ? before : '';
      } else {
        const isBlock = BLOCK.has(el.tagName);
        /** One that begins a cell stays on the cell's line. */
        if (isBlock && gap === '') gap = '\n';
        walk(el);
        if (isBlock) gap = '\n';
      }
    }
  };
  walk(pre);
  return text;
};
const codeOf = (pre: Element): string => {
  const text = linesOf(pre).replace(/^\n|\n+$/g, '');
  const sign = '`'.repeat(Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length)) + 1);
  const named = [pre, pre.querySelector('code'), pre.parentElement].map((node) => /(?:^|\s)(?:lang(?:uage)?|highlight-source)-([\w+#-]+)/.exec(node?.getAttribute('class') ?? '')?.[1]).find(Boolean);
  return `${sign}${named ?? ''}\n${text}\n${sign}`;
};

/** A table as GFM has it: its first row is the header, a cell one line. One of a single cell is what is in it. A caption has no sign, so it stands above. */
const tableOf = (table: HTMLTableElement, read: Read, depth: number): Block[] => {
  const captions = [...table.children].filter(({ tagName }) => tagName === 'CAPTION').flatMap((caption) => blocksOf(caption, '', read, depth + 1));
  const rows = [...table.rows].filter((row) => row.cells.length > 0);
  if (rows.length === 1 && rows[0]!.cells.length === 1) return [...captions, ...blocksOf(rows[0]!.cells[0]!, '', read, depth + 1)];
  const cells = rows.map((row) => [...row.cells].flatMap((cell) => [onOneLine(wordsOf(cell, read, depth)).replace(/\|/g, '\\|'), ...Array<string>(Math.min(Math.max(cell.colSpan, 1), 100) - 1).fill('')]));
  const width = Math.max(0, ...cells.map((row) => row.length));
  if (width === 0) return captions;
  const line = (row: string[]): string => `| ${Array.from({ length: width }, (_, i) => row[i] ?? '').join(' | ')} |`;
  const aligned = Array.from({ length: width }, (_, i) => {
    const cell = rows[0]!.cells[i];
    const way = cell === undefined ? '' : cell.style.textAlign || cell.align;
    return way === 'center' ? ':---:' : way === 'right' || way === 'end' ? '---:' : '---';
  });
  return [...captions, { text: [line(cells[0]!), line(aligned), ...cells.slice(1).map(line)].join('\n'), kind: 'other' }];
};

const joined = (blocks: Block[]): string => blocks.map(({ text, kind }, i) => (i === 0 ? '' : kind === 'list' && blocks[i - 1]!.kind === 'words' ? '\n' : '\n\n') + text).join('');
const behind = (text: string, width: number): string => text.replace(/\n(?=[^\n])/g, `\n${' '.repeat(width)}`);

/** What stands in a list, item by item. Words and looks beside its items, which a page shows as a line of the list, are an item too. */
const itemsOf = (list: Element): Element[] => {
  const items: Element[] = [];
  let loose: Element | null = null;
  for (const node of [...list.childNodes]) {
    if (node.nodeType === 1 && BLOCK.has((node as Element).tagName)) {
      items.push(node as Element);
      loose = null;
    } else {
      if (loose === null) items.push((loose = list.ownerDocument.createElement('li')));
      loose.append(node);
    }
  }
  return items;
};

const listOf = (list: Element, read: Read, depth: number): string => {
  let number = list.tagName === 'OL' ? parseInt(list.getAttribute('start') ?? '1', 10) || 1 : 0;
  const items: string[] = [];
  for (const item of itemsOf(list)) {
    /** Google Docs and Word's web pages put a list's inner list beside its item, not in it. */
    if (/^[OU]L$/.test(item.tagName)) {
      const inner = listOf(item, read, depth + 1);
      if (inner !== '') items.push(items.length === 0 ? inner : `  ${list.tagName === 'OL' ? ' ' : ''}${behind(inner, list.tagName === 'OL' ? 3 : 2)}`);
      continue;
    }
    const box = item.querySelector('input[type="checkbox"]');
    const done = item.getAttribute('role') === 'checkbox' ? item.getAttribute('aria-checked') === 'true' : box?.closest('li') === item ? box.hasAttribute('checked') : null;
    const text = joined(blocksOf(item, '', read, depth + 1));
    if (text === '') continue;
    const sign = number === 0 ? '- ' : `${number++}. `;
    items.push(`${sign}${done === null ? '' : done ? '[x] ' : '[ ] '}${behind(text, sign.length)}`);
  }
  return items.join('\n');
};

/** Word's list item, put to the list above it, or one of its own. */
const wordItem = (node: Element, level: number, above: Block | undefined, read: Read, depth: number): Block => {
  const sign = [...node.querySelectorAll('span')].find((span) => /mso-list:\s*ignore/i.test(styleOf(span)))?.textContent?.trim() ?? '';
  const block: Block = above?.levels === undefined ? { text: '', kind: 'list', levels: [] } : above;
  const levels = block.levels!;
  levels.length = Math.min(levels.length, level);
  while (levels.length < level) levels.push({ count: 0, width: 2 });
  const own = levels[level - 1]!;
  own.count++;
  const mark = /^\(?[\da-z]+[.)]$/i.test(sign) ? `${own.count}. ` : '- ';
  const indent = levels.slice(0, -1).reduce((sum, { width }) => sum + width, 0);
  own.width = mark.length;
  block.text += `${block.text === '' ? '' : '\n'}${' '.repeat(indent)}${mark}${onOneLine(wordsOf(node, read, depth))}`;
  return block;
};

const blocksOf = (parent: Element, marks: string, read: Read, depth: number): Block[] => {
  const blocks: Block[] = [];
  let runs: Run[] = [];
  const end = (): void => {
    const text = inline(runs).replace(/^(?:\\\n)+/, '');
    if (text !== '') blocks.push({ text: startEscaped(text), kind: 'words' });
    runs = [];
  };
  const add = (text: string, kind: Block['kind'] = 'other'): void => {
    read.rich = true;
    if (text !== '') blocks.push({ text, kind });
  };
  for (const node of parent.childNodes) {
    const el = node.nodeType === 1 ? (node as Element) : null;
    const tag = el?.tagName.toUpperCase() ?? '';
    if (el === null || depth > DEEP || leftOut(el) || (!BLOCK.has(tag) && el.querySelector(BLOCKS) === null)) {
      runsOf(node, marks, '', read, runs, depth);
      continue;
    }
    end();
    const level = /mso-list:[^;]*level(\d)/i.exec(styleOf(el))?.[1];
    if (level !== undefined) {
      const last = blocks[blocks.length - 1];
      const block = wordItem(el, Number(level), last, read, depth);
      read.rich = true;
      if (block !== last) blocks.push(block);
    } else if (/^H\d$/.test(tag)) {
      const text = onOneLine(wordsOf(el, read, depth)).replace(/^\*\*(.*)\*\*$/, '$1');
      if (text !== '') add(`${'#'.repeat(Number(tag[1]))} ${text}`);
    } else if (tag === 'UL' || tag === 'OL') add(listOf(el, read, depth + 1), 'list');
    else if (tag === 'PRE') add(codeOf(el));
    else if (tag === 'HR') add('---');
    else if (tag === 'BLOCKQUOTE') add(joined(blocksOf(el, marks, read, depth + 1)).replace(/^(?=[^\n])/gm, '> ').replace(/^$/gm, '>'));
    else if (tag === 'TABLE') {
      read.rich = true;
      blocks.push(...tableOf(el as HTMLTableElement, read, depth));
    } else blocks.push(...blocksOf(el, marksIn(el, marks), read, depth + 1));
  }
  end();
  return blocks;
};

/** What `html` says, as Markdown; null where plain text says the same. */
export const markdownOf = (html: string): string | null => {
  const read = { rich: false };
  const text = joined(blocksOf(new DOMParser().parseFromString(html, 'text/html').body, '', read, 0));
  return read.rich && text !== '' ? text : null;
};

/** Where the Markdown goes: words into the line, blocks with an empty line around them, and in a quote or an item behind its signs. */
const placed = ({ text, from, to }: MarkdownState, markdown: string): MarkdownChange => {
  const line = lineAt(text, from);
  const at = (insert: string, start = from): MarkdownChange => ({ from: start, to, insert, select: [start + insert.length, start + insert.length] });
  const starts = /^(?:#{1,6} |>|- |\d{1,9}\. |\||`{3}|---$)/.test(markdown);
  if (!markdown.includes('\n') && !starts) return at(markdown);
  const quote = text.slice(line.from, line.quoted);
  const empty = text.slice(line.mark[1], Math.max(line.mark[1], from)).trim() === '';
  /** An empty item that gets a list is that list's place. */
  const own = line.list !== null && empty && from >= line.mark[0] && /^(?:- |\d{1,9}\. )/.test(markdown);
  const indent = ' '.repeat(line.mark[0] - line.quoted + (line.list === null || own ? 0 : line.sign.length + 1));
  const above = line.from > 0 && line.list === null ? lineAt(text, line.from - 1) : null;
  const lead = !empty ? '\n\n' : above !== null && above.mark[0] < above.to ? '\n' : '';
  const rest = text.slice(to, lineAt(text, to).to).trim() !== '';
  const next = to < text.length && !rest && /[^\s]/.test(text.slice(lineAt(text, to).to + 1).split('\n', 1)[0]!);
  const insert = `${lead}${markdown}${rest ? '\n\n' : next ? '\n' : ''}`.replace(/\n(?=([^\n]?))/g, (_, more: string) => `\n${more === '' ? quote.trimEnd() : quote + indent}`);
  return at(insert, own ? line.mark[0] : from);
};

/** Turns a paste with formatting into Markdown. In a code block, and out of a code editor, the plain text goes in. */
export const richPaste = (): MarkdownPlugin => ({
  name: 'paste',
  paste: (data, state) => {
    /** Out of an editor of ours the Markdown itself is there, and goes in as it is. */
    if (data.types.includes('vscode-editor-data') || data.getData('text/html').includes('data-vera-markdown=') || fencesOf(state.text).some(([from, to]) => state.from > from && state.from <= to)) return null;
    const html = data.getData('text/html');
    const markdown = html === '' ? null : markdownOf(html);
    return markdown === null ? null : placed(state, markdown);
  },
});
