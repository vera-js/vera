/**
 * **A stand-in anchor**: a `popover="manual"` node of ours that a popup can be anchored to in place of its trigger, or
 * at a point. Two places need it, both measured on Chromium 159, Firefox 159 and WebKit 27 (Windows):
 *
 * - Firefox places an anchored popup in the top layer where its trigger would be WITHOUT the transform on it or on an
 *   ancestor. `over()` puts the stand-in on the trigger's painted box and hands the popup its name.
 * - A `position: fixed` point inside a transformed ancestor is placed against that ancestor, on every engine. `at()`
 *   puts the point in the top layer, where no ancestor's transform reaches it.
 *
 * `over()` asks no engine's name: where nothing on the way up is transformed it does nothing, and otherwise it compares
 * where the engine places an anchored box with where the trigger is painted, so it stops by itself once they agree. The
 * stand-in must be in the top layer BEFORE the popup (one shown after it anchors nothing, on all three), so while a
 * transform was found it stays shown, and only the name the popup uses changes.
 */

/** The properties that move what an element paints without moving its layout box. */
const MOVES = ['transform', 'translate', 'scale', 'rotate', 'offsetPath', 'perspective'] as const;

/** Open as a popover; false where the selector does not parse (a DOM with no popovers). */
export const isPopoverOpen = (node: Element): boolean => {
  try {
    return node.matches(':popover-open');
  } catch {
    return false;
  }
};

export type StandIn = {
  /** What it serves: a caller whose render replaced either makes a new one. */
  readonly popup: HTMLElement;
  readonly trigger: HTMLElement | null;
  /** Before the popup opens from its trigger: placed over the trigger, where a transform makes that necessary. */
  over(): void;
  /** Before the popup opens at a point, or at a box (a selection's), in viewport pixels. */
  at(x: number, y: number, width?: number, height?: number): void;
  /**
   * The popup open at a point or box, that point moved (a scroll): only the stand-in moves. Shown again it would come after the popup in the
   * top layer and anchor nothing, on all three engines. False where nothing is open to move, so the caller opens it with at().
   */
  move(x: number, y: number, width?: number, height?: number): boolean;
  /** The popup closed: hidden once its exit transition is over, so a fading popup does not jump. */
  closed(): void;
  /** Hides it and takes its node out. */
  release(): void;
};

export type StandInOptions = {
  /** The popup, a popover. */
  popup: HTMLElement;
  /** What the popup is anchored to (`over()`), already carrying `name`; null for a popup opened at a point. */
  trigger: HTMLElement | null;
  /** Where the node goes: light DOM or a shadow root, in the popup's own tree, since anchor names are scoped to a tree. */
  parent: Node;
  /** The trigger's anchor name. The stand-in's is this with `-at` after it. */
  name: string;
  /** Called with the anchor name the popup is to use. */
  use: (name: string) => void;
  /** The node's `data-vera-part`. */
  part: string;
  /**
   * Writes the trigger's anchor name, where the caller writes it only at the first open: run once, by `over()`, after
   * its own reads and before its writes, so no read finds a style written in the same open. `over()` on a popup already
   * open returns before it, so a caller that passes a mark calls `over()` only on a closed popup (the popover's press
   * finds no popup to open in an open one).
   */
  mark?: () => void;
};

export const createStandIn = ({ popup, trigger, parent, name, use, part, mark }: StandInOptions): StandIn => {
  const own = `${name}-at`;
  /** The popup's own window: it may be in a frame. */
  const view = popup.ownerDocument.defaultView as Window & typeof globalThis;
  let node: HTMLElement | null = null;
  /** The roots whose transitions can move the trigger: the document, and each shadow root on the way up. */
  let roots: Node[] = [];
  let frame = 0;
  let observer: MutationObserver | null = null;
  /** Placed for the open that is about to happen. */
  let armed = false;
  /** The caller's mark, until `over()` has run it. */
  let marking = mark;
  /** Counts the opens, so a wait for an earlier close cannot hide a later open's stand-in. */
  let opens = 0;
  /** The node's own box when it is written at 0,0 and 100px square: the origin, and a CSS zoom above it, measured. */
  let origin = { x: 0, y: 0, across: 1, down: 1 };

  const write = (left: string, top: string, width: string, height: string) => {
    const style = node!.style;
    style.left = left;
    style.top = top;
    style.width = width;
    style.height = height;
  };
  const put = (x: number, y: number, width: number, height: number) =>
    write(`${(x - origin.x) / origin.across}px`, `${(y - origin.y) / origin.down}px`, `${width / origin.across}px`, `${height / origin.down}px`);

  /**
   * True when the trigger or anything above it, in the flat tree, carries a transform; notes the roots it crosses in
   * `crossed`, which becomes `roots` only after `hide()` has taken the listeners off the previous ones.
   */
  const moved = (crossed: Node[]): boolean => {
    let found = false;
    let at: Node | null = trigger;
    while (at !== null) {
      if (at.nodeType === 1) {
        const style = view.getComputedStyle(at as Element);
        for (const property of MOVES) if ((style[property] || 'none') !== 'none') found = true;
        at = (at as Element).assignedSlot ?? at.parentNode;
      } else if ((at as ShadowRoot).host !== undefined) {
        crossed.push(at);
        at = (at as ShadowRoot).host;
      } else at = null;
    }
    return found;
  };

  const show = () => {
    if (node === null) {
      node = popup.ownerDocument.createElement('span');
      node.setAttribute('aria-hidden', 'true');
      node.setAttribute('data-vera-part', part);
      node.setAttribute('popover', 'manual');
      node.style.cssText =
        `position:fixed;inset:auto;margin:0;padding:0;border:0;min-width:0;min-height:0;overflow:hidden;background:none;pointer-events:none;anchor-name:${own};position-anchor:${name}`;
      popup.addEventListener('beforetoggle', onBeforeToggle);
    }
    /** In place again where the page's own rendering took it out: a disconnected popover cannot be shown. */
    if (node.parentNode !== parent) parent.appendChild(node);
    armed = true;
    opens++;
    write('0px', '0px', '100px', '100px');
    node.showPopover?.();
    const box = node.getBoundingClientRect();
    origin = { x: box.left, y: box.top, across: box.width / 100 || 1, down: box.height / 100 || 1 };
    /** A popup taken out of the page closes with no `toggle`, so its parent says so. */
    const home = popup.parentNode;
    if (home !== null) {
      observer = new view.MutationObserver(() => {
        if (popup.parentNode !== home) hide();
      });
      observer.observe(home, { childList: true });
    }
    /** The open it was shown for may be refused (the page prevents the click): then nothing is left behind. */
    const mine = opens;
    view.setTimeout(() => {
      if (mine === opens && !isPopoverOpen(popup)) hide();
    }, 0);
  };

  /** Where the engine puts a box anchored to the trigger, against where the trigger is painted. */
  const settle = () => {
    write('anchor(left)', 'anchor(top)', 'anchor-size(width)', 'anchor-size(height)');
    const said = node!.getBoundingClientRect();
    const painted = trigger!.getBoundingClientRect();
    const agree =
      Math.abs(said.left - painted.left) < 1 && Math.abs(said.top - painted.top) < 1 && Math.abs(said.width - painted.width) < 1 && Math.abs(said.height - painted.height) < 1;
    if (!agree) put(painted.left, painted.top, painted.width, painted.height);
    use(agree ? name : own);
  };
  /** Once a frame, after a scroll, a resize or the end of a transition or an animation. */
  const follow = () => {
    frame ||= view.requestAnimationFrame(() => {
      frame = 0;
      if (observer !== null) settle();
    });
  };

  /**
   * An open we did not place (the page's `showPopover()`, another button's `popovertarget`): back to the trigger's own
   * name, or the popup would be anchored to a hidden node. Before an open and never at a close, where it would move a
   * popup that is still fading out.
   */
  const onBeforeToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'open') return;
    if (!armed) {
      hide();
      use(name);
    }
    armed = false;
  };

  const hide = () => {
    armed = false;
    if (observer === null) return;
    observer.disconnect();
    observer = null;
    view.cancelAnimationFrame(frame);
    frame = 0;
    view.removeEventListener('scroll', follow, true);
    view.removeEventListener('resize', follow);
    for (const root of roots) {
      root.removeEventListener('transitionend', follow);
      root.removeEventListener('animationend', follow);
    }
    if (node !== null && isPopoverOpen(node)) node.hidePopover();
  };

  return {
    popup,
    trigger,
    over() {
      /** Reopened inside its exit, the popup never left the top layer: a stand-in shown now would be after it and anchor nothing. */
      if (isPopoverOpen(popup)) {
        if (observer !== null) settle();
        return;
      }
      /**
       * Read before anything is written: a computed `transform` read after `hide()` and `use()` have written lays the page
       * out again, once an open (Chromium, traced, 200 first opens of a popover). The caller's own reads go first too:
       * with the popover's crossed check also ahead of every write, its Layout over those opens read 163 ms where it read
       * 226 (A/A 222).
       */
      const crossed: Node[] = [popup.ownerDocument];
      const transformed = trigger !== null && view.CSS?.supports?.('top', 'anchor(top)') === true && /*@__NOINLINE__*/ moved(crossed);
      /** The caller's mark reads the trigger's computed anchor name, so it too runs before `hide()` writes anything. */
      marking?.();
      marking = undefined;
      hide();
      use(name);
      if (!transformed) return;
      roots = crossed;
      show();
      settle();
      view.addEventListener('scroll', follow, true);
      view.addEventListener('resize', follow);
      for (const root of roots) {
        root.addEventListener('transitionend', follow);
        root.addEventListener('animationend', follow);
      }
    },
    at(x, y, width = 0, height = 0) {
      hide();
      /*@__NOINLINE__*/ show();
      put(x, y, width, height);
      use(own);
    },
    move(x, y, width = 0, height = 0) {
      if (node === null || !isPopoverOpen(node) || !isPopoverOpen(popup)) return false;
      put(x, y, width, height);
      return true;
    },
    closed() {
      if (observer === null) return;
      const mine = opens;
      void Promise.allSettled((popup.getAnimations?.() ?? []).map((animation) => animation.finished)).then(() => {
        if (mine === opens && !isPopoverOpen(popup)) hide();
      });
    },
    release() {
      hide();
      popup.removeEventListener('beforetoggle', onBeforeToggle);
      node?.remove();
      node = null;
    },
  };
};
