import type { ComponentDemo } from '@verajs/shared-types';

/** Removable chips, each removed by its own button's listener; the demo page runs no script of its own, so the button's `onclick` is it. */
const chip = (name: string): string =>
  `<li data-vera-chip>${name} <button type="button" aria-label="Remove ${name}" onclick="this.parentElement.remove()"></button></li>`;
const filter = (name: string, checked = ''): string => `<label data-vera-chip><input type="checkbox" name="size" value="${name.toLowerCase()}"${checked}> ${name}</label>`;

/**
 * **<vera-chip-group>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface).
 */
export const chipGroupDemo = {
  ask: 'Tab enters the row once and leaves in one more stop. Left and Right move, Home and End jump; narrow the page until the row wraps and try Up and Down. Delete or Backspace on a chip removes it: focus should stay in the row, on the chip now in its place.',
  states: [
    {
      title: 'Removable',
      note: 'Delete or Backspace removes the chip; focus moves to the next.',
      markup: `<vera-chip-group aria-label="Tags"><ul role="list">${['Design', 'Research', 'Writing', 'Engineering', 'Marketing', 'Support'].map(chip).join('')}</ul></vera-chip-group>`,
    },
    {
      title: 'Filters',
      note: 'Checkboxes: Space selects, the arrows move.',
      markup: `<fieldset><legend>Size</legend><vera-chip-group aria-label="Size">${filter('Small')}${filter('Medium', ' checked')}${filter('Large')}</vera-chip-group></fieldset>`,
    },
    {
      title: 'Unstyled',
      note: 'data-vera-look="none": the keys are the same, the row is yours to lay out.',
      markup: `<vera-chip-group aria-label="Tags" data-vera-look="none"><ul role="list">${['One', 'Two', 'Three'].map(chip).join('')}</ul></vera-chip-group>`,
    },
    {
      title: 'Right to left',
      markup: `<div dir="rtl"><vera-chip-group aria-label="Tags"><ul role="list">${['א', 'ב', 'ג'].map(chip).join('')}</ul></vera-chip-group></div>`,
    },
  ],
} as const satisfies ComponentDemo;
