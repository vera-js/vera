import type { ComponentDemo } from '@verajs/shared-types';

/** A picture that always loads: a small drawing, wider than it is tall, so the crop shows. */
const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='%2390b4d8'/%3E%3Ccircle cx='60' cy='34' r='16' fill='%23f4e2d0'/%3E%3Cellipse cx='60' cy='82' rx='32' ry='28' fill='%23385170'/%3E%3C/svg%3E";
/** A picture that always fails. */
const BROKEN = 'data:image/png;base64,broken';

/**
 * **<vera-avatar>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const avatarDemo = {
  ask: 'Judge the discs side by side: the picture cropped square, the initials centered and readable in light and in dark, the four status shapes told apart without their color. Every name should keep its color.',
  states: [
    { title: 'A picture', markup: `<vera-avatar><img src="${PICTURE}" alt="Ada Lovelace"></vera-avatar>` },
    {
      title: 'A picture that fails to load',
      note: 'The img stays, transparent, and its alt still names the avatar',
      markup: `<vera-avatar><img src="${BROKEN}" alt="Ada Lovelace"></vera-avatar>`,
    },
    {
      title: 'Names, no picture',
      markup:
        '<vera-avatar name="Grace Hopper"></vera-avatar> <vera-avatar name="Alan Turing"></vera-avatar> <vera-avatar name="Katherine Johnson"></vera-avatar> <vera-avatar name="Madonna"></vera-avatar> <vera-avatar name="Élodie Œuvrard"></vera-avatar> <vera-avatar name="山田 太郎"></vera-avatar> <vera-avatar name="محمد علي"></vera-avatar>',
    },
    {
      title: 'A fallback delay',
      note: 'Initials over a picture still loading after 600 ms; this one loads at once, so none show',
      markup: `<vera-avatar fallback-delay="600" name="Ada Lovelace"><img src="${PICTURE}" alt="Ada Lovelace"></vera-avatar>`,
    },
    { title: 'Nobody in particular', note: 'Decorative: hidden from assistive technology', markup: '<vera-avatar aria-hidden="true"></vera-avatar>' },
    {
      title: 'Sizes',
      markup:
        '<vera-avatar scale="sm" name="Grace Hopper"></vera-avatar> <vera-avatar name="Grace Hopper"></vera-avatar> <vera-avatar scale="lg" name="Grace Hopper"></vera-avatar> <vera-avatar style="--vera-avatar-size: 5rem" name="Grace Hopper"></vera-avatar>',
    },
    {
      title: 'Shapes',
      markup: `<vera-avatar shape="circle" name="Alan Turing"></vera-avatar> <vera-avatar shape="rounded" name="Alan Turing"></vera-avatar> <vera-avatar shape="square"><img src="${PICTURE}" alt="Alan Turing"></vera-avatar>`,
    },
    {
      title: 'A status',
      note: 'Each is its own shape; the word is read by a screen reader',
      markup: ['online', 'away', 'busy', 'offline']
        .map(
          (status) =>
            `<vera-avatar scale="lg" name="Katherine Johnson"><span data-vera-part="status" data-status="${status}">${status}</span></vera-avatar>`,
        )
        .join(' '),
    },
    {
      title: 'Look none',
      note: 'The img as the page styles it',
      markup: `<vera-avatar data-vera-look="none"><img src="${PICTURE}" alt="Ada Lovelace"></vera-avatar>`,
    },
  ],
} as const satisfies ComponentDemo;
