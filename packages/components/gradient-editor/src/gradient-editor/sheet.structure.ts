/**
 * **<vera-gradient-editor> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the bar's, the handles' and the dial's places and the finger that moves them, the checks under what has opacity, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraGradientEditorStructure$';

/** Under what has opacity. The bar has it as its second image, written with the first. */
export const CHECKS = 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%)';

const HOST = '[data-vera-gradient-editor]';
/** Through our own panel: these names are shared, and the author's children can hold parts of something else. */
const PANEL = '>[data-vera-gradient-editor-panel]';
const part = (name: string): string => `${HOST}${PANEL} [data-vera-part="${name}"]`;

export const RULES =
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
