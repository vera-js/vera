/**
 * **The Markdown that came along with a copy**, out of an editor of ours: `./unseen` writes it on the HTML's outer element. A browser copies such an attribute from any page, so it is
 * read as a page's: it goes in only where a reader saw all of it. Its words are those of the plain text, sign for sign, so raw HTML and changed words show; every address opens a page, a
 * mail or a call; and what is not seen (an address, a title, a code block's language) holds no tag, which another place in the text could bring out.
 */
import type { Tree } from '@lezer/common';
import { isOpenable, readAddress } from '../markdown-editor/address.js';

const KEPT = 'data-vera-markdown';
const UNSEEN = /Mark$|^(?:TableDelimiter|TaskMarker|LinkTitle|LinkLabel|CodeInfo|HorizontalRule|HardBreak)$/;
/** `<a:b` is no tag. */
const TAG = /<(?![a-z][a-z\d+.-]*:)[a-z!/?]/i;

/** Without the signs of items, which a copy writes in its own way, and spaces. */
const bare = (text: string): string => text.replace(/^(?:[-☐☑\s]|\d+[.)]\s)+/gm, '').replace(/\s/g, '');
/** A named sign left in it may be the colon of a scheme to whoever reads the text later. */
const opens = (written: string): boolean => {
  const address = readAddress(written);
  return isOpenable(address) && !/^[^/?]*&/.test(address);
};

export const kept = (data: DataTransfer, parse: (text: string) => Tree): string | null => {
  const html = data.getData('text/html');
  /** Read in a document that runs and loads nothing, whose own method is asked: a picture may have the name. On any element, the body too, since a clipboard may write a copy anew; never a form, whose fields stand in for what is asked of it. */
  const markdown = html.includes(KEPT) ? window.Document.prototype.querySelector.call(new DOMParser().parseFromString(html, 'text/html'), `[${KEPT}]:not(form)`)?.getAttribute(KEPT) : null;
  if (!markdown) return null;
  let isSeen = true;
  let words = '';
  let at = 0;
  const leave = (from: number, to: number): void => {
    if (TAG.test(markdown.slice(from, to))) isSeen = false;
    words += markdown.slice(at, from);
    at = to;
  };
  parse(markdown).iterate({
    enter: ({ name, from, to, node }) => {
      if (name === 'URL' && !opens(markdown.slice(from, to))) isSeen = false;
      if (name === 'Escape') leave(from, from + 1);
      else if (UNSEEN.test(name) ? node.parent?.name !== 'LinkReference' : name === 'URL' && /^(?:Link|Image)$/.test(node.parent?.name ?? '')) leave(from, to);
    },
  });
  return isSeen && bare(words + markdown.slice(at)) === bare(data.getData('text/plain')) ? markdown : null;
};
