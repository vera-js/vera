/**
 * **Where the lean host's rules go: one `<style data-vm-sheet="host">` per root**, the document's head or the shadow root
 * itself, so an element's rules live in the root that styles it (CSSOM containment: a rule is written through
 * `insertRule` and `setProperty`, never as text a value could break out of).
 *
 * A sheet already in the root is ADOPTED rather than duplicated: a server-rendered page arrives with its rules
 * written, and the names already in it are read back so the client does not write them twice.
 */
import { refusesUrl } from '@verajs/shared-utils';
import type { MotionDeclaration, MotionDelivery } from '../types.js';

declare const __DEV__: boolean;

/**
 * Each root's delivery. Module-level because a page has one motion host, the same one-per-page construction as the
 * kernel it is wired into; weak, so a root the page drops takes its record with it.
 */
const deliveries = new WeakMap<Document | ShadowRoot, MotionDelivery>();

/** The attribute the force override sets on a root's top (`<html>` or the shadow host). Development only. */
const FORCE = 'data-vm-force';

/**
 * Whether the force override is on, and the roots it has to mark. Development only: production never forces. The roots
 * are held WEAKLY: a shadow root (or a document) the page drops must not be kept alive by a development aid, and
 * `enableMotion()` prunes the ones that are gone.
 */
let forcing = false;
const roots = new Set<WeakRef<Document | ShadowRoot>>();

const markRoot = (root: Document | ShadowRoot): void => {
  ((root as Document).documentElement ?? (root as ShadowRoot).host)?.setAttribute(FORCE, '');
};

/**
 * **Show motion even while the system asks for less — in DEVELOPMENT only** (Brian, 2026-11-30: the force override
 * is development-only). An author checking an animation on a machine set to reduce motion needs to see it; a visitor
 * who set it must never have it switched off by markup, so production carries none of this and no attribute in a
 * page can reach it.
 */
export const enableMotion = (): void => {
  if (__DEV__) {
    forcing = true;
    for (const ref of roots) {
      const root = ref.deref();
      if (root) markRoot(root);
      else roots.delete(ref);
    }
  }
};

/** Whether `enableMotion()` has been called. Development only: production never forces, so this is always false there. */
export const forced = (): boolean => forcing;

/**
 * The reduced-motion rule's selector. In development it steps aside for a root the force override marked; in
 * production it is the selector itself, so nothing can unset it.
 */
export const unforced = (selector: string): string =>
  __DEV__ ? `:root:not([${FORCE}]) ${selector}, :host(:not([${FORCE}])) ${selector}` : selector;

/**
 * Write one rule: `selector { declarations }`, appended to `parent`.
 *
 * **A declaration whose SERIALIZED value can fetch is removed** unless the page allows URLs. The authored value was
 * checked before compiling; this checks what the stylesheet will actually load from, which is the value that matters
 * and the one an escape or a property's own expansion could have changed.
 */
export const writeRule = (parent: CSSStyleSheet | CSSGroupingRule, selector: string,
  declarations: readonly MotionDeclaration[], allowUrls: boolean): void => {
  const at = parent.insertRule(`${selector}{}`, parent.cssRules.length);
  const { style } = parent.cssRules[at] as CSSStyleRule;
  for (const [property, value] of declarations) {
    style.setProperty(property, value);
    if (!allowUrls && refusesUrl(style.getPropertyValue(property))) style.removeProperty(property);
  }
};

/**
 * Write one `@keyframes name { … }` block, appended to `parent`: inserted with its stops EMPTY (the stop keys are the
 * driver's own, `from` and `to`, never authored text), then each stop's declarations set one by one, the same way
 * `writeRule` sets a rule's, so no authored value is ever parsed as rule text. One insert rather than `appendRule` per
 * stop, which jsdom's CSSOM does not implement.
 *
 * **The URL refusal reads each KEYFRAME's own serialized style**, not the authored value and not the outer rule's text:
 * an engine may normalize a value inside a keyframe block (an escape, an `image-set` spelling) differently from a style
 * rule, and what that keyframe holds is what the engine will load from.
 */
export const writeKeyframes = (parent: CSSStyleSheet | CSSGroupingRule, name: string,
  frames: readonly (readonly [string, readonly MotionDeclaration[]])[], allowUrls: boolean): void => {
  const at = parent.insertRule(`@keyframes ${name}{${frames.map(([key]) => `${key}{}`).join('')}}`, parent.cssRules.length);
  const block = parent.cssRules[at] as CSSKeyframesRule;
  for (let i = 0; i < frames.length; i++) {
    const { style } = block.cssRules[i] as CSSKeyframeRule;
    for (const [property, value] of frames[i]![1]) {
      style.setProperty(property, value);
      if (!allowUrls && refusesUrl(style.getPropertyValue(property))) style.removeProperty(property);
    }
  }
};

/** An `@media` block at the end of `sheet` (or of another block), for rules that apply only under `query`. */
export const mediaBlock = (sheet: CSSStyleSheet | CSSGroupingRule, query: string): CSSMediaRule =>
  sheet.cssRules[sheet.insertRule(`@media ${query} {}`, sheet.cssRules.length)] as CSSMediaRule;

/** The rule names a server-rendered sheet already carries. */
const NAMED = /\[data-vm-motion="([^"]+)"\]/;

/**
 * `root`'s delivery, made on first use, or null when its `<style>` did not attach a sheet (nothing can animate there,
 * and saying so is better than throwing on every element).
 */
export const deliveryFor = (root: Document | ShadowRoot): MotionDelivery | null => {
  const found = deliveries.get(root);
  if (found) return found;
  const isDocument = root.nodeType === 9;
  const parent: ParentNode = isDocument ? (root as Document).head : root;
  /**
   * **Its own marker value, `host`, read exactly**: the classic runtime (the scroll driver's) marks its fallback and
   * server sheets `data-vm-sheet="motion"` and rewrites that element's text whole, so the two must never find each
   * other's sheet.
   */
  const existing = parent.querySelector<HTMLStyleElement>('style[data-vm-sheet="host"]');
  const element = existing ?? (isDocument ? (root as Document) : root.ownerDocument!).createElement('style');
  if (!existing) {
    element.setAttribute('data-vm-sheet', 'host');
    parent.appendChild(element);
  }
  const sheet = element.sheet;
  if (!sheet) return null;
  const written = new Set<string>();
  if (existing) for (const rule of sheet.cssRules) {
    const named = NAMED.exec(rule.cssText);
    if (named) written.add(named[1]!);
  }
  const made: MotionDelivery = { element, sheet, written, reduced: null, noJs: null };
  if (__DEV__) made.texts = new Map([...written].map((name) => [name, '']));
  deliveries.set(root, made);
  if (__DEV__) {
    roots.add(new WeakRef(root));
    if (forcing) markRoot(root);
  }
  return made;
};
