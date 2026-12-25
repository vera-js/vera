import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-tooltip]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const tooltipDemo = {
  ask: 'Rest the pointer on a button, then move to the next: the second shows at once. Tab to one. Escape closes the tooltip alone.',
  states: [
    { title: 'A description', markup: '<button type="button" aria-describedby="demo-tooltip-save">Save</button><span id="demo-tooltip-save" data-vera-tooltip popover="manual">Saves a draft</span>' },
    { title: 'The name of an icon button', markup: '<button type="button" aria-labelledby="demo-tooltip-add">+</button><span id="demo-tooltip-add" data-vera-tooltip popover="manual">Add a row</span>' },
    {
      title: 'On another side, at once',
      markup:
        '<button type="button" aria-describedby="demo-tooltip-below">Below</button> <button type="button" aria-describedby="demo-tooltip-before">Before</button> <button type="button" aria-describedby="demo-tooltip-after">After</button><span id="demo-tooltip-below" data-vera-tooltip data-vera-placement="block-end" data-vera-delay="0" popover="manual">Below the button</span><span id="demo-tooltip-before" data-vera-tooltip data-vera-placement="inline-start" data-vera-delay="0" popover="manual">Before the button</span><span id="demo-tooltip-after" data-vera-tooltip data-vera-placement="inline-end" data-vera-delay="0" popover="manual">After the button</span>',
    },
    { title: 'Our look dropped', markup: '<button type="button" aria-describedby="demo-tooltip-plain">Send</button><span id="demo-tooltip-plain" data-vera-tooltip data-vera-look="none" popover="manual">Sends it now</span>' },
  ],
} as const satisfies ComponentDemo;
