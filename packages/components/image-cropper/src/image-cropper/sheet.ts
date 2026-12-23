/**
 * **<vera-image-cropper>'s rules**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs`
 * works the same). Where the frame and the preview lie is arithmetic on four numbers the element writes, so a resize, a zoom or a
 * print needs no script. The look is at zero specificity and `data-vera-look="none"` drops it.
 */
import { ACCENT } from '@verajs/components-utils';
import { NUMBERS } from './parts.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraImageCropperLook$';
/** What a picture on its side needs and no number of the crop says: its width over its height as it is upright, and its width as it is seen. */
export const UPRIGHT = '--_vera-image-cropper-upright';
export const ACROSS = '--_vera-image-cropper-across';

const HOST = '[data-vera-image-cropper]';
const LOOKED = `${HOST}:not([data-vera-look="none"])`;
/** The mark holds the turn, in degrees; it is empty while there is none. */
const TURNED = `${HOST}:not([data-vera-image-cropper=""])`;
const SIDEWAYS = ':is([data-vera-image-cropper="90"],[data-vera-image-cropper="270"])';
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
  `:where(${LOOKED} ${FRAME}){border:2px solid ${ACCENT};box-shadow:0 0 0 100vmax var(--vera-image-cropper-shade,rgb(0 0 0/.5))}` +
  `:where(${LOOKED} [data-handle])::after{content:"";position:absolute;inset:6px;background:${ACCENT};border:2px solid var(--vera-image-cropper-edge,#fff);box-sizing:border-box}` +
  /** Forced colors drop the shade and the backgrounds: a border stays. */
  `@media (forced-colors:active){:where(${LOOKED} [data-handle])::after{border-color:Highlight;background:Canvas}}`;

/** What holds with the look off too, outside the layer (`adoptOwnSheet`). */
export const WORKS =
  `:where(${HOST}){display:block}` +
  /**
   * The box is as large as the picture: the frame's percents are of it. `clip` cuts the shade at its edge. Over it two fingers are the crop's, so the page's own
   * zoom is off there; one finger scrolls the page, where the frame does not take it.
   */
  `${HOST} [data-vera-part="picture"]{position:relative;inline-size:fit-content;max-inline-size:100%;overflow:clip;touch-action:pan-x pan-y;user-select:none;-webkit-user-select:none}` +
  `${HOST} [data-vera-part="picture"]>img:not([hidden]){display:block;max-inline-size:100%;block-size:auto}` +
  `${HOST} ${FRAME}{position:absolute;box-sizing:border-box;cursor:move;touch-action:none;left:calc(${part('left')}*1%);top:calc(${part('top')}*1%);width:calc(${part('width')}*1%);height:calc(${part('height')}*1%)}` +
  /** Nothing to move: a phone scrolls past, and the handles alone take the touch. */
  `${HOST} ${FRAME}[data-whole]{touch-action:auto;cursor:auto}` +
  /** 24px to press (WCAG 2.5.8); the mark in it is smaller. */
  `${HOST} [data-handle]{position:absolute;inline-size:24px;block-size:24px;touch-action:none}` +
  HANDLES.map(([name, rule]) => `${HOST} [data-handle="${name}"]{${rule}}`).join('') +
  `${HOST} ${PREVIEW}{position:relative;overflow:hidden;aspect-ratio:${part('ratio')}}` +
  `${HOST} ${PREVIEW}>img{position:absolute;max-width:none;width:calc(10000%/${part('width')});height:calc(10000%/${part('height')});left:calc(-100%*${part('left')}/${part('width')});top:calc(-100%*${part('top')}/${part('height')})}` +
  /**
   * A turn is about the middle of the <img>, and moves nothing around it. So on its side the box takes the shape that is seen, and the <img>, out of
   * the flow, the size it has upright: as wide as the box is high.
   */
  `${TURNED} :is([data-vera-part="picture"],${PREVIEW})>img{rotate:calc(${part('turn')}*1deg)}` +
  `${SIDEWAYS} [data-vera-part="picture"]{inline-size:var(${ACROSS});aspect-ratio:1/var(${UPRIGHT})}` +
  `${SIDEWAYS} [data-vera-part="picture"]>img:not([hidden]){position:absolute;left:50%;top:50%;translate:-50% -50%;width:calc(100%*var(${UPRIGHT}));max-inline-size:none}` +
  `${SIDEWAYS} ${PREVIEW}>img{translate:-50% -50%;width:calc(10000%/${part('width')}*var(${UPRIGHT}));height:calc(10000%/${part('height')}/var(${UPRIGHT}));left:calc((5000% - 100%*${part('left')})/${part('width')});top:calc((5000% - 100%*${part('top')})/${part('height')})}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where(${HOST}[hidden]:not([hidden="until-found"])){display:none}`;
