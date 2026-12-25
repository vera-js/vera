/** **What is seen of a button that is on**, on a white page and in any color space: whether its words are at 4.5 to 1 on its fill, and whether it has an edge inside its box. */
export const legible = (node) => {
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const light = (...colors) => {
    for (const color of ['#fff', ...colors]) {
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const { color, backgroundColor, boxShadow } = getComputedStyle(node);
  const [high, low] = [light(color), light(backgroundColor)].sort((a, b) => b - a);
  return [(high + 0.05) / (low + 0.05) >= 4.5, /inset/.test(boxShadow)];
};
