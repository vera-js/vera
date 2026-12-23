/**
 * **`renderToString`'s options as data**, published by `scripts/sync-schemas.mjs` as this package's `schema.json`. Beside
 * `src/` and not in it, because this package ships every source file it has. The checks that run are `CHECKS`
 * (`src/vera/index.ts`), in every build; `tests/ssr-schema.test.mjs` holds the two to one list.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { SsrRenderOptions } from './src/vera/types.js';

export const RENDER_TO_STRING = {
  call: 'renderToString',
  argument: 1,
  keys: {
    tag: { kind: ['string'], description: 'Which element to render, when the module defines several.' },
    attributes: { kind: ['object', 'string'], description: "The element's attributes, by name or as markup." },
    props: { kind: ['object'], description: 'Properties set on the element before it renders.' },
    children: { kind: ['string'], description: "The element's children, as markup." },
    seen: { kind: ['object'], description: 'A Set the renders of one page share, so a style is served once.' },
    base: { kind: ['url', 'string'], description: 'The directory the module must be inside.' },
    location: { kind: ['url', 'string'], description: 'The address the page is rendered at.' },
    static: { kind: ['boolean'], default: false, description: 'Skip reactivity; a component that writes to a store as it renders is refused.' },
    timeout: { kind: ['number'], description: 'For renderToStringAsync: the longest wait for what a component starts, in milliseconds.' },
  },
} as const satisfies OptionTable<SsrRenderOptions>;

export const RENDER_TO_STRING_ASYNC = { ...RENDER_TO_STRING, call: 'renderToStringAsync' } as const satisfies OptionTable<SsrRenderOptions>;
