import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-image]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const imageDemo = {
  ask: 'Does the picture that fails keep its place, and say so? With no fallback of yours, the browser shows the words of its alt.',
  states: [
    {
      title: 'A picture that loads',
      markup: `<span data-vera-image style="--vera-image-placeholder:linear-gradient(#90b4d8,#385170)"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='140'%3E%3Crect width='240' height='140' fill='%2390b4d8'/%3E%3Cpath d='M0 140 80 50l55 60 40-40 65 70z' fill='%23385170'/%3E%3C/svg%3E" alt="A ridge at noon" width="240" height="140"></span>`,
    },
    {
      title: 'One that fails, with a fallback',
      markup: '<span data-vera-image><img src="data:image/png;base64,broken" alt="The harbor" width="240" height="140"><span data-vera-part="fallback" aria-hidden="true" hidden>Photo unavailable</span></span>',
    },
    { title: 'One that fails, with none', markup: '<span data-vera-image><img src="data:image/png;base64,broken" alt="The harbor, in the rain" width="240" height="140"></span>' },
    {
      title: 'Our look dropped',
      markup: '<span data-vera-image data-vera-look="none"><img src="data:image/png;base64,broken" alt="The harbor at night" width="240" height="140"><span data-vera-part="fallback" hidden>Photo unavailable</span></span>',
    },
  ],
} as const satisfies ComponentDemo;
