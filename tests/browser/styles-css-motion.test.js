/**
 * **`data-vd-css` and `data-vd-motion` on ONE element**, wired by one call of `@verajs/directives/core`: the rules are there and the motion plays, an
 * edit of the css does not start the motion over, and with the element both go. An engine without `@scope` gets no rules, and the row says so.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motion } from '../../packages/motion/dist/development/vera-motion.js';
import { scopedCss } from '../../packages/styles/dist/development/vera-styles-css.js';
import { until } from './until.js';

wireDirectives([scopedCss, motion]);

const scoping = typeof CSSScopeRule === 'function';
const sheets = () => document.adoptedStyleSheets.filter((sheet) => [...sheet.cssRules].some((rule) => rule.cssText.includes('data-vd-css'))).length;
const padding = (el) => getComputedStyle(el).paddingTop;
/** Long, so nothing here waits for its end. */
const MOTION = "{ play: 60, ease: 'linear', keyframes: { opacity: '0, 1' } }";

it(`both run on one element, each on its own (${scoping ? '@scope supported' : 'no @scope: no rules'})`, async function () {
  /** Nine waits, each with a limit and a name of its own: the row's own limit is past theirs, so a slow machine fails by the wait's name. */
  this.timeout(40_000);
  document.body.innerHTML = `<p id="both" data-vd-css=":scope { padding-top: 7px }" data-vd-motion="${MOTION}">x</p><p id="alone" data-vd-motion="${MOTION}">x</p>`;
  const [el, alone] = document.querySelectorAll('p');
  const running = (each) => each.getAnimations().filter((one) => one.playState === 'running');
  /**
   * Asking an element for its animations works out its style. Asked right after the insert, before motion has written its rules, Chromium has the visible element
   * as where the motion comes from, and in some runs it never plays: so the marks are waited for first, which reads no style.
   */
  const started = () => until(() => el.hasAttribute('data-vm-on') && alone.hasAttribute('data-vm-on'), 'motion to have begun on both', 4000);
  await started();
  await until(() => running(alone).length === 1 && running(alone)[0].currentTime > 0, 'CONTROL: the motion with no css to play', 4000);
  await until(() => running(el).length === 1 && running(el)[0].currentTime > 0, 'the motion beside the css to play', 4000);
  expect(padding(el), 'the rules').to.equal(scoping ? '7px' : '0px');
  expect(padding(alone), 'CONTROL: not on the other').to.equal('0px');

  const [animation] = running(el);
  const at = animation.currentTime;
  el.setAttribute('data-vd-css', ':scope { padding-top: 9px }');
  if (scoping) await until(() => padding(el) === '9px', 'the new text', 4000);
  await until(() => animation.currentTime > at + 100, 'the same motion to go on', 4000);
  expect(running(el).length, 'one motion').to.equal(1);
  expect(running(el)[0] === animation, 'the same one, not started over').to.equal(true);

  el.remove();
  await until(() => sheets() === 0, 'the rules to go', 4000);
  await until(() => el.getAnimations().length === 0 && animation.playState !== 'running', 'the motion to go', 4000);
  document.body.append(el);
  await started();
  await until(() => running(el).length === 1, 'CONTROL: back on the page the motion plays again', 4000);
  expect(padding(el), 'and its rules are back').to.equal(scoping ? '9px' : '0px');
  document.body.replaceChildren();
});
