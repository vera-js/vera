/**
 * **Every package that prints diagnostics in the shared format** (`diagnostic`, shared-utils) besides directives, whose
 * file carries more than its codes. ONE list, read by `scripts/sync-diagnostics.mjs` (which publishes each table as
 * `packages/<name>/diagnostics.json`) and by `tests/diagnostics-tables.test.mjs` (which holds raised codes and entries
 * together) — so converting a package is one line here. A package joins only when its production bundle measured
 * smaller for converting (Brian, 2026-10-02).
 *
 * `tables` (2026-10-09): a package may keep several — one per bundle entry, so a development bundle carries only its
 * own prose — and they are MERGED into its one `diagnostics.json`. `shared-utils` holds the codes more than one package
 * prints (raised as `SHARED['code']`, never re-entered in a second table); its `sources` are its own files that print.
 * `checkedBy` names the test that holds a package's manifest when the generic call pattern cannot read its raises.
 */
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** `tagCalled` → `tag-called`: a shared table's export name IS its code (see shared-utils' diagnostics.ts). */
export const codeOf = (name) => name.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`);
/**
 * A table module → `{ code: prose }`. A package table exports one `PROSE` object (its bundle owns every entry); the
 * shared table exports one function per code, so a bundle keeps only those it raises — its map is derived here.
 */
export const proseOf = (module) =>
  module.PROSE ?? Object.fromEntries(Object.entries(module).filter(([, fn]) => typeof fn === 'function').map(([name, fn]) => [codeOf(name), fn]));

/**
 * **Every file a package prints from, derived** (2026-11-08): its `.ts` sources under `src/`, its table files and
 * declaration files excepted. A hand-kept list missed a file split out of another (a code raised from the new file went
 * unread, and the check failed for a correct tree); a file that raises nothing contributes nothing. A package read by its
 * own scanner (`checkedBy`) keeps an empty list.
 */
const SOURCES = Symbol('derived');
const tsUnder = (dir, base = dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsUnder(path, base);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts') ? [relative(base, path)] : [];
  });
const ROOT = fileURLToPath(new URL('../packages/', import.meta.url));
const LISTED = [
  { name: 'shared-utils', tables: ['src/diagnostics.ts'], sources: SOURCES },
  {
    name: 'renderer',
    tables: ['src/hydration-diagnostics.ts', 'src/renderer-diagnostics.ts', 'src/spread-diagnostics.ts', 'src/tag-diagnostics.ts', 'src/keyed-diagnostics.ts', 'src/elements-diagnostics.ts', 'src/slots-diagnostics.ts', 'src/hydrate-slots-diagnostics.ts', 'src/native-elements-diagnostics.ts', 'src/portal-diagnostics.ts', 'src/until-diagnostics.ts'],
    sources: SOURCES,
  },
  /** The hooks: one package, a table per hook that prints, merged into its one diagnostics.json. */
  { name: 'hooks', tables: ['src/anchor/diagnostics.ts', 'src/labeled/diagnostics.ts', 'src/roving-focus/diagnostics.ts'], sources: SOURCES },
  { name: 'components/field', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/icon', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/kbd', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/spinner', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/input', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/tabs', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/menu', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/tooltip', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/dialog', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/checkbox', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/switch', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/tree', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/button', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/toolbar', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/toast', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/alert', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/popover', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/hover-card', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/copy-button', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/inline-edit', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/toc', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/carousel', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/signature-pad', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/menubar', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/repeater', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/tour', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/image-cropper', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/color-picker', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/gradient-editor', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/markdown-editor', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/code-editor', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/rich-text-editor', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/radio-group', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/rating', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/progress', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/avatar', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/range', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/relative-time', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/local-time', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/format-number', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/error-summary', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/table', tables: ['src/diagnostics.ts', 'src/resize/diagnostics.ts', 'src/move/diagnostics.ts'], sources: SOURCES },
  { name: 'components/sortable-list', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/file-input', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/tag-input', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/calendar', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/listbox', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/date-picker', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/combobox', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/otp-input', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/time-picker', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/notification-center', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/command-palette', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/transfer-list', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/mention-input', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/virtual-list', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/kanban', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/data-grid', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/resizer', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/split-view', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/file-browser', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/scheduler', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/chip-group', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/lightbox', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'styles', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'autoloader', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'inserts', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'components/select', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'router', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'hmr', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'lite', tables: ['src/diagnostics.ts'], sources: SOURCES },
  { name: 'static', tables: ['src/diagnostics.ts'], sources: SOURCES },
  /**
   * Motion raises through routes of its own (`pageProblem`, refusal objects, a settings-type map), which the generic
   * call pattern cannot read — so its manifest is held by the motion-aware scanner in `checkedBy`, beside directives'
   * (one scan reads both packages; motion wires into the directives kernel, never the reverse). Listed here so its table is published and joins the one
   * namespace.
   */
  { name: 'motion', tables: ['src/diagnostics.ts'], sources: [], checkedBy: 'tests/diagnostics-table.test.mjs' },
  /**
   * ssr keeps its words in every build (Node, no `__DEV__`), raising `ssrMisuse('code', PROSE['code']…)` /
   * `ssrWarning(…, 'code', PROSE['code']…)` — its manifest is held by tests/ssr-coded-diagnostics. Its TWINS (shared
   * facts it restates) are not in PROSE, so they are never published as ssr's.
   */
  { name: 'ssr', tables: ['src/vera/diagnostics.ts'], sources: [], checkedBy: 'tests/ssr-coded-diagnostics.test.mjs' },
  /** A command: it prints its words in the one build it has, by code from a report, which no call pattern reads. */
  { name: 'check', tables: ['src/diagnostics.ts'], sources: [], checkedBy: 'tests/check-command.test.mjs' },
  /** The compiler's table keeps its words in every build; the standalone loader's is development-only. */
  { name: 'jsx', tables: ['src/compiler-diagnostics.ts', 'src/standalone-diagnostics.ts'], sources: SOURCES },
  { name: 'core', tables: ['src/diagnostics.ts'], sources: SOURCES },
];

export const TABLES = LISTED.map((entry) =>
  entry.sources === SOURCES
    ? { ...entry, sources: tsUnder(join(ROOT, entry.name, 'src')).map((file) => `src/${file}`).filter((file) => !entry.tables.includes(file)).sort() }
    : entry,
);

/**
 * **Directives' tables** — the engine's and each pack's own (one per pack entry, as the renderer's) — merged into one
 * `packages/directives/diagnostics.json`, which `scripts/sync-diagnostics.mjs` publishes WITH the payload vocabulary,
 * so directives is not in TABLES. Its manifest is `checkedBy` the scanner that also reads motion's
 * sources (directives carries no motion since 2026-12-05); through-tables reads its tables from here.
 */
export const DIRECTIVES = { name: 'directives', tables: ['src/diagnostics.ts', 'src/remote-diagnostics.ts'], checkedBy: 'tests/diagnostics-table.test.mjs' };
