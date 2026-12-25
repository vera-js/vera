import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-resizer]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const resizerDemo = {
  ask: 'Drag each bar, then use the arrows, Home, End and Enter. Is the bar easy to find and to hold? A double click gives the size back.',
  states: [
    {
      title: 'A sidebar',
      markup:
        '<div style="display:flex;inline-size:100%;min-block-size:8em"><aside style="width:180px;min-width:100px;max-width:320px">Files</aside><div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="180" aria-label="Files width"></div><div style="flex:1;min-width:0;padding-inline-start:1em">Editor</div></div>',
    },
    {
      title: 'An inspector it names, which a drag can collapse',
      note: 'In Spanish: what a screen reader hears',
      markup:
        '<div lang="es" style="display:flex;inline-size:100%;min-block-size:8em"><div style="flex:1;min-width:0">Lienzo</div><div data-vera-resizer data-vera-collapsible data-vera-value-text="{count} píxeles" data-vera-collapsed-text="Contraído" role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="160" aria-controls="demo-resizer-inspector" aria-label="Ancho del inspector"></div><aside id="demo-resizer-inspector" style="width:160px;min-width:120px;max-width:280px;padding-inline-start:1em">Inspector</aside></div>',
    },
    {
      title: 'Up and down',
      note: 'An arrow moves it 5 pixels, with Shift 20',
      markup:
        '<div style="inline-size:100%"><div style="height:60px;min-height:40px;max-height:160px">Preview</div><div data-vera-resizer data-vera-step-sizes="5 20" role="separator" tabindex="0" aria-orientation="horizontal" aria-valuenow="60" aria-label="Preview height"></div><div>Console</div></div>',
    },
    {
      title: 'Served collapsed',
      note: 'Enter on the bar opens it',
      markup:
        '<div style="display:flex;inline-size:100%;min-block-size:5em"><aside data-vera-collapsed hidden style="width:160px;min-width:100px;max-width:280px">Files</aside><div data-vera-resizer role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="0" aria-valuetext="Collapsed" aria-label="Files width, collapsed"></div><div style="flex:1;min-width:0;padding-inline-start:1em">Editor</div></div>',
    },
    {
      title: 'Off, our look dropped',
      markup:
        '<div style="display:flex;inline-size:100%"><aside style="width:120px">Files</aside><div data-vera-resizer data-vera-look="none" role="separator" tabindex="0" aria-disabled="true" aria-orientation="vertical" aria-valuenow="120" aria-label="Files width, off">|</div><div style="flex:1;min-width:0">Editor</div></div>',
    },
  ],
} as const satisfies ComponentDemo;
