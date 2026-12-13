/**
 * **What follows a node's own motion**: `then` runs once every animation and transition on the node has ended or been
 * canceled, and at once when there is none (reduced motion, `data-vera-look="none"`, an engine with no
 * `getAnimations`). `getAnimations()` brings the styles up to date first, so a mark written just before has already
 * started its transition. Toast and alert close through it: the element waits for what its sheet moves, never for a time.
 */
export const afterMotion = (node: Element, then: () => void): void => {
  const moving = node.getAnimations?.() ?? [];
  if (moving.length === 0) then();
  else void Promise.allSettled(moving.map((motion) => motion.finished)).then(then);
};
