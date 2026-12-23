import type { ComponentDemo } from '@verajs/shared-types';

const CODE = 'name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}"';

/**
 * **<vera-otp-input>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const otpInputDemo = {
  ask: 'Type a code, walk it with the arrows, paste "123-456" and undo it. Judge the boxes, the lit one, and each digit in the middle of its box. Show and hide the masked one.',
  states: [
    { title: 'Default', markup: `<label>Code from the text message <vera-otp-input><input ${CODE} required></vera-otp-input></label>` },
    { title: 'Filled', markup: `<label>Code <vera-otp-input><input ${CODE} value="123456"></vera-otp-input></label>` },
    {
      title: 'Submits when complete',
      note: 'The form is sent to a frame that is not shown.',
      markup: `<iframe name="otp-sink" title="Where the form goes" hidden></iframe><form action="about:blank" target="otp-sink"><label>Code <vera-otp-input autosubmit><input ${CODE}></vera-otp-input></label></form>`,
    },
    { title: 'Letters and digits, 4', markup: '<label>Pass <vera-otp-input><input name="pass" autocomplete="one-time-code" maxlength="4"></vera-otp-input></label>' },
    {
      title: 'Masked, with a button to show it',
      markup: `<label for="otp-masked">Code</label> <vera-otp-input masked><input id="otp-masked" ${CODE} value="123456"> <button type="button" data-vera-part="reveal" hidden>Show code</button></vera-otp-input>`,
    },
    { title: 'Larger text', markup: `<label style="font-size:1.5rem">Code <vera-otp-input><input ${CODE} value="12"></vera-otp-input></label>` },
    { title: 'Right to left page', note: 'A code reads left to right.', markup: `<div dir="rtl" lang="ar"><label>الرمز <vera-otp-input><input ${CODE} value="123"></vera-otp-input></label></div>` },
    { title: 'Invalid', markup: `<label>Code <vera-otp-input><input ${CODE} value="123456" aria-invalid="true"></vera-otp-input></label>` },
    { title: 'Disabled', markup: `<label>Code <vera-otp-input><input ${CODE} value="123456" disabled></vera-otp-input></label>` },
    { title: 'Unstyled', markup: `<label>Code <vera-otp-input data-vera-look="none"><input ${CODE}></vera-otp-input></label>` },
  ],
} as const satisfies ComponentDemo;
