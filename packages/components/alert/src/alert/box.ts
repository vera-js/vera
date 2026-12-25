/** **What an alert is told and says**, for the element and for the plain form alike: its name, its severity as a word, and its message once as it appears. */
import { announce } from '@verajs/hooks/announce';
import { contentName, languageOf, messageOf, nextId, ownLabel } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { CLOSE } from './close.js';
import { speechOf } from './decide.js';

export const WORD = 'data-vera-alert-word';
export const headingOf = (host: Element): Element | null => host.querySelector('h1,h2,h3,h4,h5,h6,[data-vera-part="title"]');

/** Named by its heading, also one a framework renders later, unless the page names it. What it is named by, for the next look. */
export const nameBy = (host: Element, named: Element | null | undefined, write: (element: Element, name: string, value: string | null) => void): Element | null | undefined => {
  const heading = headingOf(host);
  if (heading === named || (named === undefined && (host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby')))) return named;
  if (heading === null) {
    if (named !== undefined) write(host, 'aria-labelledby', null);
    return named === undefined ? undefined : null;
  }
  if (heading.id === '') write(heading, 'id', nextId('va'));
  write(host, 'aria-labelledby', heading.id);
  return heading;
};

/** The severity word's mark, on the heading when there is one (so the heading's own text says it), else on the box. Moved only where it differs. Where it is. */
export const markWord = (host: Element, word: string, was: Element | null): Element => {
  const at = headingOf(host) ?? host;
  if (at !== was) was?.removeAttribute(WORD);
  if (word === '') at.removeAttribute(WORD);
  else if (at.getAttribute(WORD) !== word) at.setAttribute(WORD, word);
  return at;
};

/** Said as it appears, unless it is hidden or `asked` says otherwise. */
export const say = (host: HTMLElement, word: string, asked: string | null, served: boolean): void => {
  const speech = speechOf(asked, served);
  if (host.hidden || speech === 'none') return;
  const text = messageOf(host);
  if (text !== '') announce(host, word === '' ? text : `${word} ${text}`, { politeness: speech });
};

/** Development: an English word in a page of another language, and a close button nobody can name. */
export const warn = (subject: string, host: Element, word: string, own: boolean): void => {
  const lang = languageOf(host) ?? '';
  if (word !== '' && !own && lang !== '' && !/^en(-|$)/i.test(lang)) console.warn(diagnostic('alert', subject, 'alert-language', __DEV__ && PROSE['alert-language'](lang, word)));
  const close = host.querySelector(CLOSE);
  /** Read as every component reads a name: its own label, else its content (an image's alt, an SVG's title). */
  if (close !== null && ownLabel(close) === '' && contentName(close) === '') console.warn(diagnostic('alert', subject, 'alert-close-name', __DEV__ && PROSE['alert-close-name']()));
};
