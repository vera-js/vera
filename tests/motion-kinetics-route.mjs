/**
 * **Every scrub to kinetics, for the suites that read its runtime.** A page reaches kinetics through a key its CSS
 * driver cannot play (`MotionDriver.needs`); these suites read kinetics' runtime on the values they always used, so they
 * wire a scroll and a pointer driver that play nothing themselves and name a key on every value. The host hands each
 * element to kinetics whole through the same seam a page uses, on the client and on the server (the whole-page
 * `renderHostMotion`). `routed` counts the hand-offs, so a suite cannot pass by never reaching kinetics.
 */
export const routed = { count: 0 };

const route = (kind) => ({ kind, shape: 'k', needs: () => (routed.count++, 'routed'), rules() {}, start() {}, stop() {} });

/** Wired after kinetics: `wireDirectives([motion, kinetics, toKinetics])`. */
export const toKinetics = (seams) => {
  const motion = seams.seam('motion');
  for (const kind of ['scroll', 'pointer']) {
    const driver = route(kind);
    seams.contribute(`motion-driver-${kind}`, driver);
    /** As a real driver does: elements that waited for this kind start now. */
    motion?.started?.(driver);
  }
};
