/**
 * **The `./plain` entry: your own `<ul data-vera-listbox>` or `<ol>` of checkboxes or radios as a listbox, with no element of ours and no core.** The look is `listbox.css`, which the page
 * links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked, type Marked, observerFor, type Refused, refused, serveMarked } from '@verajs/components-utils';
import { serve } from './listbox/serve.js';
import type { Served } from './types.js';

interface Own extends HTMLElement { _$veraListboxServed$?: (Served & Pick<Refused, 'report'>) | undefined }

const offAround = (list: Element): boolean => list.closest('fieldset:disabled') !== null;

const LIST: Marked = {
  key: '_$veraListboxPlain$',
  heard: 'vera-listbox-heard',
  mark: 'data-vera-listbox',
  serve: (list: Own, gone) => {
    const said = refused(list, 'data-vera-listbox-error');
    const served = serve(list, {
      subject: '[data-vera-listbox]',
      prefix: 'data-vera-',
      labels: () => [],
      form: () => null,
      asks: false,
      hold: said.hold,
      disabled: offAround(list),
      gone,
    });
    list._$veraListboxServed$ = { ...served, report: said.report };
    /** One around it is turned off and on with no word to the list. Those it is in now: a list that is moved into another keeps to these. */
    const around = observerFor(list, MutationObserver, () => (list.isConnected ? served.disable(offAround(list)) : gone()));
    for (let set = list.closest('fieldset'); set !== null; set = set.parentElement?.closest('fieldset') ?? null) around.observer.observe(set, { attributeFilter: ['disabled'] });
    return () => {
      around.end();
      served.release();
      said.release();
      list._$veraListboxServed$ = undefined;
    };
  },
};

/** What serves `list`, once it has read the controls: a value a script wrote to `checked` raises no event. */
const readOf = (list: Own): Own['_$veraListboxServed$'] => {
  serveMarked(list, LIST);
  list._$veraListboxServed$?.read();
  return list._$veraListboxServed$;
};
const controlsOf = (list: HTMLElement): HTMLInputElement[] => [...list.querySelectorAll<HTMLInputElement>('input[type="checkbox" i],input[type="radio" i]')];
/** Whether nothing required is missing. */
export const checkValidity = (list: HTMLElement): boolean => {
  readOf(list);
  return controlsOf(list).every((control) => !control.willValidate || control.validity.valid);
};
/** The same, and what is missing is shown and has the focus. */
export const reportValidity = (list: HTMLElement): boolean => readOf(list)?.report(() => controlsOf(list).every((control) => control.checkValidity())) ?? true;

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, LIST);

if (typeof document !== 'undefined') adopt(document);

export type { ListboxHost, ListboxReason, ListboxSelectDetail } from './types.js';
