/**
 * **<vera-tag-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * **Every tag is a checkbox of the form**, the author's own where one was served: `<li><label><input type="checkbox"
 * name="topic" value="css" checked> css</label></li>`, beside a text input of the same name. With no script that is a list to
 * uncheck and a field for one more. The script hides the checkboxes and gives each checked one a remove button; a new tag is
 * a new checkbox. Their checkedness is the one truth, so submit, `FormData` and reset are the platform's: a removed served
 * tag is unchecked and a reset checks it again, and an added one has no default, so a reset unchecks it.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './tag-input/serve.js';
import { RULES, SHEET } from './tag-input/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-tag-input', ownsChildren: true } as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the field. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      /** Core releases it as it leaves the page. */
      return serve(host, `<${host.localName}>`, '', () => {});
    },
    { timing: 'layout' },
  );
  return undefined;
};
