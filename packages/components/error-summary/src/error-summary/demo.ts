import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-error-summary]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const errorSummaryDemo = {
  ask: 'Send the first form empty: the summary shows and takes the focus. Press a link in it: its field has the focus, with its label in view. Fix one and send again.',
  states: [
    {
      title: 'Shown when a submit is refused',
      markup:
        '<form><section data-vera-error-summary hidden tabindex="-1" aria-labelledby="demo-errors-one"><h3 id="demo-errors-one">There is a problem</h3><ul></ul></section><p><label>Email <input type="email" name="email" required></label></p><fieldset><legend>Delivery</legend><label><input type="radio" name="delivery" value="post" required> By post</label> <label><input type="radio" name="delivery" value="shop"> In the shop</label></fieldset><button>Send</button></form>',
    },
    {
      title: 'Errors from your server',
      note: 'The items are served, and the links work with no script',
      markup:
        '<form><section data-vera-error-summary tabindex="-1" aria-labelledby="demo-errors-two"><h3 id="demo-errors-two">There is a problem</h3><ul><li><a href="#demo-errors-name">That name is taken</a></li></ul></section><p><label for="demo-errors-name">User name</label> <input id="demo-errors-name" name="user" value="ada" aria-invalid="true" aria-describedby="demo-errors-taken"> <span id="demo-errors-taken" data-vera-part="error">That name is taken</span></p><button>Send</button></form>',
    },
    {
      title: 'Outside its form, our look dropped',
      markup:
        '<section data-vera-error-summary="demo-errors-form" data-vera-look="none" hidden tabindex="-1" aria-labelledby="demo-errors-three"><h3 id="demo-errors-three">There is a problem</h3><ul></ul></section><form id="demo-errors-form"><label>City <input name="city" required></label> <button>Send</button></form>',
    },
  ],
} as const satisfies ComponentDemo;
