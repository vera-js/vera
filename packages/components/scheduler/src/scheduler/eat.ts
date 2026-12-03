/** **The click that ends a drag of ours is none.** It comes before the next task. */
export const eatClick = (doc: Document): void => {
  const onClick = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  doc.addEventListener('click', onClick, true);
  doc.defaultView?.setTimeout(() => doc.removeEventListener('click', onClick, true), 0);
};

const released = ['pointerup', 'pointermove', 'pointerdown'] as const;

/** For a drag given up with the button still down: its release is no press. One outside the window is heard of by the next move or press. */
export const eatRelease = (doc: Document): void => {
  const until = (event: PointerEvent): void => {
    if (event.type === 'pointermove' && event.buttons !== 0) return;
    for (const type of released) doc.removeEventListener(type, until, true);
    if (event.type === 'pointerup') eatClick(doc);
  };
  for (const type of released) doc.addEventListener(type, until, true);
};
