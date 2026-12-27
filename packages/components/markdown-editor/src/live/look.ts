/**
 * **A small look for the words**, so bold is bold before a page has a rule of its own: in the page's `@layer vera` and at zero specificity, so any rule of
 * the page's in no layer wins, on the same `data-vera-part`. Only what says the kind of text: no color, no space and no font of ours.
 */
import { adoptOwnSheet, lookedUnder } from '@verajs/components-utils';

const HOST = ':is(vera-markdown-editor,[data-vera-markdown-editor])';
const part = (name: string): string => `:where([data-vera-part="editor"] [data-vera-part="${name}"]${lookedUnder(HOST)})`;
/** By level; the last two are the size of the text. */
const HEADINGS = [1.6, 1.4, 1.2, 1.1, 1, 1].map((size, at) => `${part(`heading-${at + 1}`)}{font-weight:bold;font-size:${size}em}`).join('');

export const LOOK =
  `${part('bold')}{font-weight:bold}` +
  `${part('italic')}{font-style:italic}` +
  `${part('strike')}{text-decoration:line-through}` +
  `${part('code')},${part('code-block')}{font-family:monospace;background:color-mix(in srgb,currentcolor 8%,transparent)}` +
  HEADINGS;

/** By the tag where it is one: it is told of a move to another root, and the sheet goes with it. */
export const adoptLook = (field: HTMLElement): void => adoptOwnSheet(field.closest('vera-markdown-editor') ?? field, '_$veraMarkdownLook$', LOOK);
