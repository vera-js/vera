/** **Development: a plain dialog is looked at as it opens.** */
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { ASKS } from './plain-names.js';

const SUBJECT = 'dialog[data-vera-dialog]';

/** On the document: the entry that asks is there. */
export const ASKING = '_$veraDialogPlainAsk$';

export const check = (dialog: HTMLDialogElement): void => {
  if (dialog.matches(`${ASKS}:modal`) && !Object.hasOwn(dialog.getRootNode(), ASKING)) warnOnce('dialog', SUBJECT, 'dialog-plain-no-ask', __DEV__ && PROSE['dialog-plain-no-ask']());
  if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) warnOnce('dialog', SUBJECT, 'dialog-no-label', __DEV__ && PROSE['dialog-no-label'](), dialog);
  if (dialog.getAttribute('role') === 'alertdialog') {
    if (dialog.querySelector('[autofocus]') === null) warnOnce('dialog', SUBJECT, 'dialog-alert-no-autofocus', __DEV__ && PROSE['dialog-alert-no-autofocus'](), dialog);
    if (!dialog.hasAttribute('aria-describedby')) warnOnce('dialog', SUBJECT, 'dialog-alert-no-description', __DEV__ && PROSE['dialog-alert-no-description'](), dialog);
  }
  if (dialog.querySelector('button, input[type="submit"], input[type="button"], [role="button"]') !== null) return;
  if (dialog.getAttribute('closedby') === 'none' && !dialog.matches(ASKS)) console.warn(diagnostic('dialog', SUBJECT, 'dialog-stays-no-button', __DEV__ && PROSE['dialog-stays-no-button']()));
  else if (dialog.querySelector(':scope > [data-vera-part="handle"]') !== null) warnOnce('dialog', SUBJECT, 'dialog-handle-no-button', __DEV__ && PROSE['dialog-handle-no-button'](), dialog);
};
