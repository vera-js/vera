import type { ComponentDemo } from '@verajs/shared-types';

const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='480' height='320'%3E%3Crect width='480' height='320' fill='teal'/%3E%3Ccircle cx='160' cy='120' r='80' fill='gold'/%3E%3C/svg%3E";
const field = (side: string, value: number): string =>
  `<label>${side} <input type="number" data-vera-part="${side}" min="0" max="100" step="any" value="${value}"></label> `;
const inner = (left: number, top: number, width: number, height: number): string =>
  `<div data-vera-part="picture"><img src="${PICTURE}" alt="A gold circle on teal"></div><p>${field('left', left)}${field('top', top)}${field('width', width)}${field('height', height)}</p>`;

const TURN =
  '<p><label>turn <input type="number" data-vera-part="turn" min="0" max="270" step="90" value="90"></label> <button type="button" data-vera-part="turn-left" hidden>Turn left</button> <button type="button" data-vera-part="turn-right" hidden>Turn right</button></p><p role="status" data-vera-part="turned"></p>';

/**
 * **<vera-image-cropper>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const imageCropperDemo = {
  ask: 'Drag the frame and its handles, zoom with the range, Ctrl and the wheel or two fingers, turn it with the buttons, then type in the fields. Judge whether the handles are easy to hit, and whether the fields read as the same thing.',
  states: [
    { title: 'Free, with a preview', markup: `<vera-image-cropper>${inner(10, 10, 50, 60)}<label>Zoom <input type="range" data-vera-part="zoom" min="1" max="8" step="any"></label><div data-vera-part="preview" style="width:120px"><img src="${PICTURE}" alt=""></div></vera-image-cropper>` },
    { title: 'Turned a quarter, in its own words, with a preview', markup: `<vera-image-cropper turned-text="Now at {degrees}°">${inner(20, 10, 60, 50)}${TURN}<div data-vera-part="preview" style="width:120px"><img src="${PICTURE}" alt=""></div></vera-image-cropper>` },
    { title: 'Square, at least 100 pixels wide, look none', markup: `<vera-image-cropper ratio="1" min-width="100" data-vera-look="none">${inner(0, 0, 100, 100)}</vera-image-cropper>` },
  ],
} as const satisfies ComponentDemo;
