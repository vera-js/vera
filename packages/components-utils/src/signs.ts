/**
 * **Signs as shapes.** A character that the page's font lacks is looked for in every font of the computer, once for each size and weight: one `✕` made
 * the first drawing of a select some 800 ms later in an app on Windows (Chrome 159, a web font). A shape needs no font. Those with corners are for
 * `clip-path` on a box in the text's color; a `data:` image instead is refused by a strict `img-src` policy.
 */
/** Both ways, one over the other: two triangles, joined by a line with no width. */
export const UP_DOWN = 'polygon(50% 0,100% 42%,50% 42%,50% 58%,100% 58%,50% 100%,0 58%,50% 58%,50% 42%,0 42%)';

export const FOLDER = 'polygon(0 10%,40% 10%,50% 25%,100% 25%,100% 90%,0 90%)';
export const FILE = 'polygon(15% 0,60% 0,85% 25%,85% 100%,15% 100%)';

/** A generated box of one of them. Out of forcing, or forced colors paint it as the ground; the text's color is the system's there. */
export const drawn = (shape: string, size: string): string =>
  `content:"";inline-size:${size};block-size:${size};background:currentColor;clip-path:${shape};forced-color-adjust:none`;

/** A check from two edges of a turned box, in the text's color unless told: a border is a system color in forced colors without a rule. */
export const corner = (color = ''): string =>
  `content:"";box-sizing:border-box;inline-size:.4em;block-size:.75em;border:solid ${color};border-width:0 .14em .14em 0;rotate:45deg`;

/**
 * A check in the text's color inside a box that has an edge of its own, which a clip would cut: two slanted lines, as the first layers
 * of its background. Forced colors take a gradient away, so the sheet takes the box out of forcing there.
 */
export const TICK =
  'linear-gradient(45deg,#0000 34%,currentColor 0 66%,#0000 0) 29% 64%/20% 20% no-repeat,linear-gradient(-45deg,#0000 42%,currentColor 0 58%,#0000 0) 65% 53%/39% 39% no-repeat';
