import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-calendar>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const calendarDemo = {
  ask: 'Judge the chosen day, today and the days that cannot be chosen, beside each other. Tab in once, then try the arrows, Home, End, PageUp and PageDown, and Shift with those two.',
  states: [
    { title: 'Default', note: 'With no value: this month, and today underlined.', markup: '<vera-calendar aria-label="Departure"></vera-calendar>' },
    {
      title: 'A value, with min, max and a set today',
      markup: '<vera-calendar aria-label="Delivery" name="delivery" value="2026-12-16" min="2026-12-07" max="2027-01-20" today="2026-12-10"></vera-calendar>',
    },
    { title: 'The week starts on Monday', markup: '<vera-calendar aria-label="Week" month="2027-02" first-day="mon"></vera-calendar>' },
    {
      title: 'Arabic, right to left',
      note: 'Digits, names and the first day come from the language; Left and Right swap.',
      markup: '<div lang="ar-EG" dir="rtl"><vera-calendar value="2026-12-16" previous-label="الشهر السابق" next-label="الشهر التالي"></vera-calendar></div>',
    },
    { title: 'Disabled', markup: '<vera-calendar aria-label="Closed" value="2026-12-16" disabled></vera-calendar>' },
    { title: 'Unstyled', markup: '<vera-calendar aria-label="Plain" value="2026-12-16" data-vera-look="none"></vera-calendar>' },
  ],
} as const satisfies ComponentDemo;
