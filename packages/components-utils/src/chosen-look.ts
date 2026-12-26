import { ACCENT } from './tokens.js';

/**
 * What is on, for a button of the page's own in a group or a toolbar of ours: a tint of the accent and an edge inside the box, so one with no border shows it and
 * nothing moves. No `color`: our rules weigh nothing, so a page that sets a button's background alone would keep that under words of ours. There the edge still shows.
 * `<vera-button>` draws its own, by its variant and fill: a rule with this leaves `[data-vera-button]` out, or the sheet adopted later would win.
 */
export const CHOSEN = `background:light-dark(color-mix(in srgb,${ACCENT} 8%,transparent),color-mix(in srgb,${ACCENT} 14%,transparent));box-shadow:inset 0 0 0 1px ${ACCENT}`;
/**
 * The same under forced colors, which draw no shadow: a rule for `:not(:focus-visible)`, since the ring is an outline too. Words and background stay the system's
 * own pair.
 */
export const CHOSEN_FORCED = 'outline:2px solid Highlight;outline-offset:-2px';
