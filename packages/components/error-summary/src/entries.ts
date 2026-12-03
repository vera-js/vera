/**
 * **What the summary lists: reads the form and writes nothing.** One entry per control the user can fix, in tree order, with
 * its message as plain text; a radio group is one entry, at its first radio.
 */
import { flatText, labelName } from '@verajs/components-utils';

/** Every listed control is read as an input: a select or a textarea answers the same members. */
type Control = HTMLInputElement;

/** The form's controls the platform validates: never a disabled, a read-only or a hidden-type one. */
const controls = (form: HTMLFormElement): Control[] => [...(form.elements as unknown as Iterable<Control>)].filter((control) => control.willValidate === true);

/** Whether every control is valid, asked without firing `invalid`. */
export const allValid = (form: HTMLFormElement): boolean => controls(form).every((control) => control.validity.valid);

/** The text of the error part this element's own ARIA names, as `<vera-field>` writes it; `''` while none is shown. */
const shownError = (element: Element): string => {
  const root = element.getRootNode() as Document | ShadowRoot;
  for (const name of ['aria-errormessage', 'aria-describedby'])
    for (const id of (element.getAttribute(name) ?? '').split(/\s+/)) {
      const part = id === '' ? null : root.getElementById(id);
      if (part?.getAttribute('data-vera-part') === 'error' && !part.hasAttribute('hidden')) return flatText(part.textContent ?? '');
    }
  return '';
};

/** What holds a radio's question, where its label is an answer. */
const groupOf = (control: Control): Element | null => (control.type === 'radio' ? control.closest('fieldset,[role="radiogroup"]') : null);
const legendOf = (group: Element | null): Element | undefined => [...(group?.children ?? [])].find((child) => child.localName === 'legend');
const nameOf = (control: Control, group: Element | null): string => {
  return flatText(legendOf(group)?.textContent ?? '') || (group === null ? '' : labelName(group as Control)) || labelName(control);
};

/**
 * What to bring into view for a control: the legend around it where both fit in half the window (GOV.UK's rule: a legend far
 * above would take the field out of view), else its label where that comes before it, else the control.
 */
export const questionOf = (control: Element): Element => {
  const legend = legendOf(control.closest('fieldset'));
  const view = control.ownerDocument.defaultView;
  if (legend !== undefined && view !== null && control.getBoundingClientRect().bottom - legend.getBoundingClientRect().top < view.innerHeight / 2) return legend;
  const question = (control as Control).labels?.[0];
  /** 2: the question comes before the control, one around it included. */
  // eslint-disable-next-line no-bitwise -- compareDocumentPosition answers in the platform's own bitmask
  return question !== undefined && (control.compareDocumentPosition(question) & 2) !== 0 ? question : control;
};

/**
 * The entries. A control is listed when it is invalid, or when it shows an error it is marked with (`aria-invalid`): one the
 * server judged is valid to the browser, and a summary that dropped it would disagree with the page.
 */
export const entries = (form: HTMLFormElement): [Control, string][] => {
  const found: [Control, string][] = [];
  const groups = new Set<string>();
  for (const control of controls(form)) {
    const group = groupOf(control);
    const error = shownError(control) || (group === null ? '' : shownError(group));
    if (control.validity.valid && !(error !== '' && control.getAttribute('aria-invalid') === 'true')) continue;
    if (control.type === 'radio' && control.name !== '') {
      if (groups.has(control.name)) continue;
      groups.add(control.name);
    }
    /** The browser's own sentence names no field ("Please fill out this field."), so the field's name goes before it. */
    const native = flatText(control.validationMessage);
    const words = error || native;
    const bare = words === native && !control.validity.customError;
    found.push([control, bare ? [nameOf(control, group), words].filter((text) => text !== '').join(': ') : words]);
  }
  return found;
};
