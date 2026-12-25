/**
 * **Every module an app wires, bare and with its options where it takes them**, as the documentation writes it. These lines
 * never run; they fail at `tsc` time. `router({ animate: true })` was on npm with a type `wire` refuses: its one signature
 * returned `void | connector`, and the consumer file wired it bare only. `lists` was refused bare, and no file wired it.
 *
 * Checked twice: the root config reads each package's source, and `tests/consumer/tsconfig.json` the declarations it ships.
 */
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { allowRefresh } from '@verajs/renderer/allow-refresh';
import { elements } from '@verajs/renderer/elements';
import { hydrateSlots } from '@verajs/renderer/hydrate-slots';
import { hydration } from '@verajs/renderer/hydration';
import { lists } from '@verajs/renderer/keyed';
import { multiWindow } from '@verajs/renderer/multi-window';
import { namespaces } from '@verajs/renderer/namespaces';
import { nativeElements } from '@verajs/renderer/native-elements';
import { slots } from '@verajs/renderer/slots';
import { autoloader, directiveLoader } from '@verajs/autoloader';
import { hmr } from '@verajs/hmr';
import { router } from '@verajs/router';
import { namedReferences } from '@verajs/ssr/named-references';
import { collections } from '@verajs/store/collections';
import { styles } from '@verajs/styles';
import { scopedCss, scopedCssWith } from '@verajs/styles/css';
import { servedCss } from '@verajs/styles/css-served';
import { directives, expressions, interactions, query, remote, sensors, untrusted, wireDirectives } from '@verajs/directives';
import { allowRefresh as allowBoundRefresh } from '@verajs/directives/allow-refresh';
import { strict, wireDirectives as wireKernel } from '@verajs/directives/core';
import { directives as reactivity } from '@verajs/directives/reactivity';
import { directives as standalone } from '@verajs/directives/standalone';
import { intersection, motion, pointer, presets, scroll } from '@verajs/motion';
import { motionHost } from '@verajs/motion/host';
import { kinetics } from '@verajs/motion/kinetics';
import { paint } from '@verajs/motion/paint';
import { path } from '@verajs/motion/path';
import { sequence } from '@verajs/motion/sequence';
import { split } from '@verajs/motion/split';
import { springs } from '@verajs/motion/springs';
import { stagger } from '@verajs/motion/stagger';
import { motionLite } from '@verajs/motion/starter-lite';
import { tilt } from '@verajs/motion/tilt';

/** Core's registry, each module alone, so an error names one. */
wire([renderer]);
wire([renderer({ shadow: 'open' })]);
wire([renderer({ foreignNodes: 'preserve' })]);
wire([renderer({ allowRefresh: allowRefresh(true) })]);
wire([elements]);
wire([hydration]);
wire([hydrateSlots]);
wire([lists]);
wire([multiWindow]);
wire([namespaces]);
wire([nativeElements]);
wire([slots]);
wire([slots({ observeSlots: 'eager' })]);
wire([hmr]);
wire([router]);
wire([router({})]);
wire([router({ animate: true })]);
wire([router({ base: '/app' })]);
wire([autoloader(import.meta.url, 'components')]);
wire([autoloader(import.meta.url, 'components', { extension: '.js' })]);
wire([directiveLoader(import.meta.url, 'directives')]);
wire([namedReferences]);
wire([collections]);
wire([styles]);
wire([directives]);
wire([reactivity]);
wire([standalone]);
/** An app's list, a module of several in it, and one module with no list. */
wire([renderer, [router({ animate: true }), collections]]);
wire(router({ animate: true }));

/** The directives' own registry. */
wireDirectives([untrusted]);
wireDirectives([expressions]);
wireDirectives([interactions]);
wireDirectives([interactions({ allowUrls: true })]);
wireDirectives([interactions({ allowRefresh: allowBoundRefresh(true) })]);
wireDirectives([query]);
wireDirectives([remote]);
wireDirectives([remote({ allowedOrigins: ['https://api.example'] })]);
wireDirectives([sensors]);
wireDirectives([sensors({ pointer: 'p' })]);
wireDirectives([scopedCss]);
wireKernel([scopedCss]);
wireKernel([servedCss]);
wireDirectives([scopedCssWith({ tokens: { '--bp-wide': '80rem' } })]);
wireDirectives([servedCss]);

/** The kernel's, where motion is wired. */
wireKernel([strict]);
wireKernel([motion]);
wireKernel([motion({ play: 0.6 })]);
wireKernel([motionHost]);
wireKernel([motionHost({ play: 0.6 })]);
wireKernel([motionLite]);
wireKernel([motionLite({ play: 0.6 })]);
wireKernel([intersection]);
wireKernel([scroll]);
wireKernel([pointer]);
wireKernel([presets]);
wireKernel([kinetics]);
wireKernel([kinetics({})]);
wireKernel([paint]);
wireKernel([path]);
wireKernel([sequence]);
wireKernel([sequence({})]);
wireKernel([split]);
wireKernel([springs]);
wireKernel([stagger]);
wireKernel([tilt]);

/** **The controls**: what is no module, or no option, is refused. */
// @ts-expect-error a number is no module
wire([renderer, 1]);
// @ts-expect-error an option the router does not have
wire([router({ animated: true })]);
// @ts-expect-error a number is no directive
wireDirectives([interactions, 1]);
// @ts-expect-error nor in the kernel's registry
wireKernel([motionHost, 1]);
