/** The types that more than one file of the package uses, or that it gives out. */

/** `beforecommand`'s detail: the author's own link or button, and its `value`, else its name. */
export type CommandDetail = { value: string; item: HTMLElement };

/** One command. */
export type Command = {
  /** The author's own link or button. */
  node: HTMLElement;
  /** It, and each `<li>` around it inside the list: what is hidden when nothing in it is found. */
  boxes: Element[];
  /** Its `value`, else its name. */
  value: string;
  /** Its name and its keywords, folded, with a line break between: a typed word holds none, so it never matches across. */
  text: string;
};
