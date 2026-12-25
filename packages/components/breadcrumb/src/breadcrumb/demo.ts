import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-breadcrumb]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const breadcrumbDemo = {
  ask: 'Is the current page told apart without its color? Narrow the window: a long one wraps between links.',
  states: [
    {
      title: 'Default',
      markup: '<nav data-vera-breadcrumb aria-label="Breadcrumb"><ol><li><a href="#breadcrumb">Home</a></li><li><a href="#breadcrumb">Guides</a></li><li><a href="#breadcrumb" aria-current="page">Forms</a></li></ol></nav>',
    },
    {
      title: 'Slashes, and a last item that is no link',
      markup: '<nav data-vera-breadcrumb data-vera-divider="slash" aria-label="Breadcrumb, with slashes"><ol><li><a href="#breadcrumb">Home</a></li><li><a href="#breadcrumb">Guides</a></li><li><span aria-current="page">Forms</span></li></ol></nav>',
    },
    {
      title: 'Right to left',
      markup: '<nav data-vera-breadcrumb dir="rtl" lang="ar" aria-label="مسار التنقل"><ol><li><a href="#breadcrumb">الرئيسية</a></li><li><a href="#breadcrumb" aria-current="page">الأدلة</a></li></ol></nav>',
    },
    {
      title: 'Our look dropped',
      markup: '<nav data-vera-breadcrumb data-vera-look="none" aria-label="Breadcrumb, unstyled"><ol><li><a href="#breadcrumb">Home</a></li><li><a href="#breadcrumb" aria-current="page">Guides</a></li></ol></nav>',
    },
  ],
} as const satisfies ComponentDemo;
