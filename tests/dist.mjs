/**
 * Resolves a built artifact for the condition under test.
 *
 * The suites run twice — once against `dist/development/*.js`, once against `dist/*.min.js` —
 * because those are different programs. Four transformations happen only in the production build:
 *
 *   1. **Property mangling.** `@verajs/renderer` renames every `/^_[a-z]/` property.
 *   2. **Dead-code elimination.** `__DEV__` folds to `false` and its branches are deleted.
 *   3. **`drop_console: ['log']`.** `console.log` calls are removed (`error`/`warn` survive).
 *   4. **Workspace inlining.** Development keeps `@verajs/inserts` as a real import; production
 *      copies it into each bundle — which is why two standalone bundles hold two registries and
 *      `connectInserts` exists at all.
 *
 * **A development bundle can still reach production code.** `dist/development/*.js` keeps workspace
 * deps external, so loading core's development bundle resolves `@verajs/inserts` through its
 * `exports` map — and with no `development` condition set, that lands on `dist/*.min.js`, where the
 * `__DEV__` guards are gone. A suite checking a development-only warning must therefore `load` the
 * package that *owns* the guard rather than reach it through a re-export, or it silently asserts
 * against the production build. A real app is unaffected: a bundler sets the condition.
 *
 * A suite that only ever loaded `dist/development` proved the logic and nothing about the artifact
 * that ships. Notably, `_p` in `@verajs/inserts` is a cross-bundle contract that a mangling regex
 * would silently rename; the development build cannot show that.
 *
 *   npm test                       # development
 *   VERA_DIST=production npm test  # production
 *   npm run test:all               # both
 *   npm run test:node-builds       # the node build: jsx's compiler (VERA_DIST=node)
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const isProduction = process.env.VERA_DIST === 'production';
/**
 * **`VERA_DIST=node`: each entry's NODE build where it has one (jsx's compiler), everything else development** — the pairing a Vite or Node user
 * runs (`@verajs/jsx`'s `node` export condition maps `dist/node/vera-jsx.js`: production's pipeline, minified, with
 * `__DEV__` true). A third program, so the jsx suites run against it too (`npm run test:node-builds`, in the gate).
 */
export const isNodeBuild = process.env.VERA_DIST === 'node';
/** The entries with a `node` export condition — each a MODE=node build the suites also run (`npm run test:node-builds`). */
const NODE_BUILDS = new Set(['jsx']);

/** Bundle name -> the `filename` its package.json declares. */
export const ENTRY = {
  'vera-components/empty-state': ['components/empty-state', 'vera-empty-state'],
  'vera-components/stat': ['components/stat', 'vera-stat'],
  'vera-components/card': ['components/card', 'vera-card'],
  'vera-components/code': ['components/code', 'vera-code'],
  'vera-components/meter': ['components/meter', 'vera-meter'],
  'vera-components/skeleton': ['components/skeleton', 'vera-skeleton'],
  'vera-components/separator': ['components/separator', 'vera-separator'],
  'vera-components/badge': ['components/badge', 'vera-badge'],
  'vera-components/chip-group': ['components/chip-group', 'vera-chip-group'],
  'vera-components/chip-group/behavior': ['components/chip-group', 'vera-chip-group-behavior'],
  'vera-components/chip-group/element': ['components/chip-group', 'vera-chip-group-element'],
  'vera-components/lightbox': ['components/lightbox', 'vera-lightbox'],
  'vera-components/lightbox/behavior': ['components/lightbox', 'vera-lightbox-behavior'],
  'vera-components/lightbox/element': ['components/lightbox', 'vera-lightbox-element'],
  'vera-components/scheduler': ['components/scheduler', 'vera-scheduler'],
  'vera-components/scheduler/behavior': ['components/scheduler', 'vera-scheduler-behavior'],
  'vera-components/scheduler/element': ['components/scheduler', 'vera-scheduler-element'],
  'vera-components/scheduler/days-of': ['components/scheduler', 'vera-scheduler-days-of'],
  'vera-components/scheduler/views': ['components/scheduler', 'vera-scheduler-views'],
  'vera-components/scheduler/week': ['components/scheduler', 'vera-scheduler-week'],
  'vera-components/file-browser': ['components/file-browser', 'vera-file-browser'],
  'vera-components/file-browser/behavior': ['components/file-browser', 'vera-file-browser-behavior'],
  'vera-components/file-browser/element': ['components/file-browser', 'vera-file-browser-element'],
  'vera-components/split-view': ['components/split-view', 'vera-split-view'],
  'vera-components/split-view/behavior': ['components/split-view', 'vera-split-view-behavior'],
  'vera-components/split-view/element': ['components/split-view', 'vera-split-view-element'],
  'vera-components/data-grid': ['components/data-grid', 'vera-data-grid'],
  'vera-components/data-grid/behavior': ['components/data-grid', 'vera-data-grid-behavior'],
  'vera-components/data-grid/element': ['components/data-grid', 'vera-data-grid-element'],
  'vera-components/data-grid/filter': ['components/data-grid', 'vera-data-grid-filter'],
  'vera-components/resizer': ['components/resizer', 'vera-resizer'],
  'vera-components/resizer/behavior': ['components/resizer', 'vera-resizer-behavior'],
  'vera-components/code-editor': ['components/code-editor', 'vera-code-editor'],
  'vera-components/code-editor/behavior': ['components/code-editor', 'vera-code-editor-behavior'],
  'vera-components/code-editor/element': ['components/code-editor', 'vera-code-editor-element'],
  'vera-components/code-editor/live': ['components/code-editor', 'vera-code-editor-live'],
  'vera-components/code-editor/marks': ['components/code-editor', 'vera-code-editor-marks'],
  'vera-components/code-editor/place': ['components/code-editor', 'vera-code-editor-place'],
  'vera-components/code-editor/search': ['components/code-editor', 'vera-code-editor-search'],
  'vera-components/code-editor/suggestions': ['components/code-editor', 'vera-code-editor-suggestions'],
  'vera-components/markdown-editor': ['components/markdown-editor', 'vera-markdown-editor'],
  'vera-components/markdown-editor/behavior': ['components/markdown-editor', 'vera-markdown-editor-behavior'],
  'vera-components/markdown-editor/element': ['components/markdown-editor', 'vera-markdown-editor-element'],
  'vera-components/markdown-editor/live': ['components/markdown-editor', 'vera-markdown-editor-live'],
  'vera-components/markdown-editor/marks': ['components/markdown-editor', 'vera-markdown-editor-marks'],
  'vera-components/markdown-editor/search': ['components/markdown-editor', 'vera-markdown-editor-search'],
  'vera-components/markdown-editor/link-card': ['components/markdown-editor', 'vera-markdown-editor-link-card'],
  'vera-components/markdown-editor/outline': ['components/markdown-editor', 'vera-markdown-editor-outline'],
  'vera-components/markdown-editor/paste': ['components/markdown-editor', 'vera-markdown-editor-paste'],
  'vera-components/markdown-editor/suggest': ['components/markdown-editor', 'vera-markdown-editor-suggest'],
  'vera-components/markdown-editor/images': ['components/markdown-editor', 'vera-markdown-editor-images'],
  'vera-components/markdown-editor/pictures': ['components/markdown-editor', 'vera-markdown-editor-pictures'],
  'vera-components/markdown-editor/uploads': ['components/markdown-editor', 'vera-markdown-editor-uploads'],
  'vera-components/markdown-editor/raw': ['components/markdown-editor', 'vera-markdown-editor-raw'],
  'vera-components/markdown-editor/typography': ['components/markdown-editor', 'vera-markdown-editor-typography'],
  'vera-components/markdown-editor/unseen': ['components/markdown-editor', 'vera-markdown-editor-unseen'],
  'vera-components/markdown-editor/cells': ['components/markdown-editor', 'vera-markdown-editor-cells'],
  'vera-components/markdown-editor/place': ['components/markdown-editor', 'vera-markdown-editor-place'],
  'vera-components/markdown-editor/suggestions': ['components/markdown-editor', 'vera-markdown-editor-suggestions'],
  'vera-components/markdown-editor/tables': ['components/markdown-editor', 'vera-markdown-editor-tables'],
  'vera-components/rich-text-editor': ['components/rich-text-editor', 'vera-rich-text-editor'],
  'vera-components/rich-text-editor/behavior': ['components/rich-text-editor', 'vera-rich-text-editor-behavior'],
  'vera-components/rich-text-editor/element': ['components/rich-text-editor', 'vera-rich-text-editor-element'],
  'vera-components/rich-text-editor/live': ['components/rich-text-editor', 'vera-rich-text-editor-live'],
  'vera-components/rich-text-editor/list-view': ['components/rich-text-editor', 'vera-rich-text-editor-list-view'],
  'vera-components/rich-text-editor/outline': ['components/rich-text-editor', 'vera-rich-text-editor-outline'],
  'vera-components/rich-text-editor/shortcuts': ['components/rich-text-editor', 'vera-rich-text-editor-shortcuts'],
  'vera-components/rich-text-editor/typing': ['components/rich-text-editor', 'vera-rich-text-editor-typing'],
  'vera-components/gradient-editor': ['components/gradient-editor', 'vera-gradient-editor'],
  'vera-components/gradient-editor/behavior': ['components/gradient-editor', 'vera-gradient-editor-behavior'],
  'vera-components/gradient-editor/element': ['components/gradient-editor', 'vera-gradient-editor-element'],
  'vera-components/color-picker': ['components/color-picker', 'vera-color-picker'],
  'vera-components/color-picker/behavior': ['components/color-picker', 'vera-color-picker-behavior'],
  'vera-components/color-picker/element': ['components/color-picker', 'vera-color-picker-element'],
  'vera-components/color-picker/oklch': ['components/color-picker', 'vera-color-picker-oklch'],
  'vera-components/image-cropper': ['components/image-cropper', 'vera-image-cropper'],
  'vera-components/image-cropper/behavior': ['components/image-cropper', 'vera-image-cropper-behavior'],
  'vera-components/image-cropper/element': ['components/image-cropper', 'vera-image-cropper-element'],
  'vera-components/image-cropper/export': ['components/image-cropper', 'vera-image-cropper-export'],
  'vera-components/tour': ['components/tour', 'vera-tour'],
  'vera-components/tour/behavior': ['components/tour', 'vera-tour-behavior'],
  'vera-components/tour/element': ['components/tour', 'vera-tour-element'],
  'vera-components/repeater': ['components/repeater', 'vera-repeater'],
  'vera-components/repeater/behavior': ['components/repeater', 'vera-repeater-behavior'],
  'vera-components/repeater/element': ['components/repeater', 'vera-repeater-element'],
  'vera-components/menubar': ['components/menubar', 'vera-menubar'],
  'vera-components/menubar/behavior': ['components/menubar', 'vera-menubar-behavior'],
  'vera-components/menubar/element': ['components/menubar', 'vera-menubar-element'],
  'vera-components/signature-pad': ['components/signature-pad', 'vera-signature-pad'],
  'vera-components/signature-pad/behavior': ['components/signature-pad', 'vera-signature-pad-behavior'],
  'vera-components/signature-pad/export': ['components/signature-pad', 'vera-signature-pad-export'],
  'vera-components/signature-pad/element': ['components/signature-pad', 'vera-signature-pad-element'],
  'vera-components/carousel': ['components/carousel', 'vera-carousel'],
  'vera-components/carousel/behavior': ['components/carousel', 'vera-carousel-behavior'],
  'vera-components/carousel/element': ['components/carousel', 'vera-carousel-element'],
  'vera-components/toc': ['components/toc', 'vera-toc'],
  'vera-components/toc/behavior': ['components/toc', 'vera-toc-behavior'],
  'vera-components/toc/element': ['components/toc', 'vera-toc-element'],
  'vera-components/image': ['components/image', 'vera-image'],
  'vera-components/image/behavior': ['components/image', 'vera-image-behavior'],
  'vera-components/inline-edit': ['components/inline-edit', 'vera-inline-edit'],
  'vera-components/inline-edit/behavior': ['components/inline-edit', 'vera-inline-edit-behavior'],
  'vera-components/inline-edit/element': ['components/inline-edit', 'vera-inline-edit-element'],
  'vera-components/nav': ['components/nav', 'vera-nav'],
  'vera-components/avatar-group': ['components/avatar-group', 'vera-avatar-group'],
  'vera-components/popover': ['components/popover', 'vera-popover'],
  'vera-components/popover/behavior': ['components/popover', 'vera-popover-behavior'],
  'vera-components/hover-card': ['components/hover-card', 'vera-hover-card'],
  'vera-components/hover-card/behavior': ['components/hover-card', 'vera-hover-card-behavior'],
  'vera-components/button-group': ['components/button-group', 'vera-button-group'],
  'vera-components/button-group/behavior': ['components/button-group', 'vera-button-group-behavior'],
  'vera-components/copy-button': ['components/copy-button', 'vera-copy-button'],
  'vera-components/copy-button/behavior': ['components/copy-button', 'vera-copy-button-behavior'],
  'vera-components/mention-input': ['components/mention-input', 'vera-mention-input'],
  'vera-components/mention-input/behavior': ['components/mention-input', 'vera-mention-input-behavior'],
  'vera-components/mention-input/element': ['components/mention-input', 'vera-mention-input-element'],
  'vera-components/virtual-list': ['components/virtual-list', 'vera-virtual-list'],
  'vera-components/virtual-list/behavior': ['components/virtual-list', 'vera-virtual-list-behavior'],
  'vera-components/virtual-list/element': ['components/virtual-list', 'vera-virtual-list-element'],
  'hooks/virtual-range': ['hooks', 'vera-hooks-virtual-range'],
  'vera-components/kanban': ['components/kanban', 'vera-kanban'],
  'vera-components/kanban/behavior': ['components/kanban', 'vera-kanban-behavior'],
  'vera-components/kanban/element': ['components/kanban', 'vera-kanban-element'],
  'hooks/sortable': ['hooks', 'vera-hooks-sortable'],
  'vera-components/transfer-list': ['components/transfer-list', 'vera-transfer-list'],
  'vera-components/transfer-list/behavior': ['components/transfer-list', 'vera-transfer-list-behavior'],
  'vera-components/transfer-list/element': ['components/transfer-list', 'vera-transfer-list-element'],
  'vera-components/alert': ['components/alert', 'vera-alert'],
  'vera-components/alert/behavior': ['components/alert', 'vera-alert-behavior'],
  'vera-components/alert/element': ['components/alert', 'vera-alert-element'],
  'vera-components/toast': ['components/toast', 'vera-toast'],
  'vera-components/toast/behavior': ['components/toast', 'vera-toast-behavior'],
  'vera-components/toast/element': ['components/toast', 'vera-toast-element'],
  'vera-components/rating': ['components/rating', 'vera-rating'],
  'vera-components/rating/behavior': ['components/rating', 'vera-rating-behavior'],
  'vera-components/rating/element': ['components/rating', 'vera-rating-element'],
  'vera-components/radio-group': ['components/radio-group', 'vera-radio-group'],
  'vera-components/radio-group/behavior': ['components/radio-group', 'vera-radio-group-behavior'],
  'vera-components/radio-group/element': ['components/radio-group', 'vera-radio-group-element'],
  'vera-components/steps': ['components/steps', 'vera-steps'],
  'vera-components/pagination': ['components/pagination', 'vera-pagination'],
  'vera-components/breadcrumb': ['components/breadcrumb', 'vera-breadcrumb'],
  'vera-components/disclosure': ['components/disclosure', 'vera-disclosure'],
  'vera-components/progress': ['components/progress', 'vera-progress'],
  'vera-components/progress/behavior': ['components/progress', 'vera-progress-behavior'],
  'vera-components/progress/element': ['components/progress', 'vera-progress-element'],
  'vera-components/avatar': ['components/avatar', 'vera-avatar'],
  'vera-components/avatar/behavior': ['components/avatar', 'vera-avatar-behavior'],
  'vera-components/avatar/element': ['components/avatar', 'vera-avatar-element'],
  'vera-components/range': ['components/range', 'vera-range'],
  'vera-components/range/behavior': ['components/range', 'vera-range-behavior'],
  'vera-components/range/element': ['components/range', 'vera-range-element'],
  'vera-components/format-number': ['components/format-number', 'vera-format-number'],
  'vera-components/format-number/behavior': ['components/format-number', 'vera-format-number-behavior'],
  'vera-components/format-number/element': ['components/format-number', 'vera-format-number-element'],
  'vera-components/local-time': ['components/local-time', 'vera-local-time'],
  'vera-components/local-time/behavior': ['components/local-time', 'vera-local-time-behavior'],
  'vera-components/local-time/element': ['components/local-time', 'vera-local-time-element'],
  'vera-components/relative-time': ['components/relative-time', 'vera-relative-time'],
  'vera-components/relative-time/behavior': ['components/relative-time', 'vera-relative-time-behavior'],
  'vera-components/relative-time/element': ['components/relative-time', 'vera-relative-time-element'],
  'vera-components/color-swatch': ['components/color-swatch', 'vera-color-swatch'],
  'vera-components/timeline': ['components/timeline', 'vera-timeline'],
  'vera-components/chip': ['components/chip', 'vera-chip'],
  'vera-components/error-summary': ['components/error-summary', 'vera-error-summary'],
  'vera-components/error-summary/behavior': ['components/error-summary', 'vera-error-summary-behavior'],
  'vera-components/table': ['components/table', 'vera-table'],
  'vera-components/table/resize': ['components/table', 'vera-table-resize'],
  'vera-components/table/move': ['components/table', 'vera-table-move'],
  'vera-components/table/behavior': ['components/table', 'vera-table-behavior'],
  'vera-components/sortable-list': ['components/sortable-list', 'vera-sortable-list'],
  'vera-components/sortable-list/behavior': ['components/sortable-list', 'vera-sortable-list-behavior'],
  'vera-components/sortable-list/element': ['components/sortable-list', 'vera-sortable-list-element'],
  'vera-components/otp-input': ['components/otp-input', 'vera-otp-input'],
  'vera-components/otp-input/behavior': ['components/otp-input', 'vera-otp-input-behavior'],
  'vera-components/otp-input/element': ['components/otp-input', 'vera-otp-input-element'],
  'vera-components/tag-input': ['components/tag-input', 'vera-tag-input'],
  'vera-components/tag-input/behavior': ['components/tag-input', 'vera-tag-input-behavior'],
  'vera-components/tag-input/element': ['components/tag-input', 'vera-tag-input-element'],
  'vera-components/file-input': ['components/file-input', 'vera-file-input'],
  'vera-components/file-input/behavior': ['components/file-input', 'vera-file-input-behavior'],
  'vera-components/file-input/element': ['components/file-input', 'vera-file-input-element'],
  'vera-components/listbox': ['components/listbox', 'vera-listbox'],
  'vera-components/listbox/behavior': ['components/listbox', 'vera-listbox-behavior'],
  'vera-components/listbox/element': ['components/listbox', 'vera-listbox-element'],
  'vera-components/command-palette': ['components/command-palette', 'vera-command-palette'],
  'vera-components/command-palette/behavior': ['components/command-palette', 'vera-command-palette-behavior'],
  'vera-components/command-palette/element': ['components/command-palette', 'vera-command-palette-element'],
  'vera-components/combobox': ['components/combobox', 'vera-combobox'],
  'vera-components/combobox/behavior': ['components/combobox', 'vera-combobox-behavior'],
  'vera-components/combobox/element': ['components/combobox', 'vera-combobox-element'],
  'vera-components/button/structure': ['components/button', 'vera-button-structure'],
  'vera-components/button/plain': ['components/button', 'vera-button-plain'],
  'vera-components/dialog/plain': ['components/dialog', 'vera-dialog-plain'],
  'vera-components/dialog/plain-ask': ['components/dialog', 'vera-dialog-plain-ask'],
  'vera-components/local-time/plain': ['components/local-time', 'vera-local-time-plain'],
  'vera-components/format-number/plain': ['components/format-number', 'vera-format-number-plain'],
  'vera-components/relative-time/plain': ['components/relative-time', 'vera-relative-time-plain'],
  'vera-components/kbd/plain': ['components/kbd', 'vera-kbd-plain'],
  'vera-components/rating/plain': ['components/rating', 'vera-rating-plain'],
  'vera-components/avatar/plain': ['components/avatar', 'vera-avatar-plain'],
  'vera-components/range/plain': ['components/range', 'vera-range-plain'],
  'vera-components/input/plain': ['components/input', 'vera-input-plain'],
  'vera-components/input/plain-stepper': ['components/input', 'vera-input-plain-stepper'],
  'vera-components/otp-input/plain': ['components/otp-input', 'vera-otp-input-plain'],
  'vera-components/inline-edit/plain': ['components/inline-edit', 'vera-inline-edit-plain'],
  'vera-components/menu/plain': ['components/menu', 'vera-menu-plain'],
  'vera-components/menubar/plain': ['components/menubar', 'vera-menubar-plain'],
  'vera-components/radio-group/plain': ['components/radio-group', 'vera-radio-group-plain'],
  'vera-components/chip-group/plain': ['components/chip-group', 'vera-chip-group-plain'],
  'vera-components/toc/plain': ['components/toc', 'vera-toc-plain'],
  'vera-components/sortable-list/plain': ['components/sortable-list', 'vera-sortable-list-plain'],
  'vera-components/tag-input/plain': ['components/tag-input', 'vera-tag-input-plain'],
  'vera-components/rich-text-editor/plain': ['components/rich-text-editor', 'vera-rich-text-editor-plain'],
  'vera-components/markdown-editor/plain': ['components/markdown-editor', 'vera-markdown-editor-plain'],
  'vera-components/code-editor/plain': ['components/code-editor', 'vera-code-editor-plain'],
  'vera-components/combobox/plain': ['components/combobox', 'vera-combobox-plain'],
  'vera-components/gradient-editor/plain': ['components/gradient-editor', 'vera-gradient-editor-plain'],
  'vera-components/color-picker/plain': ['components/color-picker', 'vera-color-picker-plain'],
  'vera-components/color-picker/plain-oklch': ['components/color-picker', 'vera-color-picker-plain-oklch'],
  'vera-components/mention-input/plain': ['components/mention-input', 'vera-mention-input-plain'],
  'vera-components/time-picker/plain': ['components/time-picker', 'vera-time-picker-plain'],
  'vera-components/date-picker/plain': ['components/date-picker', 'vera-date-picker-plain'],
  'vera-components/file-input/plain': ['components/file-input', 'vera-file-input-plain'],
  'vera-components/data-grid/plain': ['components/data-grid', 'vera-data-grid-plain'],
  'vera-components/virtual-list/plain': ['components/virtual-list', 'vera-virtual-list-plain'],
  'vera-components/listbox/plain': ['components/listbox', 'vera-listbox-plain'],
  'vera-components/tree/plain': ['components/tree', 'vera-tree-plain'],
  'vera-components/tree/plain-form': ['components/tree', 'vera-tree-plain-form'],
  'vera-components/data-grid/plain-filter': ['components/data-grid', 'vera-data-grid-plain-filter'],
  'vera-components/icon/plain': ['components/icon', 'vera-icon-plain'],
  'vera-components/alert/plain': ['components/alert', 'vera-alert-plain'],
  'vera-components/progress/plain': ['components/progress', 'vera-progress-plain'],
  'vera-components/spinner/plain': ['components/spinner', 'vera-spinner-plain'],
  'vera-components/switch/plain': ['components/switch', 'vera-switch-plain'],
  'vera-components/checkbox/plain': ['components/checkbox', 'vera-checkbox-plain'],
  'vera-components/input/structure': ['components/input', 'vera-input-structure'],
  'vera-components/switch/structure': ['components/switch', 'vera-switch-structure'],
  'vera-components/carousel/structure': ['components/carousel', 'vera-carousel-structure'],
  'vera-components/lightbox/structure': ['components/lightbox', 'vera-lightbox-structure'],
  'vera-components/combobox/structure': ['components/combobox', 'vera-combobox-structure'],
  'vera-components/time-picker': ['components/time-picker', 'vera-time-picker'],
  'vera-components/time-picker/behavior': ['components/time-picker', 'vera-time-picker-behavior'],
  'vera-components/time-picker/element': ['components/time-picker', 'vera-time-picker-element'],
  'vera-components/calendar': ['components/calendar', 'vera-calendar'],
  'vera-components/calendar/behavior': ['components/calendar', 'vera-calendar-behavior'],
  'vera-components/calendar/element': ['components/calendar', 'vera-calendar-element'],
  'vera-components/date-picker': ['components/date-picker', 'vera-date-picker'],
  'vera-components/date-picker/behavior': ['components/date-picker', 'vera-date-picker-behavior'],
  'vera-components/date-picker/element': ['components/date-picker', 'vera-date-picker-element'],
  'vera-components/notification-center': ['components/notification-center', 'vera-notification-center'],
  'vera-components/notification-center/behavior': ['components/notification-center', 'vera-notification-center-behavior'],
  'vera-components/notification-center/element': ['components/notification-center', 'vera-notification-center-element'],
  'vera-components/tooltip': ['components/tooltip', 'vera-tooltip'],
  'vera-components/tooltip/behavior': ['components/tooltip', 'vera-tooltip-behavior'],
  'vera-components/textarea': ['components/textarea', 'vera-textarea'],
  'vera-components/checkbox': ['components/checkbox', 'vera-checkbox'],
  'vera-components/checkbox/behavior': ['components/checkbox', 'vera-checkbox-behavior'],
  'vera-components/checkbox/element': ['components/checkbox', 'vera-checkbox-element'],
  'vera-components/checkbox/look': ['components/checkbox', 'vera-checkbox-look'],
  'vera-components/switch': ['components/switch', 'vera-switch'],
  'vera-components/switch/behavior': ['components/switch', 'vera-switch-behavior'],
  'vera-components/switch/element': ['components/switch', 'vera-switch-element'],
  'vera-components/switch/look': ['components/switch', 'vera-switch-look'],
  'vera-components/tree': ['components/tree', 'vera-tree'],
  'vera-components/tree/behavior': ['components/tree', 'vera-tree-behavior'],
  'vera-components/tree/element': ['components/tree', 'vera-tree-element'],
  'vera-components/tree/form': ['components/tree', 'vera-tree-form'],
  'vera-components/toolbar': ['components/toolbar', 'vera-toolbar'],
  'vera-components/toolbar/behavior': ['components/toolbar', 'vera-toolbar-behavior'],
  'vera-components/toolbar/element': ['components/toolbar', 'vera-toolbar-element'],
  'vera-components/dialog': ['components/dialog', 'vera-dialog'],
  'vera-components/dialog/behavior': ['components/dialog', 'vera-dialog-behavior'],
  'vera-components/dialog/element': ['components/dialog', 'vera-dialog-element'],
  'vera-components/dialog/structure': ['components/dialog', 'vera-dialog-structure'],
  'vera-components/dialog/ask': ['components/dialog', 'vera-dialog-ask'],
  'vera-components/dialog/confirm': ['components/dialog', 'vera-dialog-confirm'],
  'vera-components/menu': ['components/menu', 'vera-menu'],
  'vera-components/menu/behavior': ['components/menu', 'vera-menu-behavior'],
  'vera-components/menu/element': ['components/menu', 'vera-menu-element'],
  'hooks/typeahead': ['hooks', 'vera-hooks-typeahead'],
  'vera-components/tabs': ['components/tabs', 'vera-tabs'],
  'vera-components/tabs/behavior': ['components/tabs', 'vera-tabs-behavior'],
  'vera-components/tabs/element': ['components/tabs', 'vera-tabs-element'],
  'vera-components/menu/structure': ['components/menu', 'vera-menu-structure'],
  'vera-components/menubar/structure': ['components/menubar', 'vera-menubar-structure'],
  'vera-components/radio-group/structure': ['components/radio-group', 'vera-radio-group-structure'],
  'vera-components/checkbox/structure': ['components/checkbox', 'vera-checkbox-structure'],
  'vera-components/field/structure': ['components/field', 'vera-field-structure'],
  'vera-components/listbox/structure': ['components/listbox', 'vera-listbox-structure'],
  'vera-components/toast/structure': ['components/toast', 'vera-toast-structure'],
  'vera-components/calendar/structure': ['components/calendar', 'vera-calendar-structure'],
  'vera-components/date-picker/structure': ['components/date-picker', 'vera-date-picker-structure'],
  'vera-components/time-picker/structure': ['components/time-picker', 'vera-time-picker-structure'],
  'vera-components/otp-input/structure': ['components/otp-input', 'vera-otp-input-structure'],
  'vera-components/tag-input/structure': ['components/tag-input', 'vera-tag-input-structure'],
  'vera-components/rating/structure': ['components/rating', 'vera-rating-structure'],
  'vera-components/sortable-list/structure': ['components/sortable-list', 'vera-sortable-list-structure'],
  'vera-components/notification-center/structure': ['components/notification-center', 'vera-notification-center-structure'],
  'vera-components/signature-pad/structure': ['components/signature-pad', 'vera-signature-pad-structure'],
  'vera-components/kanban/structure': ['components/kanban', 'vera-kanban-structure'],
  'vera-components/color-picker/structure': ['components/color-picker', 'vera-color-picker-structure'],
  'vera-components/gradient-editor/structure': ['components/gradient-editor', 'vera-gradient-editor-structure'],
  'vera-components/transfer-list/structure': ['components/transfer-list', 'vera-transfer-list-structure'],
  'vera-components/repeater/structure': ['components/repeater', 'vera-repeater-structure'],
  'vera-components/split-view/structure': ['components/split-view', 'vera-split-view-structure'],
  'vera-components/command-palette/structure': ['components/command-palette', 'vera-command-palette-structure'],
  'vera-components/file-input/structure': ['components/file-input', 'vera-file-input-structure'],
  'vera-components/inline-edit/structure': ['components/inline-edit', 'vera-inline-edit-structure'],
  'vera-components/toc/structure': ['components/toc', 'vera-toc-structure'],
  'vera-components/progress/structure': ['components/progress', 'vera-progress-structure'],
  'vera-components/image-cropper/structure': ['components/image-cropper', 'vera-image-cropper-structure'],
  'vera-components/tour/structure': ['components/tour', 'vera-tour-structure'],
  'vera-components/toolbar/structure': ['components/toolbar', 'vera-toolbar-structure'],
  'vera-components/tabs/structure': ['components/tabs', 'vera-tabs-structure'],
  'vera-components/button': ['components/button', 'vera-button'],
  'vera-components/button/behavior': ['components/button', 'vera-button-behavior'],
  'vera-components/button/element': ['components/button', 'vera-button-element'],
  'vera-components/spinner': ['components/spinner', 'vera-spinner'],
  'vera-components/spinner/behavior': ['components/spinner', 'vera-spinner-behavior'],
  'vera-components/spinner/element': ['components/spinner', 'vera-spinner-element'],
  'vera-components/input': ['components/input', 'vera-input'],
  'vera-components/input/behavior': ['components/input', 'vera-input-behavior'],
  'vera-components/input/element': ['components/input', 'vera-input-element'],
  'vera-components/input/stepper': ['components/input', 'vera-input-stepper'],
  'vera-components/kbd': ['components/kbd', 'vera-kbd'],
  'vera-components/kbd/behavior': ['components/kbd', 'vera-kbd-behavior'],
  'vera-components/kbd/element': ['components/kbd', 'vera-kbd-element'],
  'vera-components/field': ['components/field', 'vera-field'],
  'vera-components/field/behavior': ['components/field', 'vera-field-behavior'],
  'vera-components/field/element': ['components/field', 'vera-field-element'],
  'hooks/labeled': ['hooks', 'vera-hooks-labeled'],
  'hooks/roving-focus': ['hooks', 'vera-hooks-roving-focus'],
  'hooks/announce': ['hooks', 'vera-hooks-announce'],
  'hooks/anchor': ['hooks', 'vera-hooks-anchor'],
  'vera-components/icon': ['components/icon', 'vera-icon'],
  'vera-components/icon/behavior': ['components/icon', 'vera-icon-behavior'],
  'vera-components/icon/element': ['components/icon', 'vera-icon-element'],
  'vera-components/select': ['components/select', 'vera-select'],
  'vera-components/select/behavior': ['components/select', 'vera-select-elements'],
  'vera-components/select/elements': ['components/select', 'vera-select-elements'],
  'vera-components/select/fonts': ['components/select', 'vera-select-fonts'],
  'vera-components/select/window': ['components/select', 'vera-select-window'],
  'hooks/selectable': ['hooks', 'vera-hooks-selectable'],
  'hooks/focus-handoff': ['hooks', 'vera-hooks-focus-handoff'],
  'hooks/light-dismiss': ['hooks', 'vera-hooks-light-dismiss'],
  core: ['core', 'vera'],
  lite: ['lite', 'vera-lite'],
  static: ['static', 'vera-static'],
  jsx: ['jsx', 'vera-jsx'],
  'jsx/standalone': ['jsx', 'vera-jsx-standalone'],
  renderer: ['renderer', 'vera-renderer'],
  'renderer/hydration': ['renderer', 'vera-renderer-hydration'],
  'renderer/hydrate-slots': ['renderer', 'vera-renderer-hydrate-slots'],
  'renderer/profiler': ['renderer', 'vera-renderer-profiler'],
  router: ['router', 'vera-router'],
  autoloader: ['autoloader', 'vera-autoloader'],
  inserts: ['inserts', 'vera-inserts'],
  'store/resource': ['store', 'vera-store-resource'],
  store: ['store', 'vera-store'],
  'renderer/keyed': ['renderer', 'vera-renderer-keyed'],
  'renderer/native-elements': ['renderer', 'vera-renderer-native-elements'],
  'renderer/multi-window': ['renderer', 'vera-renderer-multi-window'],
  'renderer/until': ['renderer', 'vera-renderer-until'],
  'renderer/allow-refresh': ['renderer', 'vera-renderer-allow-refresh'],
  'renderer/slots': ['renderer', 'vera-renderer-slots'],
  'renderer/namespaces': ['renderer', 'vera-renderer-namespaces'],
  'renderer/elements': ['renderer', 'vera-renderer-elements'],
  'renderer/portal': ['renderer', 'vera-renderer-portal'],
  'renderer/spread': ['renderer', 'vera-renderer-spread'],
  'renderer/tag': ['renderer', 'vera-renderer-tag'],
  styles: ['styles', 'vera-styles'],
  'styles/css': ['styles', 'vera-styles-css'],
  'styles/css-served': ['styles', 'vera-styles-css-served'],
  directives: ['directives', 'vera-directives'],
  'directives/reactivity': ['directives', 'vera-directives-reactivity'],
  'directives/standalone': ['directives', 'vera-directives-standalone'],
  /** The directive kernel alone: find, wire, watch, rebuild, tear down. */
  'directives/core': ['directives', 'vera-directives-core'],
  'directives/interactions': ['directives', 'vera-directives-interactions'],
  'directives/allow-refresh': ['directives', 'vera-directives-allow-refresh'],
  'directives/poll': ['directives', 'vera-directives-poll'],
  'motion/internal': ['motion', 'vera-motion-internal'],
  'motion/ssr': ['motion', 'vera-motion-ssr'],
  /** The package root: the motion base, no kernel. */
  motion: ['motion', 'vera-motion'],
  'motion/host': ['motion', 'vera-motion-host'],
  'motion/intersection': ['motion', 'vera-motion-intersection'],
  'motion/kinetics': ['motion', 'vera-motion-kinetics'],
  'motion/scroll': ['motion', 'vera-motion-scroll'],
  'motion/pointer': ['motion', 'vera-motion-pointer'],
  'motion/tilt': ['motion', 'vera-motion-tilt'],
  'motion/paint': ['motion', 'vera-motion-paint'],
  'motion/path': ['motion', 'vera-motion-path'],
  'motion/sequence': ['motion', 'vera-motion-sequence'],
  'motion/split': ['motion', 'vera-motion-split'],
  'motion/host-ssr': ['motion', 'vera-motion-host-ssr'],
  'motion/presets': ['motion', 'vera-motion-presets'],
  'motion/starter': ['motion', 'vera-motion-starter'],
  'motion/starter-lite': ['motion', 'vera-motion-starter-lite'],
  'motion/springs': ['motion', 'vera-motion-springs'],
  'motion/stagger': ['motion', 'vera-motion-stagger'],
  'motion/keyframes': ['motion', 'vera-motion-keyframes'],
  'motion/tween': ['motion', 'vera-motion-tween'],
  'motion/playback': ['motion', 'vera-motion-playback'],
  'directives/remote': ['directives', 'vera-directives-remote'],
  'directives/query': ['directives', 'vera-directives-query'],
  'directives/sensors': ['directives', 'vera-directives-sensors'],
  'directives/expressions': ['directives', 'vera-directives-expressions'],
  'directives/untrusted': ['directives', 'vera-directives-untrusted'],
  'directives/compile': ['directives', 'vera-directives-compile'],
  'directives/each': ['directives', 'vera-directives-each'],
  'store/collections': ['store', 'vera-store-collections'],
  hmr: ['hmr', 'vera-hmr'],
  /** The Vite adapter: Node-side tooling (the `node` export condition), built like every entry. */
  'hmr/vite': ['hmr', 'vera-hmr-vite'],
};

/**
 * `@verajs/renderer/profiler` is deliberately not built for production — its instrumentation is
 * behind `__DEV__`, so a production profiler would measure code the build removed.
 */
export const NO_PRODUCTION_BUILD = new Set(['renderer/profiler']);

/**
 * The packages that publish `src` directly and have no `dist` at all, mapped to their entry file.
 * `@verajs/ssr` is the ONE exemption (see `CLAUDE.md`, *Source of truth rules*); `@verajs/jsx`
 * left this table in the conventions pass — it builds like every other package now.
 */
const UNBUILT = {};

/**
 * This file's own URL, in the path's CANONICAL case on Windows. Node keys a module by its exact URL, and Windows paths
 * are case-insensitive: started from `c:\…` (VS Code, Git Bash), `import.meta.url` is `file:///c:/…` while a bundle's
 * bare `@verajs/core` resolves through `node_modules` to `file:///C:/…`, two cores (`tests/dist-drive-case.test.mjs`).
 * `realpathSync.native` answers the file system's own spelling. Elsewhere the URL is left exactly as it was.
 */
const HERE = process.platform === 'win32' ? pathToFileURL(realpathSync.native(fileURLToPath(import.meta.url))).href : import.meta.url;

/** Absolute URL of a built bundle. `query` forces a fresh module instance (`?copy=a`). */
export const distUrl = (name, query = '') => {
  if (UNBUILT[name] !== undefined) return new URL(`../packages/${UNBUILT[name]}${query}`, HERE).href;
  const entry = ENTRY[name];
  if (entry === undefined) throw new Error(`tests/dist.mjs: unknown bundle "${name}"`);
  const [pkg, file] = entry;
  const path = isProduction ? `${file}.min.js` : isNodeBuild && NODE_BUILDS.has(name) ? `node/${file}.js` : `development/${file}.js`;
  return new URL(`../packages/${pkg}/dist/${path}${query}`, HERE).href;
};

/**
 * **`VERA_TIER=lite` or `static`: the renderer suites run against a small tier's SHIPPED bundle** (Brian, 2026-11-19: lite
 * and static go through every applicable core/renderer suite before their first publish). `load('core')` and
 * `load('renderer')` answer a facade: the tier's `html`/`svg`/`mathml`/`define`(/`signal`), a no-op `wire`, and a
 * `renderInto` built on a real component of the tier — never a test-only build. EVERY other export of core or the
 * renderer throws when called (`core-only`), so a suite can never pass under a tier by quietly running core: a row that
 * needs one is red, and is skipped by name with its reason (`tests/tier-skips.mjs`, run by `scripts/tier-suites.mjs`).
 *
 * - lite: one connected host per container, rendering INTO it (`_$r$`, the root sigil a component renders into); a
 *   later call re-renders synchronously through `connectedCallback()` (set-up hosts skip setup and patch), so updates
 *   are lite's own patching, in place. Hosts live in a holder outside `<body>` — a lite render needs a connected host.
 * - static: renders once, synchronously, into a fresh component, and its nodes MOVE into the container (static never
 *   touches them again). A second call is a fresh render: static has no updates, so update rows are skipped.
 */
export const tier = process.env.VERA_TIER;
/**
 * Under a tier: whether `error` is the tier saying "not here" — a `core-only` call or one of the tier's coded refusals.
 * A script-style suite that renders case after case uses it to count such a case and go on, so one refusal never hides
 * the cases behind it; anything else it throws is a failure, as it is under core.
 */
export const tierRefused = (error) =>
  tier !== undefined && /core-only:|tier-hole-position|static-hole|unfinished-tag|tier-needs-core/.test(String(error?.message ?? ''));
if (tier !== undefined && tier !== 'lite' && tier !== 'static') throw new Error(`tests/dist.mjs: VERA_TIER=${tier} is not lite or static`);
const coreOnly = (where, key) => () => {
  throw new Error(`core-only: ${where}'s \`${key}\` is not in @verajs/${tier}`);
};
/** A module's facade: `own` answered as given, every other function export a `core-only` thrower, other values as they are. */
const facade = (mod, where, own) =>
  new Proxy(own, {
    get: (target, key) => (key in target ? target[key] : typeof mod[key] === 'function' ? coreOnly(where, String(key)) : mod[key]),
    has: (target, key) => key in target || key in mod,
  });
let tierModule;
let current;
/**
 * Everything is taken from the CONTAINER's window, never the globals (CLAUDE.md: use the element's window): a suite may
 * replace `globalThis.document` after loading (importing `@verajs/ssr` installs its server DOM), and its containers come
 * from its own jsdom. Per window: the host is defined once — `define` reads the global registry and `HTMLElement`, so
 * they point at that window while it runs — and the hosts sit in a holder outside `<body>` (a lite render needs a
 * connected host). Defined at the first render, not at load: a renderer suite may set no registry global at all.
 */
const perWindow = new WeakMap();
const hostFor = (view) => {
  let entry = perWindow.get(view);
  if (entry === undefined) {
    const saved = [globalThis.customElements, globalThis.HTMLElement];
    globalThis.customElements = view.customElements;
    globalThis.HTMLElement = view.HTMLElement;
    try {
      tierModule.define('vera-tier-host', () => () => current);
    } finally {
      [globalThis.customElements, globalThis.HTMLElement] = saved;
    }
    perWindow.set(view, (entry = { hosts: new WeakMap(), holder: undefined }));
  }
  return entry;
};
const tierRenderInto = (result, container) => {
  current = result;
  const doc = container.ownerDocument ?? container;
  const view = doc.defaultView;
  const entry = hostFor(view);
  if (tier === 'static') {
    const element = doc.createElement('vera-tier-host');
    element.connectedCallback();
    container.replaceChildren(...element.childNodes);
    return;
  }
  const host = entry.hosts.get(container);
  if (host !== undefined) return host.connectedCallback();
  const made = doc.createElement('vera-tier-host');
  made._$r$ = container;
  entry.hosts.set(container, made);
  if (entry.holder === undefined || !entry.holder.isConnected) doc.documentElement.append((entry.holder = doc.createElement('vera-tier-holder')));
  /**
   * The first render runs in the connect REACTION, which reports an exception to the window instead of throwing it;
   * core's `renderInto` throws. So the reported error is caught and rethrown — a refusal reaches the row as core's would.
   */
  let reported;
  /**
   * Through the window's `onerror` PROPERTY, never `addEventListener`: a suite counting listener traffic (listener-churn)
   * spies on `addEventListener` and would count the harness's own catcher as the tier's.
   */
  const previous = view.onerror;
  view.onerror = (message, source, line, column, error) => {
    reported ??= error ?? new Error(String(message));
    return true;
  };
  try {
    entry.holder.append(made);
  } finally {
    view.onerror = previous;
  }
  if (reported !== undefined) {
    entry.hosts.delete(container);
    made.remove();
    throw reported;
  }
};
const tierFacade = async (name, mod) => {
  tierModule ??= await import(distUrl(tier));
  const { html, svg, mathml, define, signal } = tierModule;
  if (name === 'core') return facade(mod, 'core', { html, svg, mathml, define, ...(signal ? { signal } : {}), wire: () => {} });
  /** `renderer` is a dual (`renderer({ foreignNodes })`): wiring it is a no-op, calling it is core's. */
  const renderer = Object.assign(coreOnly('renderer', 'renderer(options)'), { tier });
  return facade(mod, 'renderer', { renderer, renderInto: tierRenderInto });
};
/** Core's own modules: under a tier every function they export is core's, so each throws `core-only` when called. */
const CORE_ONLY = /^(?:renderer\/|store)/;

export const load = async (name, query = '') => {
  const mod = await import(distUrl(name, query));
  if (tier === undefined || query !== '') return mod;
  if (name === 'core' || name === 'renderer') return tierFacade(name, mod);
  /** `renderer/tag`'s `html`/`svg` are the ordinary tags (plus tag VALUES, core's): under a tier, the tier's own tags. */
  if (name === 'renderer/tag') {
    tierModule ??= await import(distUrl(tier));
    return facade(mod, name, { html: tierModule.html, svg: tierModule.svg });
  }
  return CORE_ONLY.test(name) ? facade(mod, name, {}) : mod;
};
