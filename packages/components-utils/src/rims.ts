/**
 * **What of an element's box is no part of its `width` or `height`** (or of their bounds), along one axis: a content box's paddings and
 * borders. Summed, not the box less its computed width: that leaves a scrollbar out too.
 */
export const rimsOf = (style: CSSStyleDeclaration, tall: boolean): number => {
  if (style.boxSizing === 'border-box') return 0;
  const rims = tall ? [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth] : [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth];
  return rims.reduce((sum, rim) => sum + (parseFloat(rim) || 0), 0);
};
