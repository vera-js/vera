/**
 * **Inlined single-use functions in the production bundles, counted** (2026-10-23). The minifier pastes a function that
 * has ONE caller into that caller as an immediately-invoked arrow (`((a,b)=>{…})(x,y)`), building a function object on
 * every call. A refactor that removed two exports left two of core's render-path helpers with one caller each, and the
 * resulting IIFEs cost headed Firefox ~1–2% on component creation and churn — in no source diff, since the hot code
 * itself was unchanged (`docs/BROWSER-LEDGER.md`, "The minifier inlines a function with ONE caller"). The fix was
 * terser's `@__NOINLINE__` annotation at the two calls; this pins every bundle's count so the NEXT such site is a deliberate, raced edit:
 * a higher count fails until the change is measured on the engines and the pin raised; a lower one asks for the pin to
 * be lowered, so the numbers stay exact (as the size claims do).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import ts from 'typescript';
import { iifes } from './iife-count.mjs';
import { packageDirs } from '../scripts/packages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/**
 * "own sheet" below (2026-12-02): adoptOwnSheet has a second caller in every bundle that inlines it (a kept move into
 * another root adopts the sheet again), so it is a kept function, no longer pasted into its one caller.
 */
const PINS = {
  'packages/autoloader/dist/vera-autoloader.min.js': 0,
  'packages/core/dist/vera.min.js': 11, // 12 → 11 (2026-11-23): windowOf (pause's one caller) became timersOf, shared by pause and resume
  /** The lite tier: every site COLD, on `instantiate`'s per-call-site cache miss — `prepare` and the forged-template check
   *  `genuine` (2; 2026-11-23: `literal` has a second caller, a template inside text, so it is a kept function, no
   *  longer pasted into `genuine`). The hot calls (commit, the attribute checks, retire, `patch` in `render`) are kept
   *  calls by annotation. */
  'packages/lite/dist/vera-lite.min.js': 2,
  /**
   * The static tier (2026-11-18): it renders ONCE per element, so it has no hot path — counted so a new inlined function
   * is seen. 1: `renderInto`, `connectedCallback`'s one call, pasted in (run once per element).
   */
  'packages/static/dist/vera-static.min.js': 1,
  'packages/directives/dist/vera-directives-reactivity.min.js': 11, // 12 → 11 (2026-12-22): deactivateElement has a second caller (leave), so it is no longer pasted into unwalk; 11 → 12 (2026-12-05): runAttrAssignments lost its export, so its one caller (runAttr) takes it inline, raced headed on three engines; 13 → 11 (2026-12-01): the engine layer on the kernel adopts the base sheet and adds the delegated listener from toKernel too, so adopt and listen have two callers each and are no longer pasted in
  'packages/directives/dist/vera-directives-expressions.min.js': 0,
  'packages/directives/dist/vera-directives-untrusted.min.js': 0,
  'packages/directives/dist/vera-directives-interactions.min.js': 1,
  'packages/directives/dist/vera-directives-query.min.js': 6,
  'packages/directives/dist/vera-directives-poll.min.js': 4, // new (2026-12-23), read by source line, not raced: the four rules of poll-rhythm.ts, each called once: rhythmOf an apply, nextStep an answer, catchUpWait a return, cappedWait an input event while it polls
  'packages/directives/dist/vera-directives-remote.min.js': 2, // 3 → 2 (2026-12-03): resolveUrl judges the address that answered too, its second caller, so it is no longer pasted in
  'packages/directives/dist/vera-directives-sensors.min.js': 3,
  'packages/directives/dist/vera-directives-standalone.min.js': 23, // 24 → 23 (2026-12-22): the same, deactivateElement; 23 → 24 (2026-12-05): the same, runAttrAssignments inline; 25 → 23 (2026-12-01): the same, adopt and listen; 26 → 25 (2026-11-26): core's pause timer (inlined here) is one shared timersOf
  'packages/directives/dist/vera-directives-allow-refresh.min.js': 1, // new 2026-12-23: refreshTarget in the gate, run when a page writes a refresh's content
  'packages/directives/dist/vera-directives-compile.min.js': 4, // 3 → 4 (2026-12-25), read in the bundle, not raced: what a `missing` is asked for, made once a compile that has one; new (2026-12-24), read by source line, not raced: what a text compiles to, the refusal of an unknown action and the reader of calls, each once a compile
  'packages/directives/dist/vera-directives-each.min.js': 2, // new (2026-12-24), read by source line, not raced: the rows already on the page, once a list, and which rows stay, once a draw; the move of a row is marked to stay a call: it runs for each row that is new or moves
  'packages/directives/dist/vera-directives-core.min.js': 2, // new 2026-11-29: the kernel's own entry, counted at its port
  'packages/directives/dist/vera-directives.min.js': 33, // 34 → 33 (2026-12-22): the same, deactivateElement; 35 → 34 (2026-12-09): remote's resolveUrl judges the address that answered too, its second caller; 81 → 35 (2026-12-05): the motion pack left the root (directives carries no motion), and runAttrAssignments stays inline as before; 82 → 81 (2026-11-28): the same, motion's createRuntimeElement; 83 → 82 (2026-11-26): core's timersOf
  'packages/components/field/dist/vera-field-element.min.js': 12,
  'packages/components/field/dist/vera-field.min.js': 12,
  'packages/components/icon/dist/vera-icon-element.min.js': 2,
  'packages/components/icon/dist/vera-icon.min.js': 2,
  'packages/components/kbd/dist/vera-kbd-element.min.js': 4,
  'packages/components/kbd/dist/vera-kbd.min.js': 5,
  'packages/components/select/dist/vera-select-elements.min.js': 7, // 6 → 7 (2026-12-26), read in the bundle, not raced: the drawn check, in the sheet, once as the module loads; 5 → 6 (2026-12-24): the longest labels, in a render with sizing="options" alone
  'packages/components/spinner/dist/vera-spinner-element.min.js': 0,
  /** The tenth is borrow(), called once, where an input with a clear button is wired: once per such input, never per key (by reading the bundle). */
  'packages/components/input/dist/vera-input-element.min.js': 18, // 12 → 18 (2026-12-25), read in the bundle, not raced: six of its serving's, once per input, and of a shortcut's key; 7 → 12 (2026-12-23): a shortcut's reading, once per input that has one, and whether a key is composing; 8 → 7 (2026-12-23): the default input's attribute copy, with one caller, is gone; what serves `value` stays calls
  /** New (2026-12-03): one-caller helpers of a press, a key or a focus on the bar; none runs in a move but the write itself. Not raced yet. */
  'packages/components/resizer/dist/vera-resizer.min.js': 6, // 7 → 6 (2026-12-26): its flex row's room is met in a step, not asked for at a press
  /** New (2026-12-03): one-caller helpers of a connect, a change of the panes or a gesture's end. Not raced yet. */
  'packages/components/split-view/dist/vera-split-view-element.min.js': 14,
  'packages/components/split-view/dist/vera-split-view.min.js': 14,
  'packages/components/input/dist/vera-input.min.js': 18, // 12 → 18 (2026-12-25), read in the bundle, not raced: six of its serving's, once per input, and of a shortcut's key; 7 → 12 (2026-12-23): a shortcut's reading, once per input that has one, and whether a key is composing; 8 → 7 (2026-12-23): the same
  /** 3 (2026-11-25, new): the stepper's parts and its adoptOwnSheet, one caller each, run once per number input served (never per frame), and the box selector its sheet builds once, at load. */
  'packages/components/input/dist/vera-input-stepper.min.js': 5, // 3 → 5 (2026-12-25), read in the bundle, not raced: its two buttons and their rules, once per input with steps
  'packages/components/spinner/dist/vera-spinner.min.js': 0,
  /**
   * Dialog's three, read in the built bundles 2026-12-03, not raced: borrowStyle and dragOn, once per placed dialog with a handle, and composing, at a key
   * in a nonmodal one. A dialog with neither runs none of them.
   */
  'packages/components/dialog/dist/vera-dialog-element.min.js': 12, // 4 → 12 (2026-12-25), read in the bundle, not raced: eight of what an open or a close does, shared with the plain form: its name, the press and the Escape beside it, the drag's start; 3 → 4 (2026-12-23): whether it stays, once an opening
  'packages/components/dialog/dist/vera-dialog-ask.min.js': 12, // 4 → 12 (2026-12-25), read in the bundle, not raced: eight of what an open or a close does, shared with the plain form: its name, the press and the Escape beside it, the drag's start; new (2026-12-23): the hearing of each try to leave, once an opening
  'packages/components/dialog/dist/vera-dialog.min.js': 12, // 4 → 12 (2026-12-25), read in the bundle, not raced: eight of what an open or a close does, shared with the plain form: its name, the press and the Escape beside it, the drag's start; 3 → 4 (2026-12-23): whether it stays, once an opening
  /** 1 (2026-12-23, new): afterMotion, once per question answered. */
  'packages/components/dialog/dist/vera-dialog-confirm.min.js': 2, // 1 → 2 (2026-12-25), read in the bundle, not raced: its opening and the events told for it, once per question
  /**
   * 6 each (2026-11-25, new): checkbox's one-caller helpers (the input lookup, the tracking, the marks and their writes,
   * the serving, the mixed listener) run once per input served, never per frame; these bytes were raced headed on
   * three engines, against core's floor and against Shoelace, MUI and Chakra. 6 → 7 (2026-12-06): the marks go through
   * components-utils' borrow(), whose one caller here is pasted in; raced headed on three engines against the bytes before it.
   * 7 → 8 (2026-12-15, the switch split): the shared look's selector builder (components-utils' checkable-look), one
   * caller, run once as the module is evaluated, never per input; raced in the comp batch against main's bytes.
   */
  'packages/components/checkbox/dist/vera-checkbox-element.min.js': 5, // 8 → 5 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in
  'packages/components/checkbox/dist/vera-checkbox.min.js': 5, // 8 → 5 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in
  /**
   * 7 each (2026-12-15, new: switch, split out of checkbox), read in the built bundles: the look's selector builder (once,
   * at module evaluation), and per input served the same one-caller helpers as checkbox's less the mixed listener: the
   * input lookup, the tracking, the serving, the marks, borrow() and borrow()'s store. Raced in the comp batch.
   */
  'packages/components/switch/dist/vera-switch-element.min.js': 4, // 7 → 4 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in
  'packages/components/switch/dist/vera-switch.min.js': 4, // 7 → 4 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in
  /** 1 each (2026-12-15, new, read in the built bundles): the look alone pastes the look's selector builder, once at module evaluation. */
  'packages/components/checkbox/dist/vera-checkbox-look.min.js': 1,
  'packages/components/switch/dist/vera-switch-look.min.js': 1,
  /**
   * 2 each (2026-12-01, new; 1 since 2026-12-02, "own sheet"): tree's parentOf, whose one caller is the ArrowLeft key, and the shared adoptOwnSheet, called
   * once per element connected; neither runs per frame. These bytes were raced headed on three engines, against the
   * floor and against Shoelace and Chakra.
   */
  'packages/components/tree/dist/vera-tree-element.min.js': 9, // 7 → 9 (2026-12-25), read in the bundle, not raced: a page's own toggle and move, a call each; 6 → 7 (2026-12-24): the report of a page's isOpen that throws, only then
  'packages/components/tree/dist/vera-tree.min.js': 9, // 7 → 9 (2026-12-25), read in the bundle, not raced: a page's own toggle and move, a call each; 6 → 7 (2026-12-24): the report of a page's isOpen that throws, only then
  /** The opt-in form entry: the tree's 6, and 4 of its form helpers with one caller each (raced as built, its tree-form and tree-select cells). */
  'packages/components/tree/dist/vera-tree-form.min.js': 13, // 10 → 13 (2026-12-25), read in the bundle, not raced: a page's own toggle and move, a call each, and the order a form gives back, once per reset; 9 → 10 (2026-12-24): the report of a page's isOpen that throws, only then. 10 → 9 (2026-12-23): a helper left, or got a second caller
  /**
   * New 2026-12-02, read from the built bundles, not raced yet. Every one holds the shared adoptOwnSheet, called once per
   * element connected. Button's other four: the observer of its children and the marks on the control, once per control
   * served or changed, and the two of its pending state. Toolbar's other two run at a key or a press: the caret of a text
   * field, and the pressed state of a toggle. Tooltip's other one builds a rule of its sheet, at load. None runs per frame.
   */
  'packages/components-utils/dist/vera-components-utils.min.js': 8, // 7 → 8 (2026-12-25), read in the bundle, not raced: what is to run while an element lives, once per listener; 5 → 7 (2026-12-23): the outline's list and an ancestor's language or dialog, in the parts two editors share; each once per press or connect; private, inlined into the components and never shipped
  /**
   * New 2026-12-02, counted in the built bundles, not raced and not looked at one by one: the floor a later change is held to. What one serves runs
   * once per element connected or at a key or a press; whether one is in a path that runs per frame is not known from this count.
   */
  'packages/components/avatar-group/dist/vera-avatar-group.min.js': 2, // 0 → 2 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads
  'packages/components/button-group/dist/vera-button-group.min.js': 1, // 0 → 1 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads
  'packages/components/carousel/dist/vera-carousel-element.min.js': 8, // 6 → 8 (2026-12-22): pagesOf has one caller since the two axes share one measure (once per measure), and unmoved is asked once per rest; neither runs per frame. Read in the bundle and counted; timing owed
  'packages/components/carousel/dist/vera-carousel.min.js': 8, // the same two
  'packages/components/code-editor/dist/vera-code-editor-element.min.js': 19, // 12 → 19 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per editor, its reset, and the functions of a page (select, reveal, problems, plugins), a call each; 10 → 12 (2026-12-23: receive()'s answer before the editor is there, and the write of a text into the textarea, each with one caller and run once per text a page hands in)
  'packages/components/code-editor/dist/vera-code-editor-live.min.js': 5, // 2 → 5 (2026-12-23: receive()'s steps (the changes between two texts, their places, two sets of changes merged), run once per text that comes from outside, never at a key)
  'packages/components/code-editor/dist/vera-code-editor-marks.min.js': 5, // 0 → 5 (2026-12-23): its state field, and the difference of two texts and a place's bounds: a script's write of marks, never a key
  'packages/components/code-editor/dist/vera-code-editor-search.min.js': 1, // 0 → 1 (2026-12-23): openSearch's way to its editor, once a call
  'packages/components/code-editor/dist/vera-code-editor-suggestions.min.js': 6, // 0 → 6 (2026-12-23): its state field, and the difference of two texts: a script's write or an answer, never a key
  'packages/components/code-editor/dist/vera-code-editor.min.js': 19, // 12 → 19 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per editor, its reset, and the functions of a page (select, reveal, problems, plugins), a call each; 10 → 12 (2026-12-23): the same two
  'packages/components/color-picker/dist/vera-color-picker-element.min.js': 12, // 10 → 12 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per picker, and the reset it follows; 9 → 10: setupIn, called once as the module is evaluated
  'packages/components/color-picker/dist/vera-color-picker-oklch.min.js': 11, // 9 → 11 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per picker, and the reset it follows; 10 → 9 (2026-12-23): a helper left, or got a second caller; new: the element's; the space's own are called through it
  'packages/components/color-picker/dist/vera-color-picker.min.js': 12, // 10 → 12 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per picker, and the reset it follows; the same as its ./element
  'packages/components/copy-button/dist/vera-copy-button.min.js': 6, // 4 → 6 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads; the drawn check, in the sheet, once as the module loads
  'packages/components/gradient-editor/dist/vera-gradient-editor-element.min.js': 21, // 19 → 21 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per editor, and the reset it follows
  'packages/components/gradient-editor/dist/vera-gradient-editor.min.js': 21, // 19 → 21 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per editor, and the reset it follows
  'packages/components/hover-card/dist/vera-hover-card.min.js': 6, // 5 → 6 (2026-12-24): unmarkPlaced, once at the end of a closing; read by source line, not raced; 4 → 5 (2026-12-23): Escape asks whether the trigger is in an open dialog or popover, once such a key
  'packages/components/image-cropper/dist/vera-image-cropper-element.min.js': 11, // 9 → 11 (2026-12-23): a quarter turn, once a press; 8 → 10: the turn's arithmetic, at a press alone; 10 → 9: zoomTo has a second caller, the pinch
  'packages/components/image-cropper/dist/vera-image-cropper-export.min.js': 7, // 6 → 7 (2026-12-23): one toFile() call; 5 → 6: the same arithmetic, once a file
  'packages/components/image-cropper/dist/vera-image-cropper.min.js': 11, // 9 → 11 (2026-12-23): a quarter turn, once a press
  'packages/components/image/dist/vera-image.min.js': 2, // 1 → 2 (2026-12-31), read in the bundle, not raced: the two listeners of a root, a module's function now that ./behavior has it too, once a root
  'packages/components/inline-edit/dist/vera-inline-edit-element.min.js': 7, // 8 → 7 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; 7 → 8 (2026-12-25), read in the bundle, not raced: the reset it follows, once per element
  'packages/components/inline-edit/dist/vera-inline-edit.min.js': 7, // 8 → 7 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; 7 → 8 (2026-12-25), read in the bundle, not raced: the reset it follows, once per element
  'packages/components/markdown-editor/dist/vera-markdown-editor-element.min.js': 27, // 18 → 27 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per editor, its reset, and the functions of a page (format, insert, select, reveal), a call each; 22 → 18 (2026-12-23): a helper left, or got a second caller; 20 → 22 (2026-12-23: receive()'s answer before the editor is there, and the write of a text into the textarea, each with one caller and run once per text a page hands in)
  'packages/components/markdown-editor/dist/vera-markdown-editor-live.min.js': 21, // 14 → 21 (2026-12-23): the parts of one command, press or outside write; what runs in a loop or at every key is marked to stay a call; 11 → 14 (2026-12-23: receive()'s steps (the changes between two texts, their places, two sets of changes merged), run once per text that comes from outside, never at a key)
  'packages/components/markdown-editor/dist/vera-markdown-editor-marks.min.js': 5, // 0 → 5 (2026-12-23): its state field, and the difference of two texts and a place's bounds: a script's write of marks, never a key
  'packages/components/markdown-editor/dist/vera-markdown-editor-search.min.js': 1, // 0 → 1 (2026-12-23): openSearch's way to its editor, once a call
  'packages/components/markdown-editor/dist/vera-markdown-editor-suggestions.min.js': 6, // 0 → 6 (2026-12-23): its state field, and the difference of two texts: a script's write or an answer, never a key
  'packages/components/markdown-editor/dist/vera-markdown-editor.min.js': 27, // 18 → 27 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per editor, its reset, and the functions of a page (format, insert, select, reveal), a call each; 22 → 18 (2026-12-23): a helper left, or got a second caller; 20 → 22 (2026-12-23): the same two
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-element.min.js': 11, // 9 → 11 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per editor, its reset, and a page's format
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-live.min.js': 21, // 18 → 21 (2026-12-27), read in the bundle, not raced: a parsed page's body, a paste's names taken off, and the forms that are held, each once a load or a paste, none at a letter; 17 → 18 (2026-12-24): what a spec keeps, asked once for each node and mark of the schema; 14 → 17 (2026-12-23): what a load reads (the page's pieces, its schema, an untrusted text around it) and what a paste drops; none runs at a letter
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-list-view.min.js': 4,
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-outline.min.js': 3, // 0 → 3 (2026-12-23): the list, drawn when a heading changed
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-shortcuts.min.js': 0,
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-typing.min.js': 0,
  'packages/components/rich-text-editor/dist/vera-rich-text-editor.min.js': 11, // 9 → 11 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per editor, its reset, and a page's format
  'packages/components/menubar/dist/vera-menubar-element.min.js': 4, // 2 → 4 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per bar, and what a menu's open does
  'packages/components/menubar/dist/vera-menubar.min.js': 4, // 2 → 4 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per bar, and what a menu's open does
  'packages/components/nav/dist/vera-nav.min.js': 2, // 0 → 2 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads
  'packages/components/popover/dist/vera-popover.min.js': 5, // 4 → 5 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads; 3 → 4 (2026-12-24): unmarkPlaced, once at the end of a closing; read by source line, not raced; 2 → 3 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/repeater/dist/vera-repeater-element.min.js': 9,
  'packages/components/repeater/dist/vera-repeater.min.js': 9,
  'packages/components/select/dist/vera-select-fonts.min.js': 1,
  'packages/components/select/dist/vera-select-window.min.js': 3,
  'packages/components/signature-pad/dist/vera-signature-pad-element.min.js': 6,
  'packages/components/signature-pad/dist/vera-signature-pad.min.js': 6,
  'packages/components/signature-pad/dist/vera-signature-pad-export.min.js': 0,
  'packages/components/toc/dist/vera-toc-element.min.js': 4, // 3 → 4 (2026-12-25), read in the bundle, not raced: the observer of the page's headings, once per list
  'packages/components/toc/dist/vera-toc.min.js': 4, // 3 → 4 (2026-12-25), read in the bundle, not raced: the observer of the page's headings, once per list
  'packages/components/tour/dist/vera-tour-element.min.js': 8,
  'packages/components/tour/dist/vera-tour.min.js': 8,
  'packages/components/avatar/dist/vera-avatar-element.min.js': 7, // 6 → 7 (2026-12-25), read in the bundle, not raced: whose initials they are, once per avatar
  'packages/components/avatar/dist/vera-avatar.min.js': 7, // 6 → 7 (2026-12-25), read in the bundle, not raced: whose initials they are, once per avatar
  'packages/components/breadcrumb/dist/vera-breadcrumb.min.js': 0,
  'packages/components/calendar/dist/vera-calendar-element.min.js': 6, // 5 → 6 (2026-12-25), read in the bundle, not raced: whether a day is taken, asked once a press; 1 → 5 (2026-12-23): a language's words (once each language), a PageUp step, the month and year menus and the list of months (once a draw, never once a day)
  'packages/components/calendar/dist/vera-calendar.min.js': 6, // 5 → 6 (2026-12-25), read in the bundle, not raced: whether a day is taken, asked once a press; 1 → 5 (2026-12-23): a language's words (once each language), a PageUp step, the month and year menus and the list of months (once a draw, never once a day)
  'packages/components/chip/dist/vera-chip.min.js': 0,
  'packages/components/color-swatch/dist/vera-color-swatch.min.js': 0,
  'packages/components/combobox/dist/vera-combobox-element.min.js': 12, // 11 → 12 (2026-12-25), read in the bundle, not raced: its serving, shared with the plain form, once per box; 14 → 11 (2026-12-23): a helper left, or got a second caller
  'packages/components/combobox/dist/vera-combobox.min.js': 12, // 11 → 12 (2026-12-25), read in the bundle, not raced: its serving, shared with the plain form, once per box; 14 → 11 (2026-12-23): a helper left, or got a second caller
  'packages/components/command-palette/dist/vera-command-palette-element.min.js': 14, // 15 → 14 (2026-12-06): the modifier words moved to components-utils' shortcutModifier, shared with kbd and menu
  'packages/components/command-palette/dist/vera-command-palette.min.js': 14, // 15 → 14 (2026-12-06): the modifier words moved to components-utils' shortcutModifier, shared with kbd and menu
  'packages/components/data-grid/dist/vera-data-grid-element.min.js': 13, // 14 → 13 (2026-12-23): a helper left, or got a second caller
  /** New (2026-12-23): the element's, and the filter's one-caller helpers, each run at a connect or once a typed letter. */
  'packages/components/data-grid/dist/vera-data-grid-filter.min.js': 13, // 12 → 13 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per filter, and the reset it follows; 20 → 12 (2026-12-23): a helper left, or got a second caller
  'packages/components/data-grid/dist/vera-data-grid.min.js': 13, // 14 → 13 (2026-12-23): a helper left, or got a second caller
  'packages/components/date-picker/dist/vera-date-picker-element.min.js': 14, // 10 → 14 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, its popover's place and placing, and what is to run while the element lives, kept on it, once per picker; 11 → 10 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 8 → 11 (2026-12-23): the fields' own popup, made once when it is first opened, and what an opening reads
  'packages/components/date-picker/dist/vera-date-picker.min.js': 14, // 10 → 14 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, its popover's place and placing, and what is to run while the element lives, kept on it, once per picker; 11 → 10 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 8 → 11 (2026-12-23): the fields' own popup, made once when it is first opened, and what an opening reads
  'packages/components/disclosure/dist/vera-disclosure.min.js': 0,
  'packages/components/error-summary/dist/vera-error-summary.min.js': 6,
  'packages/components/file-input/dist/vera-file-input-element.min.js': 8, // 7 → 8 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per input; 6 → 7 (2026-12-24): the sheet's lookedUnder, once at load
  'packages/components/file-input/dist/vera-file-input.min.js': 8, // 7 → 8 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per input; 6 → 7 (2026-12-24): the sheet's lookedUnder, once at load
  'packages/components/format-number/dist/vera-format-number-element.min.js': 12, // 10 → 12 (2026-12-25), read in the bundle, not raced: its writer, once per element
  'packages/components/format-number/dist/vera-format-number.min.js': 12, // 10 → 12 (2026-12-25), read in the bundle, not raced: its writer, once per element
  'packages/components/listbox/dist/vera-listbox-element.min.js': 9, // 8 → 9 (2026-12-26), read in the bundle, not raced: the drawn check, in the sheet, once as the module loads; 6 → 8 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per list
  'packages/components/listbox/dist/vera-listbox.min.js': 9, // 8 → 9 (2026-12-26), read in the bundle, not raced: the drawn check, in the sheet, once as the module loads; 6 → 8 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per list
  'packages/components/local-time/dist/vera-local-time-element.min.js': 11, // 10 → 11 (2026-12-25), read in the bundle, not raced: its writer, once per element
  'packages/components/local-time/dist/vera-local-time.min.js': 11, // 10 → 11 (2026-12-25), read in the bundle, not raced: its writer, once per element
  'packages/components/notification-center/dist/vera-notification-center-element.min.js': 10, // 12 → 10 (2026-12-24): markPlaced and the opened list's listener, each once an opening, are calls now; 11 → 12 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/notification-center/dist/vera-notification-center.min.js': 10, // 12 → 10 (2026-12-24): markPlaced and the opened list's listener, each once an opening, are calls now; 11 → 12 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/otp-input/dist/vera-otp-input-element.min.js': 9, // 6 → 9 (2026-12-25), read in the bundle, not raced: three of its serving's, once per field and per code typed; 7 → 6 (2026-12-23): a helper left, or got a second caller
  'packages/components/otp-input/dist/vera-otp-input.min.js': 9, // 6 → 9 (2026-12-25), read in the bundle, not raced: three of its serving's, once per field and per code typed; 7 → 6 (2026-12-23): a helper left, or got a second caller
  'packages/components/pagination/dist/vera-pagination.min.js': 0,
  'packages/components/progress/dist/vera-progress-element.min.js': 10,
  'packages/components/progress/dist/vera-progress.min.js': 10,
  'packages/components/radio-group/dist/vera-radio-group-element.min.js': 5, // 2 → 5 (2026-12-25), read in the bundle, not raced: the group's own state and what is to run while the element lives, kept on it, once per group
  'packages/components/radio-group/dist/vera-radio-group.min.js': 5, // 2 → 5 (2026-12-25), read in the bundle, not raced: the group's own state and what is to run while the element lives, kept on it, once per group
  'packages/components/range/dist/vera-range-element.min.js': 7, // 5 → 7 (2026-12-25), read in the bundle, not raced: the finder of what moved and its serving, once per range; 6 → 5 (2026-12-23): a helper left, or got a second caller
  'packages/components/range/dist/vera-range.min.js': 7, // 5 → 7 (2026-12-25), read in the bundle, not raced: the finder of what moved and its serving, once per range; 6 → 5 (2026-12-23): a helper left, or got a second caller
  'packages/components/rating/dist/vera-rating-element.min.js': 2,
  'packages/components/rating/dist/vera-rating.min.js': 2,
  'packages/components/relative-time/dist/vera-relative-time-element.min.js': 14, // 11 → 14 (2026-12-25), read in the bundle, not raced: what a write asks of the element (its clock, its title), once per write, a minute apart, and a page's update
  'packages/components/relative-time/dist/vera-relative-time.min.js': 14, // 11 → 14 (2026-12-25), read in the bundle, not raced: what a write asks of the element (its clock, its title), once per write, a minute apart, and a page's update
  'packages/components/sortable-list/dist/vera-sortable-list-element.min.js': 3, // 2 → 3 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, once per list
  'packages/components/sortable-list/dist/vera-sortable-list.min.js': 3, // 2 → 3 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, once per list
  'packages/components/steps/dist/vera-steps.min.js': 1, // 0 → 1 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads
  'packages/components/table/dist/vera-table.min.js': 6, // 5 → 6 (2026-12-23): focus of a scrolling table's name, once per table
  /** New (2026-12-23): one-caller helpers of a press, a key or a focus on a handle; none runs in a move of a drag. */
  'packages/components/table/dist/vera-table-resize.min.js': 8, // 6 → 8 (2026-12-26), read in the bundle, not raced: the words of a width by the two names of their option, once a step of a resize; the stacked option in the sheet, once as the module loads; 5 → 6 (2026-12-23): focus of a scrolling table's name, once per table
  /** New (2026-12-23): one-caller helpers of a press, a key, a drag's start or its end; the two a drag's move calls are kept calls by annotation. */
  /** New (2026-12-31), counted: what the component's own bundle has, and the tag's setup, once a tag. */
  'packages/components/button-group/dist/vera-button-group-behavior.min.js': 4,
  'packages/components/copy-button/dist/vera-copy-button-behavior.min.js': 7,
  'packages/components/error-summary/dist/vera-error-summary-behavior.min.js': 8,
  'packages/components/hover-card/dist/vera-hover-card-behavior.min.js': 7,
  'packages/components/image/dist/vera-image-behavior.min.js': 2,
  'packages/components/popover/dist/vera-popover-behavior.min.js': 5,
  'packages/components/resizer/dist/vera-resizer-behavior.min.js': 8,
  'packages/components/tooltip/dist/vera-tooltip-behavior.min.js': 7,
  'packages/components/table/dist/vera-table-behavior.min.js': 8, // new (2026-12-30), counted: vera-table's six and the tag's setup, once a tag
  'packages/components/table/dist/vera-table-move.min.js': 8, // 7 → 8 (2026-12-26), read in the bundle, not raced: the words of a moved column by the two names of their option, once a move; 8 → 7 (2026-12-23): a helper left, or got a second caller
  'packages/components/tag-input/dist/vera-tag-input-element.min.js': 6, // 4 → 6 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per field
  'packages/components/tag-input/dist/vera-tag-input.min.js': 6, // 4 → 6 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per field
  'packages/components/time-picker/dist/vera-time-picker-element.min.js': 14, // 11 → 14 (2026-12-25), read in the bundle, not raced: its popover's place and placing, and the observer of the page's own list, once per picker; 12 → 11 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 14 → 12 (2026-12-23): a helper left, or got a second caller
  'packages/components/time-picker/dist/vera-time-picker.min.js': 14, // 11 → 14 (2026-12-25), read in the bundle, not raced: its popover's place and placing, and the observer of the page's own list, once per picker; 12 → 11 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 14 → 12 (2026-12-23): a helper left, or got a second caller
  'packages/components/timeline/dist/vera-timeline.min.js': 1, // 0 → 1 (2026-12-26), read in the bundle, not raced: an option by its two names, in the sheet, once as the module loads
  'packages/components/transfer-list/dist/vera-transfer-list-element.min.js': 10,
  'packages/components/transfer-list/dist/vera-transfer-list.min.js': 10,
  'packages/components/file-browser/dist/vera-file-browser-element.min.js': 16,
  'packages/components/file-browser/dist/vera-file-browser.min.js': 16,
  'packages/components/scheduler/dist/vera-scheduler-days-of.min.js': 1,
  'packages/components/scheduler/dist/vera-scheduler-element.min.js': 22, // 23 → 22 (2026-12-25), the finder of the page's list has more than one caller, so it is a kept function; 20 → 21 (2026-12-24), read by source line, not raced: what a press on an event takes hold of, once a press; 21 → 20 (2026-12-24): what end edge a point is on is asked by the press after a drag too, its second caller; 21 → 23 (2026-12-24), read by source line, not raced: what hears a finger, once an element, and the scroll around the list, once a frame while a held finger is near its edge
  'packages/components/scheduler/dist/vera-scheduler-views.min.js': 3,
  'packages/components/scheduler/dist/vera-scheduler-week.min.js': 5,
  'packages/components/scheduler/dist/vera-scheduler.min.js': 22, // 23 → 22 (2026-12-25), the finder of the page's list has more than one caller, so it is a kept function; 20 → 21 (2026-12-24), read by source line, not raced: what a press on an event takes hold of, once a press; 21 → 20 (2026-12-24): what end edge a point is on is asked by the press after a drag too, its second caller; 21 → 23 (2026-12-24), read by source line, not raced: what hears a finger, once an element, and the scroll around the list, once a frame while a held finger is near its edge
  'packages/components/kanban/dist/vera-kanban-element.min.js': 3,
  'packages/components/kanban/dist/vera-kanban.min.js': 3,
  'packages/components/mention-input/dist/vera-mention-input-element.min.js': 18, // 17 → 18 (2026-12-24): the sheet's lookedUnder, once at load
  'packages/components/mention-input/dist/vera-mention-input.min.js': 18, // 17 → 18 (2026-12-24): the sheet's lookedUnder, once at load
  'packages/components/virtual-list/dist/vera-virtual-list-element.min.js': 8,
  'packages/components/virtual-list/dist/vera-virtual-list.min.js': 8,
  'packages/hooks/dist/vera-hooks-sortable.min.js': 7,
  'packages/hooks/dist/vera-hooks-virtual-range.min.js': 1,
  'packages/field-editor/dist/vera-field-editor-search.min.js': 1, // 0 → 1 (2026-12-23): openSearch's way to its editor, once a call
  'packages/field-editor/dist/vera-field-editor.min.js': 4, // 2 → 4 (2026-12-23): receive()'s steps, once per text from outside; private, inlined into the two editors and never shipped
  'packages/components/alert/dist/vera-alert-element.min.js': 7, // 6 → 7 (2026-12-25), read in the bundle, not raced: closeAlert, a press; 4 → 6 (2026-12-16): markEntering (the entering mark off two frames after it is written) adds both, counted on the raced bundles before and after it; raced headed on Chromium, Firefox and WebKit (alert mount, two-frame clock)
  'packages/components/alert/dist/vera-alert.min.js': 7, // 6 → 7 (2026-12-25), read in the bundle, not raced: closeAlert, a press
  /** New (2026-12-24): the ./structure of eight, each its whole element with the look's sheet left out, so its sites are that one's, read there. */
  'packages/components/button/dist/vera-button-structure.min.js': 3, // 4 → 3 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; 5 → 4 (2026-12-25), read in the bundle, not raced: a helper left, or got a second caller; 4 → 5 (2026-12-24), read by source line, not raced: the mark of a pending button, once a change of pending and never at mount
  'packages/components/carousel/dist/vera-carousel-structure.min.js': 8,
  'packages/components/combobox/dist/vera-combobox-structure.min.js': 11, // 10 → 11 (2026-12-25), read in the bundle, not raced: its serving, shared with the plain form, once per box; the whole combobox has one more
  'packages/components/dialog/dist/vera-dialog-structure.min.js': 12, // 4 → 12 (2026-12-25), read in the bundle, not raced: eight of what an open or a close does, shared with the plain form: its name, the press and the Escape beside it, the drag's start
  'packages/components/input/dist/vera-input-structure.min.js': 16, // 12 → 16 (2026-12-25), read in the bundle, not raced: six of its serving's, once per input, and of a shortcut's key
  'packages/components/lightbox/dist/vera-lightbox-structure.min.js': 8,
  'packages/components/switch/dist/vera-switch-structure.min.js': 3, // 6 → 3 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; the whole switch has one more: the selector builder of its look
  'packages/components/tabs/dist/vera-tabs-structure.min.js': 1, // 2 → 1 (2026-12-24): the scroll that brings the chosen tab whole into its list has a second caller, a press, so it is no longer pasted in; 1 → 2 (2026-12-24), read by source line, not raced: the slide of the line under the chosen tab, once a change of tab
  /** New (2026-12-24): the ./structure of 23 more, read the same way: each has its whole element's sites, or one fewer. */
  'packages/components/calendar/dist/vera-calendar-structure.min.js': 6, // 5 → 6 (2026-12-25), read in the bundle, not raced: whether a day is taken, asked once a press
  'packages/components/checkbox/dist/vera-checkbox-structure.min.js': 4, // 7 → 4 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; the whole checkbox has one more
  'packages/components/color-picker/dist/vera-color-picker-structure.min.js': 12, // 10 → 12 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per picker, and the reset it follows
  'packages/components/command-palette/dist/vera-command-palette-structure.min.js': 14,
  'packages/components/date-picker/dist/vera-date-picker-structure.min.js': 14, // 10 → 14 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, its popover's place and placing, and what is to run while the element lives, kept on it, once per picker; 11 → 10 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted
  'packages/components/field/dist/vera-field-structure.min.js': 12,
  'packages/components/gradient-editor/dist/vera-gradient-editor-structure.min.js': 21, // 19 → 21 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per editor, and the reset it follows
  'packages/components/kanban/dist/vera-kanban-structure.min.js': 3,
  'packages/components/listbox/dist/vera-listbox-structure.min.js': 8, // 6 → 8 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per list
  'packages/components/menu/dist/vera-menu-structure.min.js': 9, // 7 → 9 (2026-12-25), read in the bundle, not raced: its placing and what an open asks, once per open; 8 → 7 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 7 → 8 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/menubar/dist/vera-menubar-structure.min.js': 4, // 2 → 4 (2026-12-25), read in the bundle, not raced: its serving, taken apart for the plain form, once per bar, and what a menu's open does
  'packages/components/notification-center/dist/vera-notification-center-structure.min.js': 10, // 12 → 10 (2026-12-24): markPlaced and the opened list's listener, each once an opening, are calls now; 11 → 12 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/otp-input/dist/vera-otp-input-structure.min.js': 7, // 5 → 7 (2026-12-25), read in the bundle, not raced: three of its serving's, once per field and per code typed; the whole otp-input has one more
  'packages/components/radio-group/dist/vera-radio-group-structure.min.js': 5, // 2 → 5 (2026-12-25), read in the bundle, not raced: the group's own state and what is to run while the element lives, kept on it, once per group
  'packages/components/rating/dist/vera-rating-structure.min.js': 2,
  'packages/components/repeater/dist/vera-repeater-structure.min.js': 9,
  'packages/components/signature-pad/dist/vera-signature-pad-structure.min.js': 6,
  'packages/components/sortable-list/dist/vera-sortable-list-structure.min.js': 3, // 2 → 3 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, once per list
  'packages/components/split-view/dist/vera-split-view-structure.min.js': 14,
  'packages/components/tag-input/dist/vera-tag-input-structure.min.js': 6, // 4 → 6 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per field
  'packages/components/time-picker/dist/vera-time-picker-structure.min.js': 14, // 11 → 14 (2026-12-25), read in the bundle, not raced: its popover's place and placing, and the observer of the page's own list, once per picker; 12 → 11 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted
  'packages/components/toast/dist/vera-toast-structure.min.js': 7,
  'packages/components/transfer-list/dist/vera-transfer-list-structure.min.js': 10,
  /** New (2026-12-24): the ./structure of seven more, read the same way. */
  'packages/components/file-input/dist/vera-file-input-structure.min.js': 8, // 6 → 8 (2026-12-25), read in the bundle, not raced: what is to run while the element lives, kept on it, once per input; the whole file-input has one more
  'packages/components/image-cropper/dist/vera-image-cropper-structure.min.js': 11,
  'packages/components/inline-edit/dist/vera-inline-edit-structure.min.js': 7, // 8 → 7 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; 7 → 8 (2026-12-25), read in the bundle, not raced: the reset it follows, once per element
  'packages/components/progress/dist/vera-progress-structure.min.js': 10,
  'packages/components/toc/dist/vera-toc-structure.min.js': 4, // 3 → 4 (2026-12-25), read in the bundle, not raced: the observer of the page's headings, once per list
  'packages/components/toolbar/dist/vera-toolbar-structure.min.js': 4,
  'packages/components/tour/dist/vera-tour-structure.min.js': 8,
  'packages/components/button/dist/vera-button-element.min.js': 3, // 4 → 3 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; 5 → 4 (2026-12-25), read in the bundle, not raced: a helper left, or got a second caller; 4 → 5 (2026-12-24), read by source line, not raced: the mark of a pending button, once a change of pending and never at mount
  'packages/components/button/dist/vera-button.min.js': 3, // 4 → 3 (2027-01-01): its finder and its marks have a second caller, the server, so they are no longer pasted in; 5 → 4 (2026-12-25), read in the bundle, not raced: a helper left, or got a second caller; 4 → 5 (2026-12-24), read by source line, not raced: the mark of a pending button, once a change of pending and never at mount
  'packages/components/textarea/dist/vera-textarea.min.js': 0,
  'packages/components/toast/dist/vera-toast-element.min.js': 6, // 5 → 6 (2026-12-16): markEntering adds it, counted on the raced bundles before and after it; raced headed on Chromium, Firefox and WebKit (toast mount, two-frame clock)
  'packages/components/toast/dist/vera-toast.min.js': 7,
  'packages/components/toolbar/dist/vera-toolbar-element.min.js': 4, // 3 → 4 (2026-12-23): whether a key is composing, once a key in the bar
  'packages/components/toolbar/dist/vera-toolbar.min.js': 4, // 3 → 4 (2026-12-23): whether a key is composing, once a key in the bar
  'packages/components/tooltip/dist/vera-tooltip.min.js': 7, // 6 → 7 (2026-12-24): unmarkPlaced, once at the end of a closing; read by source line, not raced; 5 → 6 (2026-12-23): Escape asks whether the trigger is in an open dialog or popover, once such a key
  'packages/components/menu/dist/vera-menu-element.min.js': 10, // 9 → 10 (2026-12-26), read in the bundle, not raced: the drawn check, in the sheet, once as the module loads; 6 → 9 (2026-12-25), read in the bundle, not raced: its placing and what an open asks, once per open; 7 → 6 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 6 → 7 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/menu/dist/vera-menu.min.js': 10, // 9 → 10 (2026-12-26), read in the bundle, not raced: the drawn check, in the sheet, once as the module loads; 7 → 9 (2026-12-25), read in the bundle, not raced: its placing and what an open asks, once per open; 8 → 7 (2026-12-24): markPlaced, once an opening, is a call where markCrossed was pasted; 7 → 8 (2026-12-24): the focus kept for a popover in a shadow root, once at each opening and close
  'packages/components/tabs/dist/vera-tabs-element.min.js': 1, // 2 → 1 (2026-12-24): the scroll that brings the chosen tab whole into its list has a second caller, a press, so it is no longer pasted in; 1 → 2 (2026-12-24), read by source line, not raced: the slide of the line under the chosen tab, once a change of tab
  'packages/components/tabs/dist/vera-tabs.min.js': 1, // 2 → 1 (2026-12-24): the scroll that brings the chosen tab whole into its list has a second caller, a press, so it is no longer pasted in; 1 → 2 (2026-12-24), read by source line, not raced: the slide of the line under the chosen tab, once a change of tab
  'packages/components/select/dist/vera-select.min.js': 8, // 7 → 8 (2026-12-26), read in the bundle, not raced: the drawn check, in the sheet, once as the module loads; 6 → 7 (2026-12-24): the longest labels, in a render with sizing="options" alone
  'packages/components/badge/dist/vera-badge.min.js': 0,
  'packages/components/card/dist/vera-card.min.js': 0,
  'packages/components/chip-group/dist/vera-chip-group-element.min.js': 2, // 1 → 2 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, once per row of chips
  'packages/components/chip-group/dist/vera-chip-group.min.js': 2, // 1 → 2 (2026-12-25), read in the bundle, not raced: the serving, shared with the plain form, once per row of chips
  'packages/components/code/dist/vera-code.min.js': 0,
  'packages/components/empty-state/dist/vera-empty-state.min.js': 0,
  'packages/components/lightbox/dist/vera-lightbox-element.min.js': 8,
  'packages/components/lightbox/dist/vera-lightbox.min.js': 8,
  'packages/components/meter/dist/vera-meter.min.js': 0,
  'packages/components/separator/dist/vera-separator.min.js': 0,
  'packages/components/skeleton/dist/vera-skeleton.min.js': 0,
  'packages/components/stat/dist/vera-stat.min.js': 0,
  'packages/hooks/dist/vera-hooks-focus-handoff.min.js': 0,
  'packages/hooks/dist/vera-hooks-light-dismiss.min.js': 0,
  'packages/hooks/dist/vera-hooks-typeahead.min.js': 0,
  'packages/hooks/dist/vera-hooks-anchor.min.js': 3,
  'packages/hooks/dist/vera-hooks-announce.min.js': 3,
  'packages/hooks/dist/vera-hooks-labeled.min.js': 4,
  'packages/hooks/dist/vera-hooks-roving-focus.min.js': 2,
  'packages/hooks/dist/vera-hooks-selectable.min.js': 2, // 3 → 2 with 0.1.1's listbox changes: one fewer single-use function is pasted
  'packages/hmr/dist/vera-hmr-vite.min.js': 0,
  'packages/hmr/dist/vera-hmr.min.js': 2,
  'packages/inserts/dist/vera-inserts.min.js': 0,
  'packages/jsx/dist/vera-jsx-standalone.min.js': 6,
  'packages/jsx/dist/vera-jsx.min.js': 3,
  /** The motion base (the package root, 2026-12-21): the host's 8 and the scroll and pointer drivers' own 7, less the 3
   *  their bundles each inline and one bundle shares (the scroll range's parse and the host's number reads). */
  'packages/motion/dist/vera-motion.min.js': 11, // 12 → 11 (2026-12-23): num and unhovered are marked to stay calls
  'packages/motion/dist/vera-motion-host.min.js': 7, // 8 → 7 (2026-12-23): num is marked to stay a call: it runs for each stop of a list; 9 → 8 (2026-12-16): holdsStart reads `hold` through strictNumber, its second caller, so strictNumber is kept and no longer pasted into compile; the lean host, new: raced with its page (kernel, host, transition)
  'packages/motion/dist/vera-motion-host-ssr.min.js': 11, // 9 → 11 (2026-12-24), counted: the server sheet asks each text before it writes it: what it asks is made once a sheet, and `contained` is pasted into the one question that calls it, for a value that isn't plain; 7 → 9 (2026-12-21): the server fold, one call per page: the pass built by a factory per entry (`serveWith`) and the per-call sheet lookups that tell two server calls apart are pasted at their call sites; server code, run once per rendered page, never in a browser; 5 → 7 (2026-12-20): the scroll range's parse moved to its own file (scroll-range.ts, shared with the small scrub driver), so parseScrollRange is pasted into the scroll setting's one call and reversed into parseScrollRange: run once per scroll value read, never per frame; raced with the move; 6 → 5 (2026-12-16): strictNumber's second caller (holdsStart), as in the host; the lean host on a server, new: runs once per rendered page, never in a browser
  'packages/motion/dist/vera-motion-internal.min.js': 29, // 28 → 29 (2026-12-23): holdsSheet, once per tree of a page being served; 36 → 28 (2026-12-21): the entry carries only the names a tool or test reads, so the classic runtime's own surface left it; 34 → 36 (2026-12-20): the scroll range's parse moved to its own file (scroll-range.ts, shared with the small scrub driver), so parseScrollRange is pasted into the scroll setting's one call and reversed into parseScrollRange: run once per scroll value read, never per frame; raced with the move; 33 → 34 (2026-12-07): renderMotion's pack registrar pastes register.ts's accept, its one caller here, run once per render; 34 → 33 (2026-11-28): re-enabling activates each element through createRuntimeElement, its second caller, so it is no longer pasted into add() as a single-use IIFE
  'packages/motion/dist/vera-motion-presets.min.js': 0,
  'packages/motion/dist/vera-motion-springs.min.js': 0,
  'packages/motion/dist/vera-motion-starter.min.js': 13, // 14 → 13 (2026-12-23): num and unhovered are marked to stay calls; 10 → 14 (2026-12-21): the starter is the kernel and the root's whole bundle, so the kernel's 2 + the root's 12; before: the kernel's 2 + the host's 8 + transition's and presets' 0: one file pastes no new site (11 → 10, 2026-12-16: the host's strictNumber, as above)
  'packages/motion/dist/vera-motion-starter-lite.min.js': 9, // 10 → 9 (2026-12-23): num and unhovered are marked to stay calls; new (2026-12-21): the kernel's 2 + the host's 8
  'packages/motion/dist/vera-motion-ssr.min.js': 24, // 23 → 24 (2026-12-24), counted: what the server sheet asks, made once a sheet; 24 → 23 (2026-12-23): num is marked to stay a call; 19 → 24 (2026-12-21): the server fold, one call per page: the pass built by a factory per entry (`serveWith`) and the per-call sheet lookups that tell two server calls apart are pasted at their call sites; server code, run once per rendered page, never in a browser; 17 → 19 (2026-12-20): the scroll range's parse moved to its own file (scroll-range.ts, shared with the small scrub driver), so parseScrollRange is pasted into the scroll setting's one call and reversed into parseScrollRange: run once per scroll value read, never per frame; raced with the move; 16 → 17 (2026-12-16): the reduced rest's staticRest, generate's one call, run once per motion; 15 → 16 (2026-12-07): renderMotion's pack registrar pastes register.ts's accept, run once per render
  'packages/motion/dist/vera-motion-stagger.min.js': 1, // 0 → 1 (2026-12-23): regrouping, once as the module loads
  'packages/motion/dist/vera-motion-intersection.min.js': 0,
  'packages/motion/dist/vera-motion-pointer.min.js': 2, // 0 → 3 (2026-12-20) → 2 (2026-12-21, the tilt's availability moved to ./tilt): the pointer driver's one-caller helpers: a scope's opening (once per window or anchor) and the keyframes writer (once per distinct motion rule); neither runs per move
  'packages/motion/dist/vera-motion-tilt.min.js': 1, // 0 → 1 (2026-12-21): the tilt source's opening per window (its listeners and settle loop), once per window; the reading's call is marked to stay a call, so nothing is pasted per reading
  'packages/motion/dist/vera-motion-scroll.min.js': 4, // 0 → 4 (2026-12-20) → 5 (2026-12-21, the range's view() insets) → 4 (2026-12-24, the keyframes are written twice, so their writer has two calls): the native-only scrub driver's rule writers, each with one call: the reduced-motion block, the range's top-level comma split, one edge's alignment and the range's timeline and ends; each runs once per distinct motion rule, never per frame
  'packages/motion/dist/vera-motion-kinetics.min.js': 42, // 41 → 42 (2026-12-23): regrouping, which makes the stagger parents' watch, once as the module loads; 39 → 41 (2026-12-20): the scroll range's parse moved to its own file (scroll-range.ts, shared with the small scrub driver), so parseScrollRange is pasted into the scroll setting's one call and reversed into parseScrollRange: run once per scroll value read, never per frame; raced with the move; 37 → 39 (2026-12-16): the reduced rest's centeredRest (restElement's one call, per element at rest) and staticRest (generate's one call, once per motion), raced headed on three engines with the reduced rest; 38 → 37 (2026-12-13): activation in phases and the longhand split leave one fewer function the minifier pastes in place; 37 → 38 (2026-12-07): the driver's pack registrar pastes register.ts's accept, run once per pack; 2 → 36 → 37 (2026-12-07): the scrub driver IS the classic runtime now (internal's 33 + the retired pack's single-use glue, + taking the packs off the kernel); raced with the whole at the end
  /** New (2026-12-23), read by source line in the built bundles, not raced: each runs once per value compiled, per rule written, per loop watched or
   *  as a play leaves, never per frame. `finished`'s async body runs once per read of it, and tween's timing helper once per tween. */
  'packages/motion/dist/vera-motion-keyframes.min.js': 17, // 18 → 17 (2026-12-23): one question of the keyframes where there were two
  'packages/motion/dist/vera-motion-playback.min.js': 1,
  'packages/motion/dist/vera-motion-tween.min.js': 1,
  'packages/motion/dist/vera-motion-paint.min.js': 0, // a pack: rows handed to the scroll driver (2026-12-07)
  'packages/motion/dist/vera-motion-path.min.js': 1, // a pack: rows handed to the scroll driver (2026-12-07)
  'packages/motion/dist/vera-motion-sequence.min.js': 18, // 16 → 18 (2026-12-20): the scroll range's parse moved to its own file (scroll-range.ts, shared with the small scrub driver), so parseScrollRange is pasted into the scroll setting's one call and reversed into parseScrollRange: run once per scroll value read, never per frame; raced with the move; a pack: its rows and classic's frame drawer (frames.ts), handed to the scroll driver (2026-12-07)
  'packages/motion/dist/vera-motion-split.min.js': 15, // 13 → 15 (2026-12-20): the scroll range's parse moved to its own file (scroll-range.ts, shared with the small scrub driver), so parseScrollRange is pasted into the scroll setting's one call and reversed into parseScrollRange: run once per scroll value read, never per frame; raced with the move; the retired split as a kernel directive, carried as is: classic's parse + schema reporting it reads (2026-12-07)
  'packages/renderer/dist/vera-renderer-elements.min.js': 4,
  'packages/renderer/dist/vera-renderer-hydrate-slots.min.js': 0,
  'packages/renderer/dist/vera-renderer-hydration.min.js': 2,
  'packages/renderer/dist/vera-renderer-keyed.min.js': 0,
  'packages/renderer/dist/vera-renderer-multi-window.min.js': 1,
  'packages/renderer/dist/vera-renderer-namespaces.min.js': 0,
  'packages/renderer/dist/vera-renderer-native-elements.min.js': 1,
  'packages/renderer/dist/vera-renderer-portal.min.js': 0,
  'packages/renderer/dist/vera-renderer-slots.min.js': 11,
  'packages/renderer/dist/vera-renderer-spread.min.js': 1,
  'packages/renderer/dist/vera-renderer-tag.min.js': 1,
  'packages/renderer/dist/vera-renderer-until.min.js': 0,
  'packages/renderer/dist/vera-renderer-allow-refresh.min.js': 1, // new 2026-12-23: the same as directives'
  'packages/renderer/dist/vera-renderer.min.js': 5, // 4 → 5 (2026-12-23): isRefreshGate, on the option handed to renderer({ … }): once per app, as it is wired
  'packages/router/dist/vera-router.min.js': 12,
  /** 3 → 4 (D29, 2026-11-12): warnOnce/errorOnce are built by one factory, inlined here. A private bundle (inlined into
   *  every package, never shipped), and in every shipped bundle the factory reaches development code only. */
  'packages/shared-utils/dist/vera-shared-utils.min.js': 14, // 9 → 14 (2026-12-17): the scoped-CSS pipeline's single-caller steps (scopeCss), in this private bundle and in vera-styles-css only, once per distinct sheet text; every other shipped bundle is byte-identical; 4 → 8 (2026-11-17): define's four development checks moved here from core (checkDefine, checkMethods, checkProps, checkAttributes, one caller each, inlined in this private bundle only; core and lite drop them in production); 8 → 9 (2026-11-18): the wrong-namespace check moved here from the renderer (foreignHost, one caller, checkForeign; development-only in every consumer, so no shipped production bundle carries it)
  'packages/store/dist/vera-store-collections.min.js': 1,
  'packages/store/dist/vera-store-resource.min.js': 0,
  'packages/store/dist/vera-store.min.js': 1,
  'packages/styles/dist/vera-styles.min.js': 1,
  /**
   * The scoping pipeline's single-caller steps, run once per distinct sheet text (never per render or per element): the
   * @media/@container step, the fixpoint strip, the hash, the @property step, the @keyframes step, the :wrapper lift,
   * the @property hoist, plus the directive's use, held (in use's hash branch), the @scope check and serve. 12 → 11
   * (2026-12-17): when a styled element moved into another tree became restylable there, held gained a call to deliver
   * on its carried branch, so deliver has two callers (use and held) and stays a call, once per distinct hash per tree.
   */
  'packages/styles/dist/vera-styles-css.min.js': 10, // 11 → 10 (2026-12-26): what puts a page's css on has a second caller, the smaller directive engine's
  /**
   * treeOf, held and count (use's one call each), and since moved elements are restyled in their new tree, deliver
   * (held's carried branch) and styleFor (deliver's fallback without adopted sheets): 3 → 5 (2026-12-17). Those two run
   * only when an element carrying its rules arrives in a tree that lacks them, once per hash per tree; a page whose
   * server wrote the rules takes held's other branch and never builds them.
   */
  'packages/styles/dist/vera-styles-css-served.min.js': 5,
  'packages/components/code-editor/dist/vera-code-editor-place.min.js': 1, // new (2026-12-23): the reading of a kept undo, once per editor
  'packages/components/markdown-editor/dist/vera-markdown-editor-cells.min.js': 1, // new (2026-12-26): one Up or Down in a cell
  'packages/components/markdown-editor/dist/vera-markdown-editor-link-card.min.js': 12, // 11 → 12 (2026-12-25), read in the bundle, not raced: one card, image or table command; new (2026-12-23): once a card shown, or at the editor's start
  'packages/components/markdown-editor/dist/vera-markdown-editor-outline.min.js': 4, // new (2026-12-23): the list, drawn when a heading changed
  'packages/components/markdown-editor/dist/vera-markdown-editor-paste.min.js': 10, // 8 → 10 (2026-12-27), read in the bundle, not raced: a pasted page's body, and its names taken off, once a paste; 4 → 8 (2026-12-26), read in the bundle, not raced: the parts of one paste; new (2026-12-23): once a paste
  'packages/components/markdown-editor/dist/vera-markdown-editor-images.min.js': 3, // 2 → 3 (2026-12-25), read in the bundle, not raced: one card, image or table command; new (2026-12-23): once a view update
  'packages/components/markdown-editor/dist/vera-markdown-editor-place.min.js': 1, // new (2026-12-23): the reading of a kept undo, once per editor
  'packages/components/markdown-editor/dist/vera-markdown-editor-raw.min.js': 1, // new (2026-12-26), read in the bundle, not raced: the page's reader asked where one opening's stretch ends
  'packages/components/markdown-editor/dist/vera-markdown-editor-suggest.min.js': 14, // new (2026-12-23): an open list's draw; a typed letter runs the two that say where it is
  'packages/components/markdown-editor/dist/vera-markdown-editor-tables.min.js': 8, // 7 → 8 (2026-12-25), read in the bundle, not raced: one card, image or table command; new (2026-12-23): one press of a table tool; the width of a cell once a cell in it
  'packages/components/markdown-editor/dist/vera-markdown-editor-typography.min.js': 4, // new (2026-12-23): a typed letter, in the entry a page asks for
  'packages/components/markdown-editor/dist/vera-markdown-editor-unseen.min.js': 22, // 21 → 22 (2026-12-31), read in the bundle, not raced: a composed word moved under the end of a code block, once such a word; 20 → 21 (2026-12-31), read in the bundle, not raced: whether the caret's line is an end of code typed over the one that is there, once for each typed letter: one match on its line, no loop over the text; 16 → 20 (2026-12-30), read in the bundle, not raced: a row of a table, at a typed bar; the paragraph and the code block, at Enter; and the run of backticks, once for each place tried, for a letter that needs a `\\` alone, beside a parse; 5 → 16 (2026-12-26), read in the bundle, not raced: whether the text has a table, once as the editor loads, and the parts of one edit, one letter typed after a look was asked for, and one copy, none of them in a loop over the text; new (2026-12-23): one deletion or one typed letter with symbols="never"
  'packages/components/markdown-editor/dist/vera-markdown-editor-uploads.min.js': 6, // new (2026-12-23): one file, or a press on its button
  'packages/field-editor/dist/vera-field-editor-marks.min.js': 5, // new (2026-12-23): its state field, and the difference of two texts and a place's bounds: a script's write of marks, never a key
  'packages/field-editor/dist/vera-field-editor-place.min.js': 1, // new (2026-12-23): the reading of a kept undo, once per editor
  'packages/field-editor/dist/vera-field-editor-suggestions.min.js': 6, // new (2026-12-23): its state field, and the difference of two texts: a script's write or an answer, never a key
  /** New (2026-12-25): the plain forms. What is pasted in is their serving, once per element, and the reading of an element's own look. Read, not raced. */
  'packages/components/alert/dist/vera-alert-plain.min.js': 11,
  'packages/components/avatar/dist/vera-avatar-plain.min.js': 11,
  'packages/components/button/dist/vera-button-plain.min.js': 2,
  'packages/components/checkbox/dist/vera-checkbox-plain.min.js': 1,
  'packages/components/chip-group/dist/vera-chip-group-plain.min.js': 5,
  'packages/components/code-editor/dist/vera-code-editor-plain.min.js': 17,
  'packages/components/color-picker/dist/vera-color-picker-plain-oklch.min.js': 13,
  'packages/components/color-picker/dist/vera-color-picker-plain.min.js': 15,
  'packages/components/combobox/dist/vera-combobox-plain.min.js': 14,
  'packages/components/data-grid/dist/vera-data-grid-plain-filter.min.js': 17,
  'packages/components/data-grid/dist/vera-data-grid-plain.min.js': 17,
  'packages/components/date-picker/dist/vera-date-picker-plain.min.js': 16,
  'packages/components/dialog/dist/vera-dialog-plain-ask.min.js': 12,
  'packages/components/dialog/dist/vera-dialog-plain.min.js': 13,
  'packages/components/file-input/dist/vera-file-input-plain.min.js': 11,
  'packages/components/format-number/dist/vera-format-number-plain.min.js': 13,
  'packages/components/gradient-editor/dist/vera-gradient-editor-plain.min.js': 24,
  'packages/components/icon/dist/vera-icon-plain.min.js': 0,
  'packages/components/inline-edit/dist/vera-inline-edit-plain.min.js': 8,
  'packages/components/input/dist/vera-input-plain-stepper.min.js': 1,
  'packages/components/input/dist/vera-input-plain.min.js': 8,
  'packages/components/kbd/dist/vera-kbd-plain.min.js': 6,
  'packages/components/listbox/dist/vera-listbox-plain.min.js': 12,
  'packages/components/local-time/dist/vera-local-time-plain.min.js': 12,
  'packages/components/markdown-editor/dist/vera-markdown-editor-plain.min.js': 25,
  'packages/components/mention-input/dist/vera-mention-input-plain.min.js': 20,
  'packages/components/menu/dist/vera-menu-plain.min.js': 8,
  'packages/components/menubar/dist/vera-menubar-plain.min.js': 7,
  'packages/components/otp-input/dist/vera-otp-input-plain.min.js': 9,
  'packages/components/progress/dist/vera-progress-plain.min.js': 8,
  'packages/components/radio-group/dist/vera-radio-group-plain.min.js': 8,
  'packages/components/range/dist/vera-range-plain.min.js': 12,
  'packages/components/rating/dist/vera-rating-plain.min.js': 4,
  'packages/components/relative-time/dist/vera-relative-time-plain.min.js': 13,
  'packages/components/rich-text-editor/dist/vera-rich-text-editor-plain.min.js': 14,
  'packages/components/sortable-list/dist/vera-sortable-list-plain.min.js': 6,
  'packages/components/spinner/dist/vera-spinner-plain.min.js': 3,
  'packages/components/switch/dist/vera-switch-plain.min.js': 0,
  'packages/components/tag-input/dist/vera-tag-input-plain.min.js': 9,
  'packages/components/time-picker/dist/vera-time-picker-plain.min.js': 16,
  'packages/components/toc/dist/vera-toc-plain.min.js': 7,
  'packages/components/tree/dist/vera-tree-plain-form.min.js': 10,
  'packages/components/tree/dist/vera-tree-plain.min.js': 15,
  'packages/components/virtual-list/dist/vera-virtual-list-plain.min.js': 11,
};

/**
 * **`./behavior` is the element's own source with the call that adopts its sheet taken out**, so its count is its element's: that pin is both files'. Here are the
 * seven where the call's going takes a pasted function with it, or leaves another with one caller. Counted when the files were new, so none is a loss of theirs.
 * Alert's was a ninth, -1, until its entry took in `upgrading` (2026-12-31), read in the bundle, not raced: called once, as the module loads.
 * Input's was another, 1, until its entry gave `giveWaiting` a second caller (2026-12-31).
 */
const WITHOUT_SHEET = { checkbox: -1, combobox: -1, kbd: 1, listbox: -1, 'mention-input': -1, menu: -1, 'otp-input': -2 };
for (const dir of packageDirs()) {
  const name = dir.split('/').at(-1);
  const element = PINS[`${dir}/dist/vera-${name}-element.min.js`];
  if (element === undefined || JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8')).exports['./behavior'] === undefined) continue;
  PINS[`${dir}/dist/vera-${name}-behavior.min.js`] ??= element + (WITHOUT_SHEET[name] ?? 0);
}

const bundles = packageDirs().flatMap((pkg) => {
  const dir = `${pkg}/dist`;
  return existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter((f) => f.endsWith('.min.js')).map((f) => `${dir}/${f}`) : [];
});

test('every production bundle is pinned, and every pin names a bundle that exists', () => {
  assert.ok(bundles.length > 20, `CONTROL: found only ${bundles.length} production bundles — is the tree built?`);
  assert.deepEqual(bundles.filter((b) => !(b in PINS)), [], 'a new bundle needs its pin');
  assert.deepEqual(Object.keys(PINS).filter((b) => !bundles.includes(b)), [], 'a pin names a bundle that no longer exists');
});

test('CONTROL: the counter sees exactly the invoked shapes — a wrapped call argument is 0, both IIFE forms are 1, a brace in a template literal confuses nothing', () => {
  assert.equal(iifes('n((o=>{x()}),{p:50})'), 0, 'a call argument terser wrapped in parentheses');
  assert.equal(iifes('a=((t,e)=>{x()})(1,2)'), 1, 'the two-parenthesis form');
  assert.equal(iifes('a=(t=>{x()})(1)'), 1, 'the one-parenthesis form');
  assert.equal(iifes('a=(t=>{const s=`}${"}"}`;return s})(1)'), 1, 'a } inside a template literal and a string');
  assert.equal(iifes('a=(t=>{if(t){}})(1),b=(()=>{})'), 1, 'nested braces; an arrow not invoked');
});

test('no production bundle grew an inlined single-use function (each count exactly as pinned)', () => {
  const counts = Object.fromEntries(bundles.map((b) => [b, iifes(readFileSync(join(root, b), 'utf8'))]));
  assert.ok(Object.values(counts).some((n) => n > 0), 'CONTROL: the pattern matched nothing anywhere — it cannot see the shape');
  const changed = bundles.filter((b) => counts[b] !== PINS[b]).map((b) => `${b}: ${PINS[b]} pinned, ${counts[b]} now`);
  assert.deepEqual(changed, [], 'a higher count is a new inlined single-use function — race it headed on three engines first (a lower one: lower the pin)');
});

/**
 * **No comment ships in a production bundle.** Two ways one gets there: terser keeps any comment that carries an annotation, so a why-comment that
 * SPELLED the no-inline mark beside the call it explains shipped whole (three lines of prose, 240 B gzip, in `vera-renderer.min.js`); and a note in a
 * style string is the string's, which terser cannot strip (ten of them, 1.1 KB gzip, in select's sheet). `image/*` is no comment: what follows the
 * star tells. The mark itself stays, for a bundler that minifies ours again.
 */
const COMMENT = /\/\*(?=[\s*\w@!#])(?!\s*[@#]__\w+__\s*\*\/)/g;
const commentsIn = (text) => text.match(COMMENT) ?? [];
test('no comment survives into a production bundle, in its code or in a style string (CONTROL: each kind is seen, a media type is not)', () => {
  for (const [text, count] of [['x /** y */ z', 1], ['a=`b{color:red}/* why */c{}`', 1], ['a=`/*why*/b{}`', 1], ["accept='image/*,video/*'", 0], ['"image/*"', 0], ['/*@__NOINLINE__*/f(1)', 0]]) assert.equal(commentsIn(text).length, count, `CONTROL: ${text}`);
  const off = bundles.flatMap((b) => {
    const text = readFileSync(join(root, b), 'utf8');
    return [...text.matchAll(COMMENT)].map(({ index }) => `${b}: ${text.slice(index, index + 70)}`);
  });
  assert.deepEqual(off, [], 'a comment shipped: write a note on a sheet above its string');
});

/**
 * **What every rule of a served sheet holds is made outside the page's scope, in the minified file too.** The sheet's maker has one caller;
 * pasted into it, its functions keep that scope, so each page's document outlived the young collections: +19% of a page of 8 motions (2026-12-24).
 */
test("the server sheet's questions stand in no function that makes the page's style element", () => {
  const isFunction = (node) => ts.isFunctionLike(node) && !ts.isMethodDeclaration(node);
  for (const file of ['host-ssr', 'ssr']) {
    const source = ts.createSourceFile(file, readFileSync(join(root, `packages/motion/dist/vera-motion-${file}.min.js`), 'utf8'), ts.ScriptTarget.Latest, true);
    const questions = [];
    const makers = [];
    const walk = (node) => {
      if ((ts.isMethodDeclaration(node) || ts.isPropertyAssignment(node)) && node.name.getText() === 'stays') questions.push(node);
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'createElement') makers.push(node);
      ts.forEachChild(node, walk);
    };
    walk(source);
    assert.ok(questions.length === 1 && makers.length > 0, `CONTROL: ${file} has the questions once (${questions.length}) and makes an element (${makers.length})`);
    const around = [];
    for (let node = questions[0].parent; node; node = node.parent) if (isFunction(node)) around.push(node);
    assert.ok(around.length > 0, `CONTROL: ${file}'s are made in a function`);
    assert.deepEqual(around.filter((fn) => makers.some((call) => call.pos >= fn.pos && call.end <= fn.end)).length, 0, `${file}: the sheet's maker was pasted into the page's pass`);
  }
});
