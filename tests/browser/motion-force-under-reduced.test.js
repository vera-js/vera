/**
 * **`enableMotion()` RESTORED EVERY PART OF MOTION EXCEPT THE PART THE AUTHOR CALLED IT FOR.**
 *
 * Brian ruled the shape: *"a developer force override via a root marker only JS sets, so the no-JS
 * neutralizer still holds."* Half existed — `enableMotion()` (`group.ts:156`) — and the marker did
 * not, so the two halves contradicted each other in shipped bytes: a media query answers to the OS
 * preference and cannot see JS state. **Measured before the fix: a transition-mode play read 1, an
 * instant jump to the end state.**
 *
 * **THE FIX IS IN THREE PLACES, and that is a deliberate duplication.** The exclusion
 * `:root:not([data-vm-force]) X, :host(:not([data-vm-force])) X` goes on the per-hash transition
 * rule (`generate.ts`), the pinned global tails (`runtime.ts`), and the server's copy (`ssr.ts`) —
 * which emits without the runtime and so cannot share the constant.
 *
 * **ONE RULE CARRIES BOTH SELECTORS because the emitter does not know its root.** `:root` matches
 * nothing in a shadow sheet and `:host` nothing in a document sheet, yet both parse everywhere, so
 * each applies only in its own tree. Measured on three engines, four cells, before choosing;
 * `:host-context` was the other candidate and fails in the DANGEROUS direction — Firefox and WebKit
 * drop the whole declaration even when the marker is absent, so the neutralizer would vanish.
 *
 * **KNOWN HOLE, out of contract:** CSS cannot tell a JS-set attribute from an authored one, so
 * `<html data-vm-force>` in static markup defeats the neutralizer with no JS running. Measured, in
 * both trees.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { ever } from './until.js';
/**
 * **`enableMotion` COMES FROM THE SAME BUNDLE AS `motion`, and that is load-bearing.** Importing it
 * from `@verajs/motion` directly gives a SECOND module instance with its own registry state: the
 * flag lands in a copy the pack never reads, no marker is written, and the fix reports as broken.
 * Measured — it did exactly that. CLAUDE.md's two-copies hazard, arriving in a test.
 */
import {
  wireDirectives, motion, settled, enableMotion, activate,
} from '../../packages/directives/dist/development/vera-directives.js';

const frame = () => new Promise((r) => requestAnimationFrame(r));
const settle = async () => { await settled(); await frame(); await frame(); };
/** Strictly between the ends: the play is running, neither resting nor jumped to its end. */
const midway = (el) => { const v = opacityOf(el); return v > 0 && v < 1; };

const FROM_TO = "{ keyframes: { opacity: '0, 1' }, play: 0.6 }";
const PULSE = "{ keyframes: { opacity: '0% 0, 50% 1, 100% 0' }, play: 0.6 }";

let host;
before(() => { wireDirectives([motion]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
afterEach(async () => {
  host.remove();
  await settle();
  await emulateMedia({ reducedMotion: 'no-preference' });
});

const mount = async (attr) => {
  host.innerHTML = `<div data-vd-motion="${attr.replaceAll('"', '&quot;')}" style="opacity:0">x</div>`;
  await settle();
  return host.querySelector('div');
};

/** The opacity the page is actually painting. */
const opacityOf = (el) => {
  const m = /opacity\(([\d.]+)\)/.exec(getComputedStyle(el).filter);
  return m ? Number(m[1]) : Number(getComputedStyle(el).opacity);
};

const allRules = () => [...document.adoptedStyleSheets, ...document.styleSheets]
  .flatMap((sheet) => { try { return [...sheet.cssRules]; } catch { return []; } })
  .map((rule) => rule.cssText);

describe('THE CONTROLS — without these, every assertion below is unfalsifiable', () => {
  it('CONTROL A: with NO reduced-motion preference, a from-to play animates', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
    const el = await mount(FROM_TO);
    el.setAttribute('data-vm-on', '');
    expect(await ever(() => midway(el), 2000),
      'nothing animated at all — the harness cannot see motion, so nothing else here means anything').to.equal(true);
  });

  it('CONTROL B: under reduced motion WITHOUT the override, it does NOT animate', async () => {
    /** The control that proves `emulateMedia` actually took. Without it, "it animated" is equally
     *  consistent with the preference never applying, the failure this control exists to catch. */
    await emulateMedia({ reducedMotion: 'reduce' });
    const el = await mount(FROM_TO);
    el.setAttribute('data-vm-on', '');
    /** Every poll across the whole 600 ms play and past it gets its chance to show a mid value; none may. */
    expect(await ever(() => midway(el), 900), 'reduced motion did not neutralize — CONTROL A then proves nothing')
      .to.equal(false);
  });
});

describe('THE OVERRIDE', () => {
  it('a TRANSITION-mode play animates when the author forces motion', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    enableMotion();
    const el = await mount(FROM_TO);
    el.setAttribute('data-vm-on', '');
    expect(await ever(() => midway(el), 2000), 'enableMotion() was called, so this must pass through '
      + 'mid-interpolation; never doing so means `transition: none` is still in the cascade').to.equal(true);
  });

  it('A ROOT CREATED AFTER the override animates too — the write-path case', async () => {
    /**
     * **The trap that put the marker on the write path.** `enableMotion()` is a moment; roots
     * arrive forever after. Marking only at override time leaves every component that upgrades
     * later unforced — the page animates, then quietly stops animating for new content, under
     * reduced motion. Neither case above would catch it: both mount before asserting.
     */
    await emulateMedia({ reducedMotion: 'reduce' });
    enableMotion();
    await mount(FROM_TO);
    const later = document.createElement('div');
    host.appendChild(later);
    const shadow = later.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<div data-vd-motion="${FROM_TO.replaceAll('"', '&quot;')}" style="opacity:0">x</div>`;
    /** A bare `attachShadow` is observed by nothing — without this the element never activates, no
     *  root is acquired, and the case reads 0 for a reason unrelated to the marker. Measured. */
    activate(shadow);
    await settle();
    const el = shadow.querySelector('div');
    expect(el.hasAttribute('data-vm-motion'),
      'CONTROL: the shadow element must have activated, or this case measures nothing').to.equal(true);
    el.setAttribute('data-vm-on', '');
    expect(await ever(() => midway(el), 2000),
      'a shadow root created after enableMotion() must be marked on its host, so it passes mid-interpolation').to.equal(true);
  });

  it('EVERY reduced-motion rule carries the exclusion, and the no-JS tail does NOT', async () => {
    /**
     * **A STATIC check, and it says so.** An earlier version asserted a seek-mode pulse mid-flight,
     * read 0, and that was reported as evidence the seek driver had been removed. **It was not.**
     * Dumping the element's rules showed neither was a reduced tail: a pulse plays on a scroll
     * threshold and `data-vm-on` is TRANSITION mode's trigger, so it had never played. **An
     * un-triggered element and a neutralized one are indistinguishable through `getComputedStyle`.**
     * Runtime seek behavior is left UNCOVERED rather than falsely covered; it needs a scroll
     * harness, which belongs with the scroll driver.
     */
    await emulateMedia({ reducedMotion: 'reduce' });
    await mount(PULSE);
    await mount(FROM_TO);
    const rules = allRules();

    /**
     * Filter on the MEDIA QUERY, never on `animation: none` — the browser serializes that shorthand
     * as its longhand expansion (`animation: auto ease 0s 1 normal none running none`), so matching
     * the authored text finds nothing and the check passes vacuously. The guard below caught it.
     */
    const reduced = rules.filter((text) => text.includes('prefers-reduced-motion'));
    expect(reduced.length, 'no reduced-motion rule was emitted — this check would pass vacuously')
      .to.be.greaterThan(1);
    for (const rule of reduced) {
      expect(rule, `every reduced-motion rule must carry the exclusion: ${rule.slice(0, 130)}`)
        .to.include('data-vm-force');
    }

    /** THE OTHER HALF: the `scripting: none` tail must NOT carry it — with no scripting the marker
     *  cannot exist, so excluding it would spend bytes describing an impossible state. */
    const noJs = rules.filter((text) => text.includes('scripting'));
    expect(noJs.length, 'no scripting tail found — the assertion below would be vacuous')
      .to.be.greaterThan(0);
    for (const rule of noJs) {
      expect(rule, 'the no-JS tail must NOT carry the exclusion').to.not.include('data-vm-force');
    }
  });
});
