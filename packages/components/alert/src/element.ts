/**
 * **<vera-alert>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A message in the page, all of it the author's markup, read where it is and never moved. **The box is never a live
 * region**: a role that arrives together with its content is the least reliable way to be heard, and no live role fits
 * links and buttons. What is added after the page was served is said once, through `@verajs/hooks/announce`, which speaks
 * from a region that was already there. The severity is a word as well as a color.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, markEntering, plainStart } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { markWord, nameBy, say, warn, WORD } from './alert/box.js';
import { CLOSE, closeAlert, ENTERING } from './alert/close.js';
import { wordOf } from './alert/decide.js';
import { IMPORTANT, LOOK, SHEET } from './alert/sheet.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-alert',
  attributes: ['variant', 'variant-label'],
  /** Nothing is rendered: the heading, the text and the buttons are the author's, and never slot content. */
  foreignNodes: 'preserve',
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attributes as props. */
export interface AlertHost extends HTMLElement {
  variant: string | null;
  variantLabel: string | null;
}

/** What the host's attributes are on an element of the page's own. */
const MARKS = [['variant', 'data-vera-variant'], ['variant-label', 'data-vera-variant-label'], ['announce', 'data-vera-say'], ['data-vera-look', 'data-vera-look']] as const;

/** Development: what is wrong with this host, and once for a page that the tag goes. */
const look = (host: AlertHost): void => {
  const subject = `<${host.localName}>`;
  warn(subject, host, wordOf(host.variant, host.variantLabel), host.variantLabel !== null);
  warnOnce('alert', subject, 'alert-tag-goes', __DEV__ && PROSE['alert-tag-goes'](plainStart(host, host.ownerDocument.createElement('div'), 'data-vera-alert', MARKS)));
};

export const setup = (host: AlertHost, served: boolean): undefined => {
  if (isServer()) return undefined;
  /** Said when it appears: as it connects the first time, and each time `hidden` comes off. */
  let first = true;

  const speak = (came: boolean): void => say(host, wordOf(host.variant, host.variantLabel), host.getAttribute('announce'), came);

  const onClick = (event: MouseEvent): void => {
    const close = (event.target as Element).closest(CLOSE);
    if (close !== null && host.contains(close) && !event.defaultPrevented) closeAlert(host);
  };

  let word = '';
  let wordAt: Element | null = null;
  effect(
    () => {
      word = wordOf(host.variant, host.variantLabel);
      wordAt = markWord(host, word, wordAt);
      return () => {
        wordAt?.removeAttribute(WORD);
        wordAt = null;
      };
    },
    { timing: 'layout' },
  );

  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, IMPORTANT);
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      const own = borrow();
      own.write(host, 'data-vera-alert', '');
      if (!host.hasAttribute('role')) own.write(host, 'role', 'group');
      let named = nameBy(host, undefined, own.write);
      /** Once: this effect runs again when `variant` changes or the alert goes to another window, and neither is a new message. (A move in the page runs nothing.) */
      if (first && !served) markEntering(host, ENTERING);
      if (first) speak(served);
      first = false;
      if (__DEV__) look(host);
      host.addEventListener('click', onClick);
      let wasHidden = host.hidden;
      const shown = new win.MutationObserver((records) => {
        if (records.some(({ type }) => type === 'childList')) {
          named = nameBy(host, named, own.write);
          wordAt = markWord(host, word, wordAt);
        }
        if (wasHidden && !host.hidden) {
          markEntering(host, ENTERING);
          speak(false);
        }
        wasHidden = host.hidden;
      });
      /** The host's `hidden`, and what comes and goes inside: a heading may come after connect. */
      shown.observe(host, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });
      return () => {
        shown.disconnect();
        host.removeEventListener('click', onClick);
        own.giveBack();
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
