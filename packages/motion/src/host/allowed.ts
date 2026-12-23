/**
 * **What a script drives stops while the visitor asks for less motion, and goes on when they no longer do.** A rule in a
 * stylesheet follows the setting by itself; a listener has to be told. `go` attaches and `rest` detaches and puts the
 * elements at their rest, each called once now or at the change. Answers the undoing, which rests.
 */
export const whileAllowed = (view: Window, go: () => void, rest: () => void): (() => void) => {
  const less = view.matchMedia('(prefers-reduced-motion: reduce)');
  const turn = (): void => (less.matches ? rest() : go());
  less.addEventListener('change', turn);
  turn();
  return () => {
    less.removeEventListener('change', turn);
    rest();
  };
};
