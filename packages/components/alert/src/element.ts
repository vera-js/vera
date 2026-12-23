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
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, afterMotion, borrow, contentName, languageOf, markEntering, messageOf, nextId, ownLabel } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { speechOf, wordOf } from './alert/decide.js';
import { moveOn } from './alert/focus.js';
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

const WORD = 'data-vera-alert-word';

const headingOf = (host: Element): Element | null => host.querySelector('h1,h2,h3,h4,h5,h6,[data-vera-part="title"]');

/** Development: an English word in a page of another language, and a close button nobody can name. */
const warn = (host: AlertHost, word: string): void => {
  const subject = `<${host.localName}>`;
  const lang = languageOf(host) ?? '';
  if (word !== '' && host.variantLabel === null && lang !== '' && !/^en(-|$)/i.test(lang))
    console.warn(diagnostic('alert', subject, 'alert-language', __DEV__ && PROSE['alert-language'](lang, word)));
  const close = host.querySelector('[data-vera-part="close"]');
  /** Read as every component reads a name: its own label, else its content (an image's alt, an SVG's title). */
  if (close !== null && ownLabel(close) === '' && contentName(close) === '')
    console.warn(diagnostic('alert', subject, 'alert-close-name', __DEV__ && PROSE['alert-close-name']()));
};

/** On the host while it leaves: the sheet's motion keys on it, and a second press of close meanwhile does nothing. */
const LEAVING = 'data-vera-alert-leaving';
/** On the host while it comes in: one added after the page, or shown again. One served with the page is in place already and does not move. */
const ENTERING = 'data-vera-alert-entering';

/** On the host for a moment at close, while the space it leaves is measured: collapsed, then gone (the sheet). */
const MEASURE = 'data-vera-alert-measure';
/** Where what follows it stands: the next element's top, else the parent's bottom. */
const followerAt = (host: Element): number => {
  const next = host.nextElementSibling ?? host.parentElement;
  if (next === null) return 0;
  const box = next.getBoundingClientRect();
  return next === host.parentElement ? box.bottom : box.top;
};
/**
 * What the space keeps once the alert has collapsed to nothing: a margin or a gap between what comes before and after
 * it, which closes only when it is hidden. Given back by the collapse as a negative margin, so the motion ends where
 * hiding puts what follows and nothing jumps after it. Read from two layouts, collapsed and gone: the fallback for what
 * `restFromStyle` cannot decide.
 */
const measureRest = (host: Element): number => {
  host.setAttribute(MEASURE, '');
  const collapsed = followerAt(host);
  host.setAttribute(MEASURE, 'gone');
  const gone = followerAt(host);
  host.removeAttribute(MEASURE);
  return gone - collapsed;
};

const px = (value: string): number => parseFloat(value) || 0;
/** An element's margin on one side as it adjoins a neighbor, or NaN where a child's margin could pass through it. */
const edgeMargin = (win: Window, el: Element, end: boolean): number => {
  const s = win.getComputedStyle(el);
  if (s.display === 'none' || s.float !== 'none' || s.position === 'absolute' || s.position === 'fixed') return Number.NaN;
  const margin = px(end ? s.marginBlockEnd : s.marginBlockStart);
  const sealed = px(end ? s.paddingBlockEnd : s.paddingBlockStart) > 0 || px(end ? s.borderBlockEndWidth : s.borderBlockStartWidth) > 0;
  return sealed || el.firstElementChild === null ? margin : Number.NaN;
};
/**
 * The rest from computed style alone, no layout: a flex column's row gap where the alert has a neighbor; in block flow
 * the smaller of the two margins that meet across it (they are apart while it is collapsed and one when it is gone),
 * or nothing where the parent's padding or border keeps an edge child's margin in. NaN where style cannot tell (a
 * margin that may pass through a parent or a neighbor, a negative one, another writing mode): the layouts then decide.
 * A grid's row gap is not given back: a grid track is never less than nothing, so it closes at the hide.
 */
const restFromStyle = (win: Window, host: Element): number => {
  const parent = host.parentElement;
  if (parent === null) return 0;
  const ps = win.getComputedStyle(parent);
  if (ps.writingMode !== 'horizontal-tb') return Number.NaN;
  const prev = host.previousElementSibling;
  const next = host.nextElementSibling;
  if (ps.display.includes('grid')) return 0;
  if (ps.display.includes('flex')) {
    if (!ps.flexDirection.startsWith('column')) return 0;
    return prev === null && next === null ? 0 : -px(ps.rowGap);
  }
  const before = prev === null ? (px(ps.paddingBlockStart) > 0 || px(ps.borderBlockStartWidth) > 0 ? 0 : Number.NaN) : edgeMargin(win, prev, true);
  const after = next === null ? (px(ps.paddingBlockEnd) > 0 || px(ps.borderBlockEndWidth) > 0 ? 0 : Number.NaN) : edgeMargin(win, next, false);
  if (Number.isNaN(before) || Number.isNaN(after) || before < 0 || after < 0) return Number.NaN;
  return -Math.min(before, after);
};
/** The rest at close: from style where it can tell, else from the layouts. */
const restOf = (win: Window, host: Element): number => {
  const rest = /*@__NOINLINE__*/ restFromStyle(win, host);
  return Number.isNaN(rest) ? /*@__NOINLINE__*/ measureRest(host) : rest;
};

/** Marks it as coming in until its own motion ends: the sheet's `@starting-style` keys on the mark. */
const enter = (host: Element): void => markEntering(host, ENTERING);

export const setup = (host: AlertHost, served: boolean): undefined => {
  if (isServer()) return undefined;
  /** Said when it appears: as it connects the first time, and each time `hidden` comes off. */
  let first = true;

  const say = (came: boolean): void => {
    const speech = speechOf(host.getAttribute('announce'), came);
    if (host.hidden || speech === 'none') return;
    const word = wordOf(host.variant, host.variantLabel);
    const text = messageOf(host);
    if (text !== '') announce(host, word === '' ? text : `${word} ${text}`, { politeness: speech });
  };

  const onClick = (event: MouseEvent): void => {
    const close = (event.target as Element).closest('[data-vera-part="close"]');
    if (close === null || !host.contains(close) || event.defaultPrevented || host.hasAttribute(LEAVING)) return;
    const win = host.ownerDocument.defaultView as Window & typeof globalThis;
    if (!host.dispatchEvent(new win.CustomEvent('beforealertclose', { bubbles: true, cancelable: true }))) return;
    const root = host.getRootNode() as Document | ShadowRoot;
    if (host.contains(root.activeElement)) moveOn(host);
    host.removeAttribute(ENTERING);
    /**
     * A close that does not move hides at once and reads nothing: `data-vera-motion="none"` on it or around it is found
     * without a style read, and reduced motion or the look off costs one (the sheet's `--_vera-alert-moves`). Marking it
     * leaving and asking for its animations would bring the page's styles up to date a second time (Chromium, motion off:
     * +0.12 ms a close over the alert before its motion).
     */
    if (host.closest('[data-vera-motion="none"]') !== null || win.getComputedStyle(host).getPropertyValue('--_vera-alert-moves') === '') {
      host.hidden = true;
      host.dispatchEvent(new win.CustomEvent('alertclose', { bubbles: true }));
      return;
    }
    /**
     * It goes out to the side and gives back its height (the sheet), then hides: the height is read once, since a height
     * of auto does not animate in every engine served.
     */
    host.style.setProperty('--_vera-alert-height', `${(host as HTMLElement).offsetHeight}px`);
    host.style.setProperty('--_vera-alert-rest', `${/*@__NOINLINE__*/ restOf(win, host)}px`);
    host.setAttribute(LEAVING, '');
    afterMotion(host, () => {
      host.removeAttribute(LEAVING);
      host.style.removeProperty('--_vera-alert-height');
      host.style.removeProperty('--_vera-alert-rest');
      host.hidden = true;
      host.dispatchEvent(new win.CustomEvent('alertclose', { bubbles: true }));
    });
  };

  /** The severity word's mark, on the heading when there is one (so the heading's own text says it), else on the box. Moved only where it differs. */
  let word = '';
  let wordAt: Element | null = null;
  const markWord = (): void => {
    const at = headingOf(host) ?? host;
    if (at === wordAt) return;
    wordAt?.removeAttribute(WORD);
    wordAt = at;
    if (word !== '') at.setAttribute(WORD, word);
  };
  effect(
    () => {
      word = wordOf(host.variant, host.variantLabel);
      wordAt = null;
      markWord();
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
      /**
       * Named by its heading, also one a framework renders after connect, unless the page names it. The heading's id, where we gave it one,
       * is given back with the rest.
       */
      let named: Element | null = null;
      let ours = false;
      const name = (): void => {
        const heading = headingOf(host);
        if (heading === named || (!ours && (host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby')))) return;
        named = heading;
        if (heading === null) {
          own.write(host, 'aria-labelledby', null);
          return;
        }
        if (heading.id === '') own.write(heading, 'id', nextId('va'));
        own.write(host, 'aria-labelledby', heading.id);
        ours = true;
      };
      name();
      /** Once: this effect runs again when `variant` changes or the alert goes to another window, and neither is a new message. (A move in the page runs nothing.) */
      if (first && !served) enter(host);
      if (first) say(served);
      first = false;
      if (__DEV__) warn(host, wordOf(host.variant, host.variantLabel));
      host.addEventListener('click', onClick);
      let wasHidden = host.hidden;
      const shown = new win.MutationObserver((records) => {
        if (records.some(({ type }) => type === 'childList')) {
          name();
          markWord();
        }
        if (wasHidden && !host.hidden) {
          enter(host);
          say(false);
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
