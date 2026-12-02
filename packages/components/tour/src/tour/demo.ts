import type { ComponentDemo } from '@verajs/shared-types';

const START = '<button type="button" data-vera-part="start" hidden>Take the tour</button>';
const steps = (id: string, more = ''): string =>
  `<li><h3>Your data</h3><p>Take it with you as a file.</p><a data-vera-part="target" href="#${id}">Go to Export</a></li><li${more}><h3>Find anything</h3><p>Type a name.</p><a data-vera-part="target" href="#${id}-find">Go to Find</a></li><li><h3>That is all</h3><p>A step about nothing on the page.</p></li>`;
const page = (id: string): string => `<p><button type="button" id="${id}">Export</button> <input id="${id}-find" aria-label="Find"></p>`;

/**
 * **<vera-tour>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const tourDemo = {
  ask: 'Take the tour with the keyboard, then with a pointer. Judge where focus goes, where the step lies, and whether the outline is enough with no dimmed page.',
  states: [
    { title: 'A list that becomes a tour', markup: `${page('td1')}<vera-tour><details><summary>Show me around</summary><ol>${steps('td1')}</ol></details>${START}</vera-tour>` },
    {
      title: 'Its own words, above its target, focus kept in the field at step 2',
      markup: `${page('td2')}<vera-tour placement="top" count-message="Step {number} of {count}" about-message="Points at {name}" previous-text="Before" next-text="After" done-text="Got it" close-text="Stop"><ol data-vera-part="steps">${steps('td2', ' data-stay-in data-placement="end"')}</ol>${START}</vera-tour>`,
    },
    {
      title: 'A panel of the page, look none',
      markup: `${page('td3')}<vera-tour data-vera-look="none"><ol>${steps('td3')}</ol>${START}<div data-vera-part="panel" hidden><div data-vera-part="step"></div><button type="button" data-vera-part="previous">‹</button> <span data-vera-part="count"></span> <button type="button" data-vera-part="next">›</button> <button type="button" data-vera-part="done">Done</button> <button type="button" data-vera-part="close">Close</button></div></vera-tour>`,
    },
  ],
} as const satisfies ComponentDemo;
