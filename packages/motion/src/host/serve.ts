/**
 * **The lean host on a server: `renderHostMotion(document, { wire })`**, a pass over a rendered page, as classic's
 * `renderMotion` is (and the same shape of call). Every `data-vd-motion` element a PLAY driver runs is read, compiled
 * and named by the host's own code, its rules written by the driver's own `rules` into a text sheet per tree
 * (`text-sheet.ts`), and the element marked. The client's delivery then adopts that `<style>` by name and writes
 * nothing twice, so a server-rendered page paints its resting state with no script, and the driver's no-script rule
 * (the played state under `(scripting: none)`) holds where the script never runs.
 *
 * A scrub is this pass's when its CSS driver plays it; an element the client hands kinetics (the
 * client's own rule: `host.ts` begin) is kinetics' pass's, given at module level by `@verajs/motion/ssr` (`serveWith`, below), so no
 * element is served twice, or by neither pass when both are present.
 *
 * `wire` is the array the page hands `wireDirectives` (`[motionHost({ … }), intersection, presets, …]`): the same
 * connectors, called with a server's seams, so the settings and vocabulary are the page's own. `motionHost(options)` sets
 * the host's settings, so each call takes the options its `wire` carries.
 */
import { warnUnknownOptions } from '@verajs/shared-utils';
import { contentHash } from '../contentHash.js';
import { RENDER_HOST_MOTION } from '../options.js';
import { holdsSheet, inert, isUntrusted } from '../ssr.js';
import { compile, isSetting, kindOf, leavesOpen, loopLeftOut, read } from './compile.js';
import { writeRule } from './deliver.js';
import { vocabulary } from './host.js';
import { textSheet } from './text-sheet.js';
import type { MotionDelivery, MotionDriver, MotionHostOptions, MotionKernelSeams, MotionKinetics, MotionServerPage, MotionServerTree } from '../types.js';

declare const __DEV__: boolean;

/** The marker the client's delivery looks for (`deliver.ts`); the host's own, never classic's `"motion"`. */
const MARK = 'host';

/** What `renderHostMotion()` is told of the page. */
export type RenderHostMotionOptions = {
  /** The array the page hands `wireDirectives`. */
  readonly wire?: readonly unknown[];
  /**
   * The page's CSP nonce, written on every `<style>` this call writes. **Without it a strict `style-src` blocks the
   * sheet**, and the first paint shows no motion state until the client delivers its own rules.
   */
  readonly nonce?: string;
};

/** What `renderHostMotion()` did, and what it could not. */
export type RenderHostMotionReport = {
  /** Elements marked and given rules. */
  readonly rendered: number;
  /** Elements this pass owns that could not be served (a refused value, no play driver wired). */
  readonly skipped: number;
  /** Every problem, as code and arguments, in the order met. */
  readonly problems: readonly { readonly code: string; readonly args: readonly string[] }[];
};

/** This call's sheet in a tree from an earlier run: its host sheet (`data-vm-sheet="host"`), or kinetics' sheet that
 *  `@verajs/motion/ssr` tags as this call's (`data-vm-pass="host"`, `ssr.ts` `styleIn`). */
const ownSheet = (root: MotionServerTree, sheet: string): Element | undefined => {
  for (const child of (root.nodeType === 9 ? (root as MotionServerPage).head : (root as ShadowRoot)).children) {
    if (child.localName === 'style' && child.getAttribute('data-vm-sheet') === sheet
      && (sheet === MARK || child.getAttribute('data-vm-pass') === MARK)) return child;
  }
  return undefined;
};

/** A server's seams: what the connectors contribute (the host, its driver, its vocabulary), held for this pass; no
 *  directive runs here. A second holder of one seam is refused by the kernel's own code, as the client's kernel refuses it. */
const seamsFor = (wire: readonly unknown[], problems: { code: string; args: readonly string[] }[]): MotionKernelSeams => {
  const held = new Map<string, unknown>();
  const seams: MotionKernelSeams = {
    _$seams$: true,
    directive() {},
    contribute(name, value) {
      if (held.has(name)) problems.push({ code: 'kernel-seam-taken', args: [name] });
      else held.set(name, value);
    },
    seam: (name) => held.get(name),
  };
  for (const entry of wire) if (typeof entry === 'function') (entry as (s: MotionKernelSeams) => void)(seams);
  return seams;
};

/**
 * **Kinetics' server pass, as `@verajs/motion/ssr` hands it to `serveWith`**: it serves exactly the elements `only`
 * names, with kinetics' parser and generator, and reports as this pass does.
 */
type KineticsPass = (doc: MotionServerPage, options: { readonly wire: readonly unknown[]; readonly only: (element: Element) => boolean; readonly nonce?: string }) =>
  { readonly rendered: number; readonly skipped: number; readonly problems: readonly { readonly code: string; readonly args: readonly string[] }[] };

/**
 * **One server pass, built per entry at module level**: `@verajs/motion/host-ssr` builds it with no kinetics pass (a
 * lean server), `@verajs/motion/ssr` with kinetics' own, so a page imports the weight its client wires, as on the client
 * (`./host` beside `./kinetics`). The elements the client hands kinetics (the client's own rule) are
 * served by that pass when it is given; without it they are skipped, and the report names the import once
 * (`motion-ssr-kinetics-unwired`, in both builds: the report is data), and nothing is written for them.
 */
export const serveWith = (kineticsPass?: KineticsPass) => (doc: MotionServerPage, options: RenderHostMotionOptions = {}): RenderHostMotionReport => {
  if (__DEV__) warnUnknownOptions('motion', 'renderHostMotion()', options, RENDER_HOST_MOTION);
  const problems: { code: string; args: readonly string[] }[] = [];
  const seams = seamsFor(options.wire ?? [], problems);
  /**
   * The host's settings come through ITS seam, never this bundle's copy of the host module: the page's `wire` holds the
   * client bundle's `motionHost({ … })`, and every bundle inlines its own module state (one per bundle, by design).
   */
  const host = seams.seam('motion') as { settings?: () => MotionHostOptions } | undefined;
  if (!host?.settings) {
    problems.push({ code: 'motion-ssr-no-host', args: [] });
    return { rendered: 0, skipped: 0, problems };
  }
  const settings = host.settings();
  const allowUrls = settings.allowUrls === true;
  /**
   * The trigger line a preset carries beside its text (`words.lines`) is the client driver's: it picks the observer, and
   * neither a rule nor a name carries it, so nothing served here depends on it (tests/motion-host-ssr.test.mjs: a preset
   * bare, keyed and with a line of its own serve one name and one sheet).
   */
  const words = vocabulary(seams);
  /** The client's two seams (`host.ts` SEAM), one per kind. */
  const kinetics = seams.seam('motion-kinetics') as MotionKinetics | undefined;
  const drivers = { play: seams.seam('motion-driver'), scroll: seams.seam('motion-driver-scroll'), pointer: seams.seam('motion-driver-pointer') } as Record<MotionDriver['kind'], MotionDriver | undefined>;
  const sheets = new Map<MotionServerTree, { delivery: MotionDelivery; sheet: ReturnType<typeof textSheet> }>();
  let rendered = 0;
  let skipped = 0;
  /** The names of motions that can't be written whole: left to the client, in every tree and for every element that has one. */
  const left = new Set<string>();
  /**
   * Writes the rules of `name` in this tree's sheet, all or none. A shared block that began with a motion taken out goes with it,
   * so the next motion's rules stand as they would alone.
   */
  const writes = (delivery: MotionDelivery, name: string, write: () => unknown): boolean => {
    if (left.has(name)) return false;
    const { noJs, reduced } = delivery;
    const sheet = delivery.sheet as unknown as ReturnType<typeof textSheet>;
    if (sheet.whole(write)) return true;
    problems.push(...sheet.told.splice(0));
    Object.assign(delivery, { noJs, reduced });
    left.add(name);
    return false;
  };
  /** The elements kinetics' pass serves, and whether the report has named a missing one. */
  const owned = new Set<Element>();
  let unwired = false;
  let twice = false;

  /** This tree's text sheet and its `<style>`, made on first use: the document's in `<head>`, a shadow root's in itself. */
  const deliveryIn = (root: MotionServerTree): MotionDelivery => {
    let held = sheets.get(root);
    if (!held) {
      /** This call's own sheet from an earlier run is rewritten in place, so a re-run converges. */
      let element = ownSheet(root, MARK);
      if (!element) {
        element = doc.createElement('style');
        element.setAttribute('data-vm-sheet', MARK);
        (root.nodeType === 9 ? (root as MotionServerPage).head : (root as ShadowRoot)).appendChild(element);
      }
      /** On one kept from an earlier run too: a nonce is one response's. */
      if (options.nonce !== undefined) element.setAttribute('nonce', options.nonce);
      /** Kept a call: a minifier pastes a function with one caller into it, and every rule of the sheet would hold this scope, and the page. */
      const sheet = /*@__NOINLINE__*/ textSheet();
      const delivery = { element, sheet, written: new Set<string>(), reduced: null, noJs: null } as unknown as MotionDelivery;
      sheets.set(root, (held = { delivery, sheet }));
    }
    return held.delivery;
  };

  const walk = (root: MotionServerTree): void => {
    /** A root no server pass marked (no `data-vm-served`: `ssr.ts` `walk` gives the measurement) skips the sheets'
     *  text and the per-element mark read. */
    const host = root.nodeType === 9 ? (root as MotionServerPage).documentElement : (root as ShadowRoot).host;
    const served = host ? host.hasAttribute('data-vm-served') || holdsSheet(root) : true;
    let marked = 0;
    /** The names this call served here before (its own sheets): an element marked under any other name is another
     *  server call's (a standalone `renderMotion`), left as it is and named once. */
    const mine = served ? (ownSheet(root, MARK)?.textContent ?? '') + (ownSheet(root, 'motion')?.textContent ?? '') : '';
    for (const element of root.querySelectorAll('[data-vd-motion]')) {
      /** On or under `data-vd-untrusted`: neither served nor counted, and nothing about it is a problem to report. */
      if (isUntrusted(element)) continue;
      const problem = (code: string, args: readonly string[]) => problems.push({ code, args: [...args] });
      const mark = served ? element.getAttribute('data-vm-motion') : null;
      if (mark !== null && !mine.includes(`"${mark}"`)) {
        if (!twice) problems.push({ code: 'motion-ssr-served-twice', args: ['renderMotion'] });
        twice = true;
        continue;
      }
      const parsed = read(element.getAttribute('data-vd-motion') ?? '', words, problem);
      if (!parsed) {
        skipped++;
        continue;
      }
      const kind = kindOf(parsed);
      const driver = drivers[kind];
      /** One kinetics takes is kinetics' pass's, by the client's rule (`host.ts` begin: its driver `needs` a key, or a
       *  keyframe or a played list only kinetics plays), whatever its kind; a scrub with no driver wired waits on the client too. Neither is counted here. */
      const need = driver?.needs?.(parsed);
      /** One `./keyframes` plays is served here, in this sheet, under the client's name. */
      const lists = driver && kinetics?.serve?.(parsed, need, kind, settings, words, () => words.stagger?.(element) ?? null, problem);
      if (lists !== undefined) {
        if (lists) {
          const delivery = deliveryIn(root);
          if (!delivery.written.has(lists.name)) {
            let ruled = false;
            if (!writes(delivery, lists.name, () => (ruled = lists.rules(delivery))) || !ruled) {
              skipped++;
              continue;
            }
            delivery.written.add(lists.name);
          }
          element.setAttribute('data-vm-motion', lists.name);
          rendered++;
          marked++;
        } else skipped++;
        continue;
      }
      if (kinetics?.takes(parsed, need, kind)) {
        if (kineticsPass) owned.add(element);
        else {
          if (!unwired) problems.push({ code: 'motion-ssr-kinetics-unwired', args: ['@verajs/motion/ssr'] });
          unwired = true;
          skipped++;
        }
        continue;
      }
      if (kind !== 'play' && (!driver || driver.attach)) continue;
      /** A pointer scrub reads a pointer: the CSS pointer driver's elements start on the client, unserved. */
      if (kind === 'pointer') continue;
      if (!driver) {
        /** A parent's setting waits for nothing, so it is skipped without a report. */
        if (/*@__NOINLINE__*/ isSetting(parsed) === false) problem('motion-no-driver', ['intersection']);
        skipped++;
        continue;
      }
      if (driver.accepts && !driver.accepts(parsed, problem, seams)) {
        skipped++;
        continue;
      }
      if (__DEV__ && parsed['loop'] !== undefined) loopLeftOut(parsed, kind, seams, problem);
      /** As on the client (`host.ts` run): a value with no keyframes takes no place in a group. */
      const compiled = compile(parsed, settings, words, parsed['keyframes'] === undefined ? null : words.stagger?.(element) ?? null, problem);
      if (!compiled) {
        skipped++;
        continue;
      }
      /** The driver's own fields, before the name, as on the client (`host.ts` run). */
      const own = driver.compiles?.(parsed, problem, seams);
      if (own) Object.assign(compiled, own);
      /** The client's name, character for character (`host.ts` run): the shape, the URL setting, the compiled object. */
      const name = `vm${contentHash(driver.shape + (allowUrls ? 1 : 0) + JSON.stringify(compiled))}`;
      const delivery = deliveryIn(root);
      if (!delivery.written.has(name)) {
        if (/*@__NOINLINE__*/ leavesOpen(compiled.when)) {
          if (__DEV__) problem('motion-setting-selector', ['when']);
          skipped++;
          continue;
        }
        if (!writes(delivery, name, () => driver.rules(delivery, name, compiled, (parent, selector, list) => writeRule(parent, selector, list, allowUrls), allowUrls))) {
          skipped++;
          continue;
        }
        delivery.written.add(name);
      }
      /** Marked, not armed: the client's driver arms it a frame after it starts, as on a page the server never saw. */
      element.setAttribute('data-vm-motion', name);
      rendered++;
      marked++;
    }
    if (marked && !served) host!.setAttribute('data-vm-served', '');
    for (const element of root.querySelectorAll('*')) if (element.shadowRoot && !isUntrusted(element)) walk(element.shadowRoot);
  };
  walk(doc);
  if (kineticsPass && owned.size) {
    const served = kineticsPass(doc, { wire: options.wire ?? [], only: (element) => owned.has(element), ...(options.nonce !== undefined && { nonce: options.nonce }) });
    rendered += served.rendered;
    skipped += served.skipped;
    problems.push(...served.problems);
  }

  for (const { delivery, sheet } of sheets.values()) delivery.element.textContent = inert(sheet.cssText);
  return { rendered, skipped, problems };
};
