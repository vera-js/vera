import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-scheduler>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const schedulerSurface = {
  tag: 'vera-scheduler',
  description:
    "A calendar of events over days the page writes, each with its list: a month, an agenda and the page's own views, with events moved by a drag, by keys and by a date field.",
  attributes: [
    { name: 'view', description: 'Observed. month, agenda, or a name in views. Absent: month.' },
    { name: 'date', description: "Observed. A date, YYYY-MM-DD, in the range to show. Absent: today." },
    { name: 'today', description: "Observed. The date marked as today. Absent: the reader's own." },
    { name: 'first-day', description: "Observed. The first day of the week: sun, mon, tue, wed, thu, fri or sat. Absent: the language's." },
    { name: 'from', description: 'Observed. HH:MM, handed to a view: the first hour it shows. Default 08:00. The month and the agenda have no hours.' },
    { name: 'to', description: 'Observed. HH:MM, handed to a view: the last hour it shows. Default 18:00.' },
    { name: 'movable', description: 'Events can be dragged and cut, and takeDrag takes a drag from outside.' },
    { name: 'multiple', description: 'Several events can be picked: by a press with Ctrl, Cmd or Shift, by keys, by a box drawn with the mouse, and by pick().' },
    { name: 'selectable', description: 'Observed. A day can be chosen for something new: a press on its empty part, Enter on a day with nothing in it, or the button each day then has.' },
    { name: 'add-label', description: "That button's name. {date} is filled in. Default \"New event, {date}\"." },
    { name: 'continues-label', description: 'Added to the name of a day that an earlier event reaches into. {count} is filled in. Default "{count} continues", or "{count} continue".' },
    { name: 'cut-label', description: 'What a cut event says of itself, not drawn. Default "to move".' },
    { name: 'day-label', description: "A day's name in the month. {date} and {count} are filled in; day-label-one and its like are asked first. Default \"{date}, {count} events\"." },
    { name: 'range-message', description: 'Said when the user went to other days. {range} is filled in; empty says nothing. Default "{range}".' },
    { name: 'cut-message', description: 'Said after Ctrl+X. {count} is filled in. Default "{count} to move".' },
    { name: 'picked-label', description: 'What a picked event says of itself, not drawn. Default "picked".' },
    { name: 'picked-message', description: 'Said when the user picked others. {count} is filled in. Default "{count} picked".' },
    { name: 'place-message', description: 'Said where the arrows lead a cut event in a view with hours. {place} is filled in. Default "{place}".' },
    { name: 'moved-message', description: 'Said after a move the page did not cancel. {count} and {date} are filled in. Default "{count} moved to {date}".' },
    { name: 'unmoved-message', description: 'Said after Escape, or where a day takes nothing. Default "Not moved".' },
    { name: 'data-vera-look', description: '"none" on the host: no look at all, and the behavior stays.' },
  ],
  properties: [
    { name: 'view', type: 'string | null', description: "The view attribute's value." },
    { name: 'date', type: 'string | null', description: 'The date, kept current as the user moves. A write is shown and fires nothing.' },
    { name: 'today', type: 'string | null', description: "The today attribute's value." },
    { name: 'firstDay', type: 'string | null', description: "The first-day attribute's value." },
    { name: 'from', type: 'string | null', description: "The from attribute's value." },
    { name: 'to', type: 'string | null', description: "The to attribute's value." },
    { name: 'selectable', type: 'string | null', description: "The selectable attribute's value." },
    { name: 'views', type: 'Readonly<Record<string, SchedulerView>> | null', description: "Views of the page's own, by name, beside month and agenda. Assign a new object to have it read again." },
    { name: 'unavailable', type: '((date: string) => boolean) | null', description: 'Given each shown date, answers true for one that takes nothing: no move, no drop, no choice. Assign a new function to have it asked again.' },
  ],
  events: [
    {
      name: 'schedulermove',
      detail: "{ items: HTMLElement[], from: SchedulerPlace[], to: { day: string, time: string | null, lane: string | null }, reason: 'pointer' | 'keyboard' | 'script' }",
      description: 'Events are asked to go to another place, bubbling and cancelable. Nothing is moved: write your data and render. to.time null keeps the time an event has.',
    },
    {
      name: 'schedulerselect',
      detail: "{ start: SchedulerPlace, end: SchedulerPlace, reason: 'pointer' | 'keyboard' }",
      description: 'The empty part of a day was pressed, or Enter on a day with nothing in it, or the button in a day, with selectable, bubbling: open your form.',
    },
    { name: 'schedulerpick', detail: "{ items: HTMLElement[], reason: 'pointer' | 'keyboard' | 'script' }", description: 'Others are picked than before, bubbling, once a batch. script: the page took some away, or they are no longer on show.' },
    { name: 'schedulerdrop', detail: '{ data: unknown, to: SchedulerPlace }', description: 'A drag given to takeDrag was put down there, bubbling.' },
    {
      name: 'schedulerrange',
      detail: "{ date: string, from: string, to: string, reason: 'pointer' | 'keyboard' }",
      description: 'The user went to other days, from and to both on show, bubbling: load what the app shows there.',
    },
  ],
  methods: [
    { name: 'moveTo', description: 'moveTo(items, { day, time? }): boolean. Asks for a move as a drag does, for a "Move to…" button with a date field. False where the day takes nothing, where they are there already, or where the page canceled.' },
    { name: 'pick', description: 'pick(items): void. Exactly these are picked, of those on show, and no event is fired: for checkboxes or a Select mode of the page, which is the way for a finger. Nothing without multiple.' },
    { name: 'takeDrag', description: 'takeDrag(event, data, may?): boolean. Called in the dragstart of a node outside the calendar: the drag marks days as its own does, and its drop fires schedulerdrop. may(to) answers whether a place may take it. False without movable.' },
  ],
  slots: [],
  parts: [
    { name: 'previous', description: "The page's button: the step before." },
    { name: 'next', description: "The page's button: the step after." },
    { name: 'today', description: "The page's button: today." },
    { name: 'heading', description: "The page's empty node: what is on show is written in it, such as December 2026." },
    { name: 'weekdays', description: "The month's row of weekday names, put before the list and taken away again. Not read out: each day's name says it." },
    { name: 'add', description: "With selectable: the button in each day, at its end. Yours to style; it is taken away again." },
    { name: 'place', description: 'In a view with hours: the box of the time a drag or the arrows point at, absolute in the host. Not read out.' },
    { name: 'later', description: 'A later part of an event over several days, with its name: a box of ours in a later week, or in a later day of hours. A press on it presses the event.' },
    { name: 'hours', description: 'In the week and the day: the names of the hours. Not read out.' },
    { name: 'picked', description: 'The words in a picked event, for a screen reader.' },
    { name: 'box', description: 'The box drawn with the mouse, absolute in the host. Not read out.' },
    { name: 'cut', description: 'The words in a cut event, for a screen reader.' },
  ],
  states: [
    { on: 'host', attribute: 'data-vera-view', values: ['(the view on show)'] },
    { on: 'day', attribute: 'aria-current', values: ['date'] },
    { on: 'day', attribute: 'data-vera-own', values: ['(present on a day the page did not write)'] },
    { on: 'day', attribute: 'data-vera-beside', values: ["(present on a day of another month, in the month)"] },
    { on: 'day', attribute: 'data-vera-unavailable', values: ['(present on a day that takes nothing)'] },
    { on: 'day', attribute: 'data-vera-drop', values: ['(present while a drag is over it and it takes it)'] },
    { on: 'event', attribute: 'data-vera-cut', values: ['(present after Ctrl+X)'] },
    { on: 'event', attribute: 'data-vera-picked', values: ['(present while it is picked, on its later parts too)'] },
  ],
  customStates: [],
  tokens: ['--vera-accent', '--vera-bg', '--vera-border', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-scheduler-hour', '--vera-scheduler-row', '--vera-surface'],
} as const satisfies ComponentSurface;
