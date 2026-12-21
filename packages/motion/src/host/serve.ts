/**
 * **The lean host on a server: `renderHostMotion(document, { wire })`**, a pass over a rendered page, as classic's
 * `renderMotion` is (and the same shape of call). Every `data-vd-motion` element a PLAY driver runs is read, compiled
 * and named by the host's own code, its rules written by the driver's own `rules` into a text sheet per tree
 * (`text-sheet.ts`), and the element marked. The client's delivery then adopts that `<style>` by name and writes
 * nothing twice, so a server-rendered page paints its resting state with no script, and the driver's no-script rule
 * (the played state under `(scripting: none)`) holds where the script never runs.
 *
 * A SCROLL element is this pass's when its driver compiles through the host (`./scroll`), and classic's
 * `renderMotion`'s when its driver owns it whole (`./kinetics`, classic's scroll stack: call that with `only`, below). One
 * rule decides both sides, the host's `kindOf` and the driver's `attach`, as on the client, so no element is served twice
 * or by neither pass.
 *
 * `wire` is the array the page hands `wireDirectives` (`[motion({ … }), intersection, presets, …]`): the same
 * connectors, called with a server's seams, so the settings and vocabulary are the page's own. `motion(options)` sets
 * the host's settings, so each call takes the options its `wire` carries.
 */
import { contentHash } from '../contentHash.js';
import { inert } from '../ssr.js';
import { compile, isSetting, kindOf, kineticFrames, read } from './compile.js';
import { writeRule } from './deliver.js';
import { vocabulary } from './host.js';
import { textSheet } from './text-sheet.js';
import type { MotionDelivery, MotionDriver, MotionHostOptions, MotionKernelSeams } from '../types.js';

/** The marker the client's delivery looks for (`deliver.ts`); the host's own, never classic's `"motion"`. */
const MARK = 'host';

export type RenderHostMotionReport = {
  /** Elements marked and given rules. */
  readonly rendered: number;
  /** Elements this pass owns that could not be served (a refused value, no play driver wired). */
  readonly skipped: number;
  /** Every problem, as code and arguments, in the order met. */
  readonly problems: readonly { readonly code: string; readonly args: readonly string[] }[];
};

/**
 * **The predicate kinetics' `renderMotion` takes as `only`**: whether the host would hand an element to kinetics, the
 * rule the client applies: kinetics is wired, and the element's scroll or pointer driver is wired and names a key it
 * cannot play (`MotionDriver.needs`), or the value holds a keyframe only kinetics writes (`kineticFrames`), whatever its
 * kind. Built once per page from the same `wire`. A value `read` refuses belongs to
 * neither pass, as on the client; every other element is `renderHostMotion`'s.
 */
export const scrollElements = (wire: readonly unknown[] = []): ((element: Element) => boolean) => {
  const seams = seamsFor(wire, []);
  const words = vocabulary(seams);
  const kinetics = seams.seam('motion-kinetics') !== undefined;
  const drivers = { scroll: seams.seam('motion-driver-scroll'), pointer: seams.seam('motion-driver-pointer') } as Record<string, MotionDriver | undefined>;
  return (element) => {
    if (!kinetics) return false;
    const parsed = read(element.getAttribute('data-vd-motion') ?? '', words, () => {});
    return parsed !== null && (drivers[kindOf(parsed)]?.needs?.(parsed) !== undefined || kineticFrames(parsed));
  };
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

export const renderHostMotion = (doc: Document, options: { readonly wire?: readonly unknown[] } = {}): RenderHostMotionReport => {
  const problems: { code: string; args: readonly string[] }[] = [];
  const seams = seamsFor(options.wire ?? [], problems);
  /**
   * The host's settings come through ITS seam, never this bundle's copy of the host module: the page's `wire` holds the
   * client bundle's `motion({ … })`, and every bundle inlines its own module state (one per bundle, by design).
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
  const kinetics = seams.seam('motion-kinetics') !== undefined;
  const drivers = { play: seams.seam('motion-driver'), scroll: seams.seam('motion-driver-scroll'), pointer: seams.seam('motion-driver-pointer') } as Record<MotionDriver['kind'], MotionDriver | undefined>;
  const sheets = new Map<Document | ShadowRoot, { delivery: MotionDelivery; sheet: ReturnType<typeof textSheet> }>();
  let rendered = 0;
  let skipped = 0;

  /** This tree's text sheet and its `<style>`, made on first use: the document's in `<head>`, a shadow root's in itself. */
  const deliveryIn = (root: Document | ShadowRoot): MotionDelivery => {
    let held = sheets.get(root);
    if (!held) {
      const parent: ParentNode = root.nodeType === 9 ? (root as Document).head : root;
      const element = doc.createElement('style');
      element.setAttribute('data-vm-sheet', MARK);
      parent.appendChild(element);
      const sheet = textSheet();
      const delivery = { element, sheet, written: new Set<string>(), reduced: null, noJs: null } as unknown as MotionDelivery;
      sheets.set(root, (held = { delivery, sheet }));
    }
    return held.delivery;
  };

  const walk = (root: Document | ShadowRoot): void => {
    for (const element of root.querySelectorAll('[data-vd-motion]')) {
      const problem = (code: string, args: readonly string[]) => problems.push({ code, args: [...args] });
      const parsed = read(element.getAttribute('data-vd-motion') ?? '', words, problem);
      if (!parsed) {
        skipped++;
        continue;
      }
      const kind = kindOf(parsed);
      const driver = drivers[kind];
      /** One kinetics takes is kinetics' `renderMotion`'s, by the client's rule (`scrollElements`, above), whatever its
       *  kind; a scrub with no driver wired waits on the client too. Neither is counted here. */
      if (kinetics && (driver?.needs?.(parsed) !== undefined || kineticFrames(parsed))) continue;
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
      const compiled = compile(parsed, settings, words, words.stagger?.(element) ?? null, problem);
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
        delivery.written.add(name);
        driver.rules(delivery, name, compiled, (parent, selector, list) => writeRule(parent, selector, list, allowUrls), allowUrls);
      }
      /** Marked, not armed: the client's driver arms it a frame after it starts, as on a page the server never saw. */
      element.setAttribute('data-vm-motion', name);
      rendered++;
    }
    for (const element of root.querySelectorAll('*')) if (element.shadowRoot) walk(element.shadowRoot);
  };
  walk(doc);

  for (const { delivery, sheet } of sheets.values()) delivery.element.textContent = inert(sheet.cssText);
  return { rendered, skipped, problems };
};
