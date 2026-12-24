/**
 * **<vera-image-cropper> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the box as large as the picture, the frame and its handles where the numbers say, 24px to press on each, what a finger does on them, the preview, a picture on its side, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { NUMBERS } from './parts.js';

export const SHEET = '_$veraImageCropperStructure$';

/** What a picture on its side needs and no number of the crop says: its width over its height as it is upright, and its width as it is seen. */
export const UPRIGHT = '--_vera-image-cropper-upright';
export const ACROSS = '--_vera-image-cropper-across';

const HOST = '[data-vera-image-cropper]';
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

export const RULES =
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
