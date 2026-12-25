/**
 * **`@verajs/motion/internal` — what Vera's own tools and tests read** of the engine behind `./kinetics`: the parse and
 * the vocabulary, the rows `./paint`, `./path` and `./sequence` hand kinetics (the emitter bin reads them), the
 * generator and the keyframe registry, the classic server pass, the diagnostics table's source, and the rest's
 * arithmetic for the shared fixture. It carries no stability promise: a page wires the public entries, a server uses
 * `./ssr`. Each name here has a reader in this repository; one that loses its last reader leaves.
 */
export { parseMotion, MOTION_ATTR } from './parse.js';
export { runInserts } from './group.js';
/**
 * The shared spec's explicit disable (docs/motion-spec/SPEC.md, reduced motion's precedence: `disableMotion()` > resting >
 * running). No public entry exports it since the September pack in directives was retired; this copy stays until that
 * spec word has a public home or the spec changes, which is a decision with the twin, not this entry's.
 */
export { disableMotion } from './group.js';
export { registerVocabulary, properties, settings, parseMeasure, pageProblem, elementProblem } from './schema.js';
export { paintRows } from './paint.js';
export { pathRows } from './path.js';
export { sequenceRows, sequenceModule } from './sequence.js';
export type { SequenceOptions } from './sequence.js';
export { wireFunctions } from './functions.js';
export { renderMotion } from './ssr.js';
export * as keyframeRegistry from './registry.js';
export * as writePath from './generate.js';
export type { Band, Category, Driven, DroppedElement, ElementMotion, Generated, GeneratedGroup, GeometryContext, Insert, InsertMap, MotionCompiled, MotionDeclaration, MotionDelivery, MotionDriver, MotionEventDetail, MotionFunction, MotionFunctionModule, MotionHostOptions, MotionKernelSeams, MotionKinetics, MotionLoop, MotionPointerSource, MotionServed, MotionServerPage, MotionServerTree, MotionVocabulary, MotionWaitDetail, MotionWrite, ParseContext, ParsedElement, PositionUnit, PropertyDef, Range, RawKeyframe, Refusal, Region, RegionParseContext, RejectedElement, RenderMotionOptions, RenderMotionReport, RuntimeElement, RuntimeSettings, SettingDef, SheetRoot, Unit, WindowSize, Wirable, WirableFactory, WirableTree } from './types.js';
/** The reduced-motion rest's arithmetic (`rest.ts`), for the shared fixture's suite and the twin's conformance. */
export { centeredRest, staticRest } from './rest.js';
