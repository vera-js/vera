import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-split-panel>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const splitPanelDemo = {
  ask: 'Judge the bars, their focus ring and how near a press has to be. Try a drag past a minimum, the arrows with Shift, Enter on the first bar, and a double click.',
  states: [
    {
      title: 'Three panes',
      note: 'sizes="160px 1fr 140px": the outer two keep their pixels when the window changes. The first may collapse.',
      markup:
        '<vera-split-panel sizes="160px 1fr 140px" style="block-size:12rem"><nav aria-label="Files" style="min-width:100px" data-vera-collapsible>Files</nav><main>Editor</main><aside aria-label="Outline">Outline</aside></vera-split-panel>',
    },
    {
      title: 'Stacked, with snap points',
      note: 'orientation="vertical", snap="25% 50% 75%" and snap-threshold="20", and a bar of the author\'s own.',
      markup:
        '<vera-split-panel orientation="vertical" snap="25% 50% 75%" snap-threshold="20" divider-label="Console height" style="block-size:14rem"><div>Page</div><div data-vera-part="divider"></div><div>Console</div></vera-split-panel>',
    },
    {
      title: 'Disabled, and one collapsed to a rail',
      note: 'disabled, and data-vera-collapsed on a pane with data-vera-collapsible="48px".',
      markup:
        '<vera-split-panel disabled style="block-size:8rem"><nav aria-label="Tools" data-vera-collapsible="48px" data-vera-collapsed>Tools</nav><main>Canvas</main></vera-split-panel>',
    },
  ],
} as const satisfies ComponentDemo;
