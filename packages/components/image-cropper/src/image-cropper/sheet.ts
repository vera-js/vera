/**
 * **<vera-image-cropper>'s rules**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs`
 * works the same). Where the frame and the preview lie is arithmetic on four numbers the element writes, so a resize, a zoom or a
 * print needs no script. The look is at zero specificity and `data-vera-look="none"` drops it.
 */
import { ACCENT } from '@verajs/components-utils';
import { NUMBERS } from './parts.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraImageCropperLook$';

const HOST = '[data-vera-image-cropper]';
const LOOKED = `${HOST}:not([data-vera-look="none"])`;
const FRAME = '[data-vera-part="frame"]';
const PREVIEW = '[data-vera-part="preview"]';
const part = (name: keyof typeof NUMBERS): string => `var(${NUMBERS[name]})`;

const HANDLES: readonly (readonly [string, string])[] = [
  ['n', 'inset:0 0 auto;margin:auto;cursor:ns-resize'],
  ['s', 'inset:auto 0 0;margin:auto;cursor:ns-resize'],
  ['w', 'inset:0 auto 0 0;margin:auto;cursor:ew-resize'],
  ['e', 'inset:0 0 0 auto;margin:auto;cursor:ew-resize'],
  ['nw', 'left:0;top:0;cursor:nwse-resize'],
  ['se', 'right:0;bottom:0;cursor:nwse-resize'],
  ['ne', 'right:0;top:0;cursor:nesw-resize'],
  ['sw', 'left:0;bottom:0;cursor:nesw-resize'],
];

export const LOOK =
  `:where(${HOST}){display:block}` +
  /** The box is as large as the picture: the frame's percents are of it. `clip` cuts the shade at its edge. */
  `${HOST} [data-vera-part="picture"]{position:relative;inline-size:fit-content;max-inline-size:100%;overflow:clip;user-select:none;-webkit-user-select:none}` +
  `${HOST} [data-vera-part="picture"]>img:not([hidden]){display:block;max-inline-size:100%;block-size:auto}` +
  `${HOST} ${FRAME}{position:absolute;box-sizing:border-box;cursor:move;touch-action:none;left:calc(${part('left')}*1%);top:calc(${part('top')}*1%);width:calc(${part('width')}*1%);height:calc(${part('height')}*1%)}` +
  /** Nothing to move: a phone scrolls past, and the handles alone take the touch. */
  `${HOST} ${FRAME}[data-whole]{touch-action:auto;cursor:auto}` +
  /** 24px to press (WCAG 2.5.8); the mark in it is smaller. */
  `${HOST} [data-handle]{position:absolute;inline-size:24px;block-size:24px;touch-action:none}` +
  HANDLES.map(([name, rule]) => `${HOST} [data-handle="${name}"]{${rule}}`).join('') +
  `${HOST} ${PREVIEW}{position:relative;overflow:hidden;aspect-ratio:${part('ratio')}}` +
  `${HOST} ${PREVIEW}>img{position:absolute;max-width:none;width:calc(10000%/${part('width')});height:calc(10000%/${part('height')});left:calc(-100%*${part('left')}/${part('width')});top:calc(-100%*${part('top')}/${part('height')})}` +
  `:where(${LOOKED} ${FRAME}){border:2px solid ${ACCENT};box-shadow:0 0 0 100vmax var(--vera-image-cropper-shade,rgb(0 0 0/.5))}` +
  `:where(${LOOKED} [data-handle])::after{content:"";position:absolute;inset:6px;background:${ACCENT};border:2px solid var(--vera-image-cropper-edge,#fff);box-sizing:border-box}` +
  /** Forced colors drop the shade and the backgrounds: a border stays. */
  `@media (forced-colors:active){:where(${LOOKED} [data-handle])::after{border-color:Highlight;background:Canvas}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `:where(${HOST}[hidden]:not([hidden="until-found"])){display:none}`;
