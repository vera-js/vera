/** **Development: what is wrong with a field**, the tag's or the page's own. Each code is named literally at its call. */
import { isNews, labelName, watchMarked } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { isField } from './edit.js';
import { BUTTON, MARK } from './mark.js';
import type { Field } from '../types.js';

export const warnName = (subject: string, field: Field): void => {
  if (labelName(field) === '') console.warn(diagnostic('inline-edit', subject, 'inline-edit-no-name', __DEV__ && PROSE['inline-edit-no-name']()));
};
export const warnSubmits = (subject: string, buttons: Iterable<Element>): void => {
  if ([...(buttons as Iterable<HTMLButtonElement>)].some((button) => button.type === 'submit' && button.form !== null)) console.warn(diagnostic('inline-edit', subject, 'inline-edit-submits', __DEV__ && PROSE['inline-edit-submits']()));
};

const SUBJECT = `[${MARK}]`;

export const watchFields = (root: Document | ShadowRoot): void =>
  watchMarked(root, SUBJECT, [MARK, 'type', 'for', 'id', 'aria-label', 'aria-labelledby', 'title', 'aria-controls'], (element) => {
    if (element.closest('vera-inline-edit') !== null) return;
    const what = `${element.localName} ${element.getAttribute('type') ?? ''}`.trim();
    const buttons = element.id === '' ? [] : [...root.querySelectorAll(BUTTON)].filter((button) => button.getAttribute('aria-controls') === element.id);
    if (!isNews(element, '_$veraInlineEditSaid$', [what, isField(element) && labelName(element) === '', ...buttons.map((button) => (button as HTMLButtonElement).type)].join())) return;
    if (!isField(element)) return console.warn(diagnostic('inline-edit', SUBJECT, 'inline-edit-wrong-element', __DEV__ && PROSE['inline-edit-wrong-element'](what)));
    warnName(SUBJECT, element);
    warnSubmits(SUBJECT, buttons);
  });
