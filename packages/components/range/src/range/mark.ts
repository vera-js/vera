/** **What a slider is found by and what is written on it**, apart from the look, so `./plain` carries none of it. */

export const RANGE = 'input[type="range"][data-vera-range]';
/** The page's box around two: one track, the low end first. The tag marks itself so too. */
export const BOX = '[data-vera-range-pair]:not(vera-range)';
/** The id of the element whose text is kept as the value. */
export const VALUE_IN = 'data-vera-value-in';

/** That element, in the root of what names it. */
export const partOf = (host: Element): Element | null => {
  const id = host.getAttribute(VALUE_IN);
  return id ? ((host.getRootNode() as Partial<Document>).getElementById?.(id) ?? null) : null;
};

/** What the element writes on the input: the fill's two ends, and the ticks' stops. */
export const FROM = '--_vera-range-from';
export const TO = '--_vera-range-to';
export const TICKS = '--_vera-range-ticks';
/** Of two inputs: where the second one's half begins. Past an end, one of them has the whole. */
export const CUT = '--_vera-range-cut';

/** Of two inputs, which end each is, `low` or `high`; and the host that holds them. Written only where our look draws both. */
export const END = 'data-vera-range-end';
export const PAIR = 'data-vera-range-pair';

export const EDGE = 'var(--_vera-range-edge)';
/** The thumb's diameter; the track is three tenths of it. */
export const SIZE = 'var(--vera-range-size,var(--_vera-range-scale))';

/** Where a thumb's center is at `share`, along a box the track's length. */
export const center = (share: string | number): string => `${SIZE}/2 + ${share}*(100% - ${SIZE})`;

/** The ticks' stops, for sorted shares: 2px of the edge's color at each, transparent between. */
export const tickStops = (shares: number[]): string =>
  `${shares.map((share) => `transparent 0 calc(${center(share)} - 1px),${EDGE} 0 calc(${center(share)} + 1px)`).join()},transparent 0`;
