/** A sheet's rules in order, those inside a cascade layer in the layer's place: a component's look is in `@layer vera` in a document. */
export const rulesOf = (sheet) => [...sheet.cssRules].flatMap((rule) => (rule instanceof CSSLayerBlockRule ? rulesOf(rule) : [rule]));
