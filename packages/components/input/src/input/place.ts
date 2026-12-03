/** **The parts beside the input, in the order they stand**, whichever option was turned on first. */
const ORDER: readonly (string | null)[] = ['caps-lock', 'reveal', 'loading', 'clear', 'stepper'];

/** Puts `part` after the input, behind those of our parts that stand before it. */
export const place = (input: HTMLInputElement, part: Element): void => {
  const rank = ORDER.indexOf(part.getAttribute('data-vera-part'));
  let at: Element = input;
  for (let next = input.nextElementSibling; next?.hasAttribute('data-vera-input'); next = next.nextElementSibling) {
    const its = ORDER.indexOf(next.getAttribute('data-vera-part'));
    if (its < 0 || its > rank) break;
    at = next;
  }
  at.after(part);
};
