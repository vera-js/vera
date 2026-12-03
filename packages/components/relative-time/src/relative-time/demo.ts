import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-relative-time>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change). The page is generated once, so its moments are fixed and long past or far ahead.
 */
export const relativeTimeDemo = {
  ask: 'Do the words read as a person would say them, in each language?',
  states: [
    { title: 'Past the threshold', note: 'the date, after 30 days', markup: '<p>Posted <vera-relative-time><time datetime="2026-01-02T10:00:00Z">January 2, 2026</time></vera-relative-time></p>' },
    { title: 'Off the shared clock', note: 'clock="manual": update() moves it', markup: '<p>Saved <vera-relative-time clock="manual" threshold="Infinity"><time datetime="2016-03-01T09:00:00Z">March 1, 2016</time></vera-relative-time></p>' },
    { title: 'Never the date', note: 'threshold="Infinity"', markup: '<p>Founded <vera-relative-time threshold="Infinity"><time datetime="2016-03-01T09:00:00Z">March 1, 2016</time></vera-relative-time></p>' },
    { title: 'Ahead', markup: '<p>Due <vera-relative-time threshold="Infinity"><time datetime="2099-12-31">December 31, 2099</time></vera-relative-time></p>' },
    {
      title: 'In German, with the full date as a title',
      markup: '<p lang="de">Gegründet <vera-relative-time threshold="Infinity" with-title><time datetime="2016-03-01T09:00:00Z">1. März 2016</time></vera-relative-time></p>',
    },
  ],
} as const satisfies ComponentDemo;
