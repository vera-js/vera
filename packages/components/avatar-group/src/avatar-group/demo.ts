import type { ComponentDemo } from '@verajs/shared-types';

/** A face of the page's own: an image cut to a circle, or to `radius`. */
const face = (name: string, color: string, radius = '50%') =>
  `<li><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect width='80' height='80' fill='%23${color}'/%3E%3C/svg%3E" alt="${name}" style="inline-size:var(--vera-avatar-size,2.5em);block-size:var(--vera-avatar-size,2.5em);border-radius:${radius}"></li>`;

/** **[data-vera-avatar-group]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const avatarGroupDemo = {
  ask: 'Does each face read as a person of its own, with the first one whole? Tab to "+4": it is on top while it has the focus, and its ring is not cut.',
  states: [
    {
      title: 'Three faces and a button for the rest',
      markup: `<ul data-vera-avatar-group role="list" aria-label="People on this page">${face('Ana', '90b4d8')}${face('Ben', 'e0a890')}${face('Cleo', '9cc8a0')}<li><button type="button" popovertarget="demo-avatar-group-rest" aria-label="4 more people">+4</button></li></ul><div id="demo-avatar-group-rest" popover aria-label="4 more people">Dev, Eli, Fay, Gus</div>`,
    },
    {
      title: 'Sized by token',
      markup: `<ul data-vera-avatar-group role="list" aria-label="Reviewers" style="--vera-avatar-size:3.5em">${face('Ana', '90b4d8')}${face('Ben', 'e0a890')}${face('Cleo', '9cc8a0')}</ul>`,
    },
    {
      title: 'Faces that are not circles',
      markup: `<ul data-vera-avatar-group data-vera-shape="rounded" role="list" aria-label="Teams">${face('Design', '90b4d8', '8px')}${face('Support', 'e0a890', '8px')}${face('Sales', '9cc8a0', '8px')}</ul>`,
    },
    { title: 'Our look dropped', markup: `<ul data-vera-avatar-group data-vera-look="none" role="list" aria-label="People, unstyled">${face('Ana', '90b4d8')}${face('Ben', 'e0a890')}</ul>` },
  ],
} as const satisfies ComponentDemo;
