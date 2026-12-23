/** **The table's events**: each bubbles from the `<table>`, made by the table's own window, which is not always this module's. */
type TableEvent = 'beforetablesort' | 'tablesort' | 'tableselect' | 'beforetableexpand' | 'tableexpand';

/** Answers false where the page canceled it. */
export const fire = <K extends TableEvent>(table: Element, type: K, detail: GlobalEventHandlersEventMap[K]['detail'], cancelable = false): boolean => {
  const view = (table.ownerDocument.defaultView ?? globalThis) as typeof globalThis;
  return table.dispatchEvent(new view.CustomEvent(type, { detail, bubbles: true, cancelable }));
};
