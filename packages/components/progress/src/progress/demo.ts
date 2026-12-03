import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-progress>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const progressDemo = {
  ask: 'Is the share done readable at a glance, as a bar and as a ring? Does "busy" read as busy, with and without reduced motion, and never as a value? Does danger look different without its color?',
  states: [
    {
      title: 'A bar with its value',
      markup:
        '<vera-progress><label for="pg-upload">Upload</label> <span data-vera-part="value"></span> <progress id="pg-upload" value="38" max="100"></progress></vera-progress>',
    },
    {
      title: 'A buffer',
      note: 'Played to 30%, loaded to 70%',
      markup: '<vera-progress buffer="70"><progress aria-label="Video" value="30" max="100"></progress></vera-progress>',
    },
    { title: 'Busy, no value yet', markup: '<vera-progress><progress aria-label="Preparing"></progress></vera-progress>' },
    {
      title: 'Rings',
      markup:
        '<vera-progress shape="circle"><progress aria-label="Backup" value="0.7"></progress></vera-progress> <vera-progress shape="circle"><progress aria-label="Connecting"></progress></vera-progress>',
    },
    {
      title: 'Scales',
      markup:
        '<vera-progress scale="sm"><progress aria-label="Small" value="0.4"></progress></vera-progress><br><vera-progress scale="lg"><progress aria-label="Large" value="0.4"></progress></vera-progress><br>' +
        '<vera-progress scale="sm" shape="circle"><progress aria-label="Small ring" value="0.4"></progress></vera-progress> <vera-progress scale="lg" shape="circle"><progress aria-label="Large ring" value="0.4"></progress></vera-progress>',
    },
    {
      title: 'Variants',
      note: 'danger is striped as well as colored',
      markup:
        '<vera-progress variant="neutral"><progress aria-label="Neutral" value="0.6"></progress></vera-progress><br><vera-progress variant="danger"><progress aria-label="Failed at 60%" value="0.6"></progress></vera-progress><br>' +
        '<vera-progress variant="danger" shape="circle"><progress aria-label="Failed at 60%" value="0.6"></progress></vera-progress>',
    },
    {
      title: 'In a unit, in German',
      markup:
        '<div lang="de"><vera-progress unit="megabyte"><span data-vera-part="value"></span> von 1.200 MB <progress aria-label="Download" value="512.5" max="1200"></progress></vera-progress></div>',
    },
    {
      title: 'Said when it is done',
      note: 'done-label: one message at the end, never one per tick',
      markup: '<vera-progress done-label="Upload complete"><progress aria-label="Upload" value="90" max="100"></progress></vera-progress>',
    },
    { title: "Our look dropped (the engine's own bar)", markup: '<vera-progress data-vera-look="none"><progress aria-label="Plain" value="0.5"></progress></vera-progress>' },
  ],
} as const satisfies ComponentDemo;
