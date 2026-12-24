/** **@vera-components/inline-edit's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'inline-edit-tag-goes': (markup) => [
    'does nothing that marks on your own <input> or <textarea> do not, and goes away in the next minor version.',
    `Import '@vera-components/inline-edit/plain', link inline-edit.css, and write ${markup}. A save and a cancel button stand where you like, with the field's id: <button type="button" data-vera-part="save" aria-controls="title">Save</button>.`,
  ],
  'inline-edit-wrong-element': (what) => [`is on a <${what}>, which is no text field.`, 'Write the mark on an <input> of a text type or a <textarea>.'],
  'inline-edit-no-field': () => [
    'holds no text field, so there is nothing to edit.',
    'Write an <input> of a text type or a <textarea> inside it. A select, a checkbox, a radio and a date are not served.',
  ],
  'inline-edit-no-name': () => [
    'has a field with no name, so a screen reader says only its value.',
    'Wrap it in a <label>, or give it aria-label.',
  ],
  'inline-edit-submits': () => [
    'has a save or cancel button that also submits the form around it.',
    'Give it type="button".',
  ],
  'inline-edit-late-wait': () => [
    'was given a promise after its save event ended, so the save did not wait for it.',
    'Call event.detail.waitUntil(promise) in the listener itself, before any await.',
  ],
};
