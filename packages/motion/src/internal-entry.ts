/**
 * The FIRST-PARTY EMBEDDER surface — what a first-party embedder imports to wire this engine into
 * its registry (directives' September motion pack was the first; it is retired). Deliberately
 * separate from `./core` (the public embedder contract, omni's vendored line): this entry exposes
 * activation glue whose shape follows first-party needs and carries no stability promise beyond the
 * two first parties. A third-party embedder belongs on `./core`; a name needed here and there is
 * exported from both on purpose.
 */
export { parseMotion, forgetStagger, staggerHost, serializeMotion, MOTION_ATTR } from './parse.js';
export {
  createRegion, enableMotion, disableMotion, configurePreferences, runInserts,
} from './group.js';
export type { RegionOptions } from './group.js';
export {
  registerVocabulary, setProblemReporter, parseEasing, parseSelector, parseOrigin,
  properties, settings, parseMeasure, pageProblem, elementProblem,
} from './schema.js';
export { paintRows } from './paint.js';
export { pathRows, parsePathData } from './path.js';
export { sequenceRows, sequenceModule } from './sequence.js';
export type { SequenceOptions } from './sequence.js';
export { wireFunctions, functionFor } from './functions.js';
export { renderMotion } from './ssr.js';
export { EVENTS } from './events.js';
export * as keyframeRegistry from './registry.js';
export * as writePath from './generate.js';
export * from './types.js';
import type { Prose } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
/**
 * Motion's refusal table, for a first-party embedder to hand the directives engine (`seams.prose`) — DEVELOPMENT ONLY: in
 * production it is `undefined`, so this export cannot keep the table alive in any bundle.
 */
export const MOTION_PROSE: Record<string, Prose> | undefined = __DEV__ ? PROSE : undefined;
/** The reduced-motion rest's arithmetic (`rest.ts`), for the shared fixture's suite and the twin's conformance. */
export { centeredRest, staticRest } from './rest.js';
