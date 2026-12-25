/** **@vera-components/listbox's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'listbox-tag-goes': () => [
    'does nothing that a mark on your own list does not, and goes away in the next minor version.',
    `Import '@vera-components/listbox/plain', link listbox.css, and write <ul data-vera-listbox> with no element around it, and data-vera-selection, data-vera-layout, data-vera-required, data-vera-required-message and data-vera-disabled for the attributes without data-vera-.`,
  ],
  'listbox-no-list': () => [
    'is no <ul> or <ol>, and has none as a direct child, so there is no listbox to wire: the list is the one you wrote.',
    'Mark your own list, <ul data-vera-listbox>, or put it directly inside, one <li> per option.',
  ],
  'listbox-no-label': () => [
    'has no accessible name, so a screen reader announces an unnamed list. A <fieldset> and <legend> around it do not name it.',
    'Give it an aria-label or aria-labelledby, or a <label for> with its id.',
  ],
  'listbox-no-choice': () => [
    'has rows with no checkbox or radio and no selection attribute, so nothing can be chosen.',
    'Put an <input type="checkbox"> or <input type="radio"> in each row, or write selection="single", "multiple" or "extended" (data-vera-selection on your own list).',
  ],
  'listbox-mixed': () => [
    'has rows that do not agree: all take a checkbox, or all take a radio of one name, or none takes a control.',
    'Give every row the same kind of control.',
  ],
  'listbox-interactive': (tag) => [
    `has a <${tag}> inside an option. An option's content is read as plain text, so a screen reader cannot reach it.`,
    'Move it out of the list, or use a grid.',
  ],
  'listbox-group-no-label': () => [
    'has a group with no label, so a screen reader announces an unnamed group.',
    'Start the <li> with the label, an element such as a <span>, before its nested list.',
  ],
};
