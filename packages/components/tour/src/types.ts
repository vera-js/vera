/** The types that more than one file of the package uses, or that it gives out. */

/** `beforetourstep`'s and `tourstep`'s detail: the step's place, from 0, and the author's element for it. */
export type TourStepDetail = { index: number; step: HTMLElement };

/** Why it ended: the last step's button, the close button, Escape, or a call or the element's removal. */
export type TourEndReason = 'done' | 'close' | 'escape' | 'script';

/** The detail of `tourend`: why it ended, and at which step. */
export type TourEndDetail = { reason: TourEndReason; index: number };
