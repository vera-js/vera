import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-range>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const rangeDemo = {
  ask: 'Does the fill end under the middle of the thumb at every value, both ends included? Are the thumb and the focus ring clear? Do the ticks stand where the thumb stops? On a phone, does a vertical swipe over a slider still scroll the page? With two thumbs: does each move from everywhere on the track, also when both stand on one value, and is the ring on the one the keys move?',
  states: [
    {
      title: 'A slider with its value',
      markup:
        '<vera-range><label for="rg-volume">Volume</label> <span data-vera-part="value"></span> <input id="rg-volume" type="range" name="volume" value="40"></vera-range>',
    },
    {
      title: 'In a unit, in German',
      note: 'a screen reader says the unit too',
      markup:
        '<div lang="de"><vera-range unit="kilometer-per-hour"><label for="rg-speed">Tempo</label> <span data-vera-part="value"></span> <input id="rg-speed" type="range" min="0" max="130" step="0.5" value="72.5"></vera-range></div>',
    },
    {
      title: 'Ticks from its datalist',
      markup:
        '<vera-range><input type="range" aria-label="Size" list="rg-sizes" step="25" value="50"><datalist id="rg-sizes"><option value="0"></option><option value="25"></option><option value="50"></option><option value="75"></option><option value="100"></option></datalist></vera-range>',
    },
    {
      title: 'A fill from the middle',
      note: 'origin="0" on a scale from -50 to 50',
      markup: '<vera-range origin="0"><input type="range" aria-label="Balance" min="-50" max="50" value="-20"></vera-range>',
    },
    {
      title: 'Two thumbs',
      note: 'two inputs of yours, the low end first; push one against the other',
      markup:
        '<vera-range unit="percent"><span data-vera-part="value"></span> <input type="range" name="from" aria-label="Lowest" value="20"> <input type="range" name="to" aria-label="Highest" value="80"></vera-range>',
    },
    {
      title: 'Two thumbs, upright and right to left',
      note: 'the first pair at one value, at the top end',
      markup:
        '<vera-range orientation="vertical"><input type="range" aria-label="Lowest" value="100"><input type="range" aria-label="Highest" value="100"></vera-range> ' +
        '<div dir="rtl"><vera-range><input type="range" aria-label="Lowest" value="30"><input type="range" aria-label="Highest" value="60"></vera-range></div>',
    },
    {
      title: 'Scales and variant',
      markup:
        '<vera-range scale="sm"><input type="range" aria-label="Small" value="30"></vera-range><br><vera-range scale="lg"><input type="range" aria-label="Large" value="30"></vera-range><br>' +
        '<vera-range variant="neutral"><input type="range" aria-label="Neutral" value="60"></vera-range>',
    },
    {
      title: 'Vertical',
      note: 'up is more, by pointer and by key',
      markup: '<vera-range orientation="vertical"><input type="range" aria-label="Bass" value="70"></vera-range> <vera-range orientation="vertical" origin="50"><input type="range" aria-label="Treble" value="30"></vera-range>',
    },
    { title: 'Right to left', markup: '<div dir="rtl"><vera-range><input type="range" aria-label="Volume" value="25"></vera-range></div>' },
    { title: 'Disabled', markup: '<vera-range><input type="range" aria-label="Locked" value="40" disabled></vera-range>' },
    { title: "Our look dropped (the engine's own slider)", markup: '<vera-range data-vera-look="none"><input type="range" aria-label="Plain" value="50"></vera-range>' },
  ],
} as const satisfies ComponentDemo;
