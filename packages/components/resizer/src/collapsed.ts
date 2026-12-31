/** **The rules of a collapsed panel**, which the bar's behavior needs with its look and without it. */

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** A split view's panes carry the mark too, and are laid out by it. */
  '[data-vera-collapsed][hidden]:not([data-vera-pane]){flex:0 0 0!important;min-width:0!important;min-height:0!important;width:0!important;height:0!important;padding:0!important;border:0!important;margin:0!important;overflow:hidden!important}' +
  /**
   * Out of reach of Tab and of a reader, whatever the page says of its `display`. The first is for an engine without `until-found`: no engine we
   * test on is one, so no row reads it.
   */
  '[data-vera-collapsed][hidden]:not([data-vera-pane],[hidden="until-found"]){display:none!important}[data-vera-collapsed][hidden="until-found"]:not([data-vera-pane]){content-visibility:hidden!important}';
