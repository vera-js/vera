/** **Whether find-in-page can open what is `hidden="until-found"`**: the event and the way it is hidden, both. */
export const opensByFind = (node: Element): boolean => 'onbeforematch' in node && typeof CSS !== 'undefined' && CSS.supports('content-visibility', 'hidden');
