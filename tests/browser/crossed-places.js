/**
 * **A popup placed in both directions of page and part**, at the left, in the middle and at the right of the window: in the window, beside its
 * target and not over it. Firefox misplaces `position-area` where the two differ, so there the popup carries `data-vera-crossed`.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

/**
 * @param {(part: HTMLElement) => { popup: HTMLElement, target: HTMLElement }} fill Puts the target and its popup in the part
 * @param {(made: { popup: HTMLElement, target: HTMLElement }) => Promise<unknown>} open Resolves once it shows
 */
export const readCrossedPlaces = async (fill, open) => {
  const { documentElement } = document;
  let crossed = 0;
  let part;
  try {
    for (const page of ['ltr', 'rtl'])
      for (const way of ['ltr', 'rtl'])
        for (const where of ['left:4px', 'left:45%', 'right:4px']) {
          documentElement.dir = page;
          part = document.body.appendChild(document.createElement('div'));
          part.dir = way;
          part.style.cssText = `position:absolute;top:140px;${where}`;
          const made = fill(part);
          await open(made);
          await frames();
          const said = `${ON}: ${way} in ${page}, ${where}`;
          expect(made.popup.hasAttribute('data-vera-crossed'), `${said}: CONTROL, marked where they differ`).to.equal(way !== page);
          const [a, b] = [made.popup.getBoundingClientRect(), made.target.getBoundingClientRect()];
          const box = `popup ${Math.round(a.left)} to ${Math.round(a.right)}, ${Math.round(a.top)} to ${Math.round(a.bottom)}; target ${Math.round(b.left)} to ${Math.round(b.right)}, ${Math.round(b.top)} to ${Math.round(b.bottom)}`;
          expect(a.width > 0 && a.left >= -0.5 && a.right <= documentElement.clientWidth + 0.5 && a.top >= -0.5 && a.bottom <= innerHeight + 0.5, `${said}: in the window, ${box}`).to.equal(true);
          const apart = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
          expect(apart > -0.5 && apart < 12, `${said}: beside it and not over it, ${box}`).to.equal(true);
          crossed += way === page ? 0 : 1;
          if (made.popup.matches(':popover-open')) made.popup.hidePopover();
          part.remove();
        }
  } finally {
    part?.remove();
    documentElement.removeAttribute('dir');
  }
  expect(crossed, 'CONTROL: the crossed ones were read').to.equal(6);
};
