/** **The table's events**: each bubbles from the `<table>`, made by the table's own window, which is not always this module's. */

/** What an event carries, as the entry that sends it declares it: each entry declares its own, and this names none. */
type DetailOf<K extends keyof GlobalEventHandlersEventMap> = GlobalEventHandlersEventMap[K] extends CustomEvent<infer Detail> ? Detail : never;

/** Answers false where the page canceled it. */
export const fire = <K extends keyof GlobalEventHandlersEventMap>(table: Element, type: K, detail: DetailOf<K>, cancelable = false): boolean => {
  const view = (table.ownerDocument.defaultView ?? globalThis) as typeof globalThis;
  return table.dispatchEvent(new view.CustomEvent(type, { detail, bubbles: true, cancelable }));
};
