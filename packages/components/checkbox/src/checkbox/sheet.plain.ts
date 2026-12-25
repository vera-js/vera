/** **How the plain form hears that a box is to be mixed**: an animation of nothing on the input itself, in `checkbox.css` alone. See `plain-form.ts` in components-utils. */
export const NAME = 'data-vera-indeterminate';
/** "false" is not mixed: a framework writes that word for a false one. */
export const MIXED = `[data-vera-checkbox][${NAME}]:not([${NAME}="false"])`;
export const ANIMATION = 'vera-checkbox-mixed';
export const RULES = `:where(${MIXED}){animation:${ANIMATION} 1ms}@keyframes ${ANIMATION}{}`;
