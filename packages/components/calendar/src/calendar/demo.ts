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
    { title: 'A range', note: 'Press two days, in either order.', markup: '<vera-calendar aria-label="Stay" selection="range" value="2026-12-09/2026-12-14"></vera-calendar>' },
    { title: 'Several dates', markup: '<vera-calendar aria-label="Days off" selection="multiple" value="2026-12-09 2026-12-14 2026-12-24"></vera-calendar>' },
    { title: 'Two months', note: 'The buttons move both by one. The keys cross from one to the other.', markup: '<vera-calendar aria-label="Trip" selection="range" value="2026-12-28/2027-01-03" months="2"></vera-calendar>' },
    { title: 'Month and year menus', note: 'For a date far away, as a birthday.', markup: '<vera-calendar aria-label="Birthday" min="1926-01-01" max="2026-12-31" month="1990-06" month-menus></vera-calendar>' },
    { title: 'One letter a day, and only the weeks of the month', note: 'February 2027 needs four rows from Monday.', markup: '<vera-calendar aria-label="Small" month="2027-02" first-day="mon" weekday-format="narrow" weeks="fit"></vera-calendar>' },
    {
      title: "The page's own icons",
      note: 'Drawn pointing left and right; right to left the calendar turns them.',
      markup: '<vera-calendar aria-label="Flight" month="2026-12"></vera-calendar>',
      script: `const icon = (points) => {
  const box = document.createElement('template');
  box.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="' + points + '"/></svg>';
  return box.content.firstElementChild;
};
const calendar = root.querySelector('vera-calendar');
calendar.previousIcon = icon('M10 3 5 8l5 5');
calendar.nextIcon = icon('m6 3 5 5-5 5');`,
    },
    { title: 'Week numbers', markup: '<vera-calendar aria-label="Sprint" month="2026-12" first-day="mon" week-numbers></vera-calendar>' },
    {
      title: 'Arabic, right to left',
      note: 'Digits, names and the first day come from the language; Left and Right swap.',
      markup: '<div lang="ar-EG" dir="rtl"><vera-calendar value="2026-12-16" previous-label="الشهر السابق" next-label="الشهر التالي"></vera-calendar></div>',
    },
    { title: 'Disabled', markup: '<vera-calendar aria-label="Closed" value="2026-12-16" disabled></vera-calendar>' },
    { title: 'Unstyled', markup: '<vera-calendar aria-label="Plain" value="2026-12-16" data-vera-look="none"></vera-calendar>' },
  ],
  interactive: [{ part: 'icon', how: "Look at the two buttons of the state with the page's own icons: a script gives them." }],
} as const satisfies ComponentDemo;
