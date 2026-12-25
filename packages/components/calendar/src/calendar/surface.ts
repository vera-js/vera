import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-calendar>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is
 * generated from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added
 * to the element is added here in the same change, and renaming one is a breaking change.
 */
export const calendarSurface = {
  tag: 'vera-calendar',
  description:
    "A month grid for picking a date. The value is an ISO date, never a Date, and no time zone moves it. Names, digits, the first day of the week and the weekend come from the page's language; one tab stop with the APG's keys, min, max and unavailable days, and it submits in a form.",
  attributes: [
    { name: 'value', description: 'Observed. The chosen date, YYYY-MM-DD, and what a form reset goes back to. With selection, a range as first/last, or several dates with spaces between. Anything else is no date.' },
    { name: 'selection', description: 'Observed. "range": two presses choose the days from one to the other. "multiple": a press adds a date or takes it out. Absent: one date.' },
    { name: 'week-numbers', description: 'Observed. Each row begins with its ISO 8601 week number.' },
    { name: 'min', description: 'Observed. The first date that can be chosen.' },
    { name: 'max', description: 'Observed. The last date that can be chosen.' },
    { name: 'months', description: 'Observed. How many months are shown side by side, 1 to 12. Default 1. They wrap where there is no room.' },
    { name: 'month-menus', description: 'Observed. Two menus, of months and of years, in place of the title. The years run from min to max; without one, a hundred years back and ten on.' },
    { name: 'month', description: "Observed. The month shown, the first of several, YYYY-MM. Absent: the value's, else today's, held within min and max." },
    { name: 'today', description: "Observed. The date marked as today. Absent: the reader's own, which a server never marks." },
    { name: 'first-day', description: "Observed. The first day of the week: sun, mon, tue, wed, thu, fri or sat. Absent: the language's." },
    { name: 'previous-label', description: 'Observed. The name of the button that shows the month before. Default "Previous month".' },
    { name: 'next-label', description: 'Observed. The name of the button that shows the month after. Default "Next month".' },
    { name: 'name', description: 'Observed. The form field name. The value is submitted under it; with none chosen, nothing is.' },
    { name: 'disabled', description: 'No day can be focused or chosen, and nothing is submitted. A disabled fieldset around it does the same.' },
    { name: 'aria-label', description: 'Read at connect. Names the calendar, which is then role="group" unless you wrote a role.' },
    { name: 'data-vera-look', description: '"none" on the host: no look at all, and the behavior stays.' },
  ],
  properties: [
    { name: 'value', type: 'string | null', description: "The chosen date. A script's write is shown, its month too, and fires nothing. It never changes the attribute." },
    { name: 'min', type: 'string | null', description: "The min attribute's value." },
    { name: 'max', type: 'string | null', description: "The max attribute's value." },
    { name: 'month', type: 'string | null', description: 'The month shown, kept current as the user moves. Null until the first move when no month was given.' },
    { name: 'today', type: 'string | null', description: "The today attribute's value." },
    { name: 'firstDay', type: 'string | null', description: "The first-day attribute's value." },
    { name: 'previousLabel', type: 'string | null', description: "The previous-label attribute's value." },
    { name: 'nextLabel', type: 'string | null', description: "The next-label attribute's value." },
    { name: 'name', type: 'string | null', description: 'The form field name. A write sets the attribute, and null or undefined removes it.' },
    { name: 'selection', type: 'string | null', description: "The selection attribute's value." },
    { name: 'months', type: 'string | null', description: "The months attribute's value." },
    { name: 'monthMenus', type: 'string | null', description: "The month-menus attribute's value." },
    { name: 'weekNumbers', type: 'string | null', description: "The week-numbers attribute's value." },
    {
      name: 'unavailable',
      type: '((date: string) => boolean) | null',
      description: 'Given each shown date, YYYY-MM-DD, answers true for one that cannot be chosen. Called in every render and before a choice, so it should only look up. Assign a new function to have it asked again.',
    },
    {
      name: 'note',
      type: '((date: string) => { text?: string, label: string } | null | undefined) | null',
      description: "Given each shown date, YYYY-MM-DD, answers what to say of it, or null. text is drawn under the number (none: a dot), label is added to the day's spoken name. Called in every render, so it should only look up. Assign a new function to have it asked again.",
    },
    { name: 'isDisabled', type: 'boolean', description: 'Read only: disabled now, by its own attribute or a fieldset.' },
  ],
  events: [
    { name: 'beforecalendarselect', detail: "{ value: string, previous: string | null, reason: 'pointer' | 'keyboard' }", description: "Before the user's choice, bubbling and cancelable." },
    { name: 'input', detail: '(none: read value, as on a native control)', description: "After the user's choice, before change, bubbling." },
    { name: 'change', detail: '(none: read value, as on a native control)', description: "After the user's choice, bubbling." },
    {
      name: 'calendarday',
      detail: "{ date: string, reason: 'pointer' | 'keyboard' }",
      description: "After each press of the user's on a day that can be chosen, YYYY-MM-DD, bubbling: the chosen day again too, and each of a range's two presses. After change where there is one. Not where beforecalendarselect was canceled.",
    },
    { name: 'calendarmonth', detail: '{ month: string }', description: 'After the user moved to another month, YYYY-MM, the first of several, bubbling: load what the app shows there.' },
  ],
  methods: [],
  slots: [],
  parts: [
    { name: 'header', description: 'The two buttons and the heading.' },
    { name: 'previous', description: 'The button that shows the month before.' },
    { name: 'next', description: 'The button that shows the month after.' },
    { name: 'heading', description: 'The month and year shown. A polite live region, except while a day has focus.' },
    { name: 'grid', description: 'The table, role="grid", named by the month it shows.' },
    { name: 'menus', description: 'Around the two menus. With month-menus.' },
    { name: 'month-menu', description: 'The <select> of months, named in the page\'s language. Those outside min and max are disabled.' },
    { name: 'year-menu', description: 'The <select> of years, first where the language writes the year first.' },
    { name: 'months', description: 'Around the tables, with months or month-menus.' },
    { name: 'caption', description: 'The name over one of several months, its table\'s <caption>.' },
    { name: 'weekday', description: "A day's short name over its column. Not read out: each day's own name says it." },
    { name: 'week', description: "A row's week number, its header, named in the page's language: week 51. With week-numbers." },
    { name: 'day', description: 'A day, the <td> itself, with its ISO date in data-date.' },
  ],
  states: [
    { on: 'day', attribute: 'aria-selected', values: ['true'] },
    { on: 'day', attribute: 'aria-current', values: ['date'] },
    { on: 'day', attribute: 'aria-disabled', values: ['true'] },
    { on: 'day', attribute: 'data-range', values: ['start', 'middle', 'end', 'start end', 'preview (with one of them: the range is not made yet)'] },
    { on: 'day', attribute: 'data-weekend', values: ['(present on a weekend day)'] },
    { on: 'day', attribute: 'data-note', values: ['(the text that note() gave it, drawn under the date)'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-accent-fg', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius'],
} as const satisfies ComponentSurface;
