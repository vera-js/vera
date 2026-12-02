/**
 * **After a form's reset, if it was one.** The fields have their first values a moment after the event, so `after` runs a task later. A page can
 * cancel it: in its own listener, or as late as on the window, so it is asked at the event and again in the task. The first keeps a page that
 * cancels, asks, and resets again inside its listener: that inner event arrives first, and the canceled one must not end its task.
 *
 * @param node What listens, in its own root
 * @param form The form it is about, asked at each reset
 * @return Ends it, and a task that is waiting
 */
export const onReset = (node: Node, form: () => HTMLFormElement | null | undefined, after: () => void): (() => void) => {
  const win = node.ownerDocument!.defaultView as Window;
  const root = node.getRootNode();
  let timer = 0;
  const listen = (event: Event): void => {
    if (event.defaultPrevented || event.target !== form()) return;
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      if (!event.defaultPrevented) after();
    }, 0);
  };
  root.addEventListener('reset', listen);
  return () => {
    win.clearTimeout(timer);
    root.removeEventListener('reset', listen);
  };
};
