/**
 * **<vera-gradient-editor>'s rules**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs`
 * works the same). The bar and the preview are what the editor says, so forced colors leave them. The look is at zero specificity and
 * `data-vera-look="none"` drops it.
 */
import { BORDER, BORDER_CONTROL, FG, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraGradientEditorLook$';

const HOST = '[data-vera-gradient-editor]';
const LOOKED = `${HOST}:not([data-vera-look="none"])`;
/** Through our own panel: these names are shared, and the author's children can hold parts of something else. */
const PANEL = '>[data-vera-gradient-editor-panel]';
const part = (name: string): string => `${HOST}${PANEL} [data-vera-part="${name}"]`;
const look = (...names: string[]): string => `:where(${LOOKED}${PANEL} :is(${names.map((name) => `[data-vera-part="${name}"]`).join()}))`;
/** Under what has opacity. The bar has it as its second image, written with the first. */
export const CHECKS = 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%)';

export const LOOK =
  `:where(${LOOKED}${PANEL}:not([hidden])){display:grid;gap:8px;justify-items:start;max-inline-size:360px;margin-block-start:8px}` +
  `${look('preview', 'bar')}{justify-self:stretch;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS}}` +
  `${look('preview')}{block-size:80px}` +
  `${look('bar')}{block-size:24px;margin-block:4px;margin-inline:7px}` +
  `${look('handle')}{border:2px solid #fff;outline:1px solid #000;border-radius:4px}` +
  `${look('handle')}:where([data-midpoint]){inline-size:8px;border-radius:50%}` +
  `${look('stops')}{display:grid;gap:4px;margin:0;padding:0;list-style:none;justify-self:stretch}` +
  `${look('stop')}{display:flex;gap:4px;align-items:center}` +
  `${look('color', 'opacity', 'position', 'kind', 'space', 'angle', 'across', 'down', 'add', 'undo', 'remove')}{box-sizing:border-box;min-block-size:28px;padding:2px 6px;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit}` +
  `${look('color', 'position')}{flex:1 1 6em;min-inline-size:0}` +
  `${look('color')}:where([type="color"]){flex:none;inline-size:44px;padding:2px}` +
  `${look('angle', 'across', 'down')}{inline-size:6em}` +
  `${look('opacity')}{flex:none;inline-size:4.5em}` +
  `${look('remove')}{flex:none;inline-size:28px}` +
  `:where(${LOOKED}${PANEL} :is(input,select,button):disabled){opacity:.5}` +
  `${look('add', 'undo', 'remove')}:where(:enabled:hover){background:${HOVER}}` +
  `:where(${LOOKED}${PANEL} :is(input,select,button):focus-visible){outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${look('options')}{display:flex;flex-wrap:wrap;gap:8px 12px;padding-block-start:8px;border-block-start:1px solid ${BORDER};justify-self:stretch}` +
  `${look('options')} :where(label){display:flex;align-items:center;gap:6px}` +
  `${look('dial')}{border:1px solid ${BORDER_CONTROL};border-radius:50%;cursor:grab}`;

/** What holds with the look off too, outside the layer (`adoptOwnSheet`). */
export const WORKS =
  `:where(${HOST}){display:block}` +
  `${part('bar')}{position:relative;touch-action:none;forced-color-adjust:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;background-size:auto,16px 16px}` +
  `${part('handle')}{position:absolute;box-sizing:border-box;inline-size:14px;inset-block:-4px;translate:-50%;touch-action:none;cursor:ew-resize}` +
  `${part('bar')}[data-away] [data-held]{opacity:0}` +
  `${part('dial')}{position:relative;flex:none;inline-size:24px;block-size:24px;touch-action:none;rotate:var(--_vera-gradient-editor-angle)}` +
  /** From the middle to the rim, up at 0. */
  `${part('dial')}::before{content:"";position:absolute;inset:2px calc(50% - 1px) 50%;background:currentColor}` +
  `${part('dial')}[data-empty]::before{display:none}` +
  `${part('preview')}{position:relative;forced-color-adjust:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:${CHECKS} 0 0/16px 16px}` +
  `${part('preview')}>span{position:absolute;inset:0;border-radius:inherit}` +
  `:where(${HOST}${PANEL}){min-inline-size:0;margin-inline:0;padding:0;border:0}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where(${HOST}${PANEL} [hidden],${HOST}[hidden]:not([hidden="until-found"])){display:none}`;
