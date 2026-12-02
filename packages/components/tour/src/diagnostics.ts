/** **@vera-components/tour's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'tour-no-steps': () => [
    'holds no list of steps, so it cannot start.',
    'Write an <ol> in it, each <li> a step, or mark another box data-vera-part="steps".',
  ],
  'tour-no-target': (href) => [
    `has a step about ${href}, which is not in the page or is not shown, so the step is in the middle of the window.`,
    'Show the target in a beforetourstep listener, or leave the step out.',
  ],
  'tour-no-heading': () => [
    'has a step with no heading, so the step has no name of its own for a screen reader.',
    'Start the step with a heading: <li><h3>Export</h3>…</li>.',
  ],
};
