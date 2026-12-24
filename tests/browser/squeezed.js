/** **Whether a button is narrower than what is in it**: its words reach past its edge, or its icon lost its width. */
export const squeezed = (button) => {
  const range = document.createRange();
  range.selectNodeContents(button);
  const [box, inside] = [button.getBoundingClientRect(), range.getBoundingClientRect()];
  const icon = button.querySelector('svg');
  return inside.right > box.right + 0.5 || inside.left < box.left - 0.5 || (icon !== null && icon.getBoundingClientRect().width < Number(icon.getAttribute('width')) - 0.5);
};
