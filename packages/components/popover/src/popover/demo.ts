import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-popover]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const popoverDemo = {
  ask: 'Open each one near an edge of the window: it flips, and is never cut. Escape closes it and gives the focus back to its button.',
  states: [
    {
      title: 'Below its button',
      markup:
        '<button type="button" popovertarget="demo-popover-filters">Filters</button><div id="demo-popover-filters" popover data-vera-popover aria-label="Filters"><p><label><input type="checkbox" name="demo-popover-stock"> In stock</label></p><button type="button" popovertarget="demo-popover-filters" popovertargetaction="hide">Done</button></div>',
    },
    {
      title: 'On another side',
      markup:
        '<button type="button" popovertarget="demo-popover-above">Above</button> <button type="button" popovertarget="demo-popover-before">Before</button> <button type="button" popovertarget="demo-popover-after">After</button><div id="demo-popover-above" popover data-vera-popover data-vera-placement="block-start" aria-label="Above">Above the button</div><div id="demo-popover-before" popover data-vera-popover data-vera-placement="inline-start" aria-label="Before">Before the button</div><div id="demo-popover-after" popover data-vera-popover data-vera-placement="inline-end" aria-label="After">After the button</div>',
    },
    { title: 'Our look dropped', markup: '<button type="button" popovertarget="demo-popover-plain">Open</button><div id="demo-popover-plain" popover data-vera-popover data-vera-look="none" aria-label="Unstyled">Placed, and not drawn</div>' },
  ],
  interactive: [{ part: 'point', how: 'open a popover whose button, or something around it, has a CSS transform' }],
} as const satisfies ComponentDemo;
