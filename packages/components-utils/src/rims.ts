/**
 * **An element's paddings and borders, along one axis.** Of a content box they are no part of its `width` and `height`, nor of their bounds.
 * Summed, not the box less its computed width: that leaves a scrollbar out too.
 */
export const rimsOf = (style: CSSStyleDeclaration, tall: boolean): number => {
  const rims = tall ? [style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth] : [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth];
  return rims.reduce((sum, rim) => sum + (parseFloat(rim) || 0), 0);
};
