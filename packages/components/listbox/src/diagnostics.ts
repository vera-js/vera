/** **@vera-components/listbox's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'listbox-no-list': () => [
    'has no direct child <ul> or <ol>, so there is no listbox to wire: the element wires the list you wrote.',
    'Put one <li> per option in a <ul> as its direct child.',
  ],
  'listbox-no-label': () => [
    'has no accessible name, so a screen reader announces an unnamed list. A <fieldset> and <legend> around it do not name it.',
    'Give it an aria-label or aria-labelledby, or a <label for> with its id.',
  ],
  'listbox-no-choice': () => [
    'has rows with no checkbox or radio and no selection attribute, so nothing can be chosen.',
    'Put an <input type="checkbox"> or <input type="radio"> in each row, or write selection="single", "multiple" or "extended".',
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
