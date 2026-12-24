/** **Development: a plain dialog is looked at as it opens.** */
import { plainStart } from '@verajs/components-utils';
import { diagnostic, quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { ASKS } from './plain-names.js';

const SUBJECT = 'dialog[data-vera-dialog]';

const DISMISS: Record<string, string> = { outside: 'closedby="any"', none: 'closedby="none"', ask: 'data-vera-dismiss="ask"' };
/** In place of `host` and its `dialog`: the dialog's start tag, and what its button has. */
export const plainMarkup = (host: Element, dialog: Element): [string, string] => {
  const dismiss = DISMISS[host.getAttribute('dismiss') ?? ''];
  const start = plainStart(host, dialog, `id=${quoted(dialog.id)} data-vera-dialog${dismiss === undefined ? '' : ` ${dismiss}`}`, [
    ['placement', 'data-vera-placement'],
    ['placement-narrow', 'data-vera-placement-narrow'],
    ['nonmodal', 'data-vera-nonmodal'],
    ['data-vera-look', 'data-vera-look'],
  ]);
  return [start, `commandfor=${quoted(dialog.id)} command="${host.hasAttribute('nonmodal') ? '--vera-toggle' : 'show-modal'}"`];
};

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
