/**
 * **Motion's options, call by call — DEVELOPMENT ONLY** (read by the unknown-option warning; production drops it).
 * `scripts/sync-schemas.mjs` publishes the tables as this package's `schema.json`. Every export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { KineticsOptions } from './host/kinetics.js';
import type { RenderHostMotionOptions } from './host/serve.js';
import type { SequenceOptions } from './sequence.js';
import type { TweenOptions } from './tween.js';
import type { MotionHostOptions, RenderMotionOptions } from './types.js';

/** The host's, which the two bundles take too: each hands its options to the host. */
const HOST_KEYS = {
  play: { kind: ['number'], description: 'Seconds a motion takes when its element names none.' },
  allowUrls: { kind: ['boolean'], default: false, description: 'Let motion values load a URL.' },
  allowPositioning: { kind: ['boolean'], default: false, description: 'Let motion values set position, inset, top, right, bottom, left and z-index.' },
} as const satisfies OptionTable<MotionHostOptions>['keys'];

export const MOTION = { call: 'motion', argument: 0, keys: HOST_KEYS } as const satisfies OptionTable<MotionHostOptions>;
export const MOTION_LITE = { call: 'motionLite', argument: 0, keys: HOST_KEYS } as const satisfies OptionTable<MotionHostOptions>;
export const MOTION_HOST = { call: 'motionHost', argument: 0, keys: HOST_KEYS } as const satisfies OptionTable<MotionHostOptions>;

export const KINETICS = {
  call: 'kinetics',
  argument: 0,
  keys: {
    inertia: { kind: ['number'], description: 'Seconds an element takes to catch up with the scroll or the pointer.' },
    inertiaEase: { kind: ['string'], description: 'The timing function of that catch-up.' },
    ease: { kind: ['string'], description: 'The timing function of the motion itself.' },
    breakpoints: { kind: ['object'], description: 'Named width ranges in pixels: { phone: [0, 500], wide: [1200, null] }.' },
    disableOnTouch: { kind: ['boolean'], description: 'Rest on a device used by touch.' },
    translateZFix: { kind: ['boolean'], description: 'Add translateZ(0) to every transform.' },
    transformOrigin: { kind: ['string'], description: 'The transform-origin of an element that names none.' },
    inline: { kind: ['boolean'], description: 'Give each element its rules in a style element of its own.' },
    onProgress: { kind: ['function'], description: 'Called each frame with the element and its progress.' },
  },
} as const satisfies OptionTable<KineticsOptions>;

export const SEQUENCE = {
  call: 'sequence',
  argument: 0,
  keys: {
    allowedOrigins: { kind: ['array'], description: "Origins besides the page's own that frames may load from." },
  },
} as const satisfies OptionTable<SequenceOptions>;

export const TWEEN = {
  call: 'tween',
  argument: 2,
  keys: {
    duration: { kind: ['number'], default: 0.6, description: 'Seconds.' },
    ease: { kind: ['string'], description: 'A CSS timing function, or spring(0.3).' },
    onUpdate: { kind: ['function'], required: true, description: 'Called each frame with the number, and last with the end value.' },
    signal: { kind: ['object'], description: 'An AbortSignal; aborting stops it where it is.' },
  },
} as const satisfies OptionTable<TweenOptions>;

export const RENDER_MOTION = {
  call: 'renderMotion',
  argument: 1,
  keys: {
    wire: { kind: ['array'], description: 'The array the page gives wireDirectives.' },
    inline: { kind: ['boolean'], default: false, description: 'Give each element its rules in a style element of its own.' },
    only: { kind: ['function'], description: 'Serve only the elements it answers true for.' },
    diagnostics: { kind: ['boolean'], description: "Log this call's problems in the browser. Left out, on unless NODE_ENV is production." },
    nonce: { kind: ['string'], description: "The page's CSP nonce, for the styles and the script it writes." },
  },
} as const satisfies OptionTable<RenderMotionOptions>;

export const RENDER_HOST_MOTION = {
  call: 'renderHostMotion',
  argument: 1,
  keys: {
    wire: { kind: ['array'], description: 'The array the page gives wireDirectives.' },
    nonce: { kind: ['string'], description: "The page's CSP nonce, for the styles it writes." },
  },
} as const satisfies OptionTable<RenderHostMotionOptions>;
