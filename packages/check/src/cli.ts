#!/usr/bin/env node
/** `vera-check [folder] [--root <dir>] [--json]`. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { Known } from './known.js';
import { exitCodeOf, plain, printed } from './report.js';
import { run } from './run.js';
import { sourceReader } from './source.js';

const USAGE = `Usage: vera-check [folder] [--root <dir>] [--json]
  --root  the folder the site's / is, inside the one checked: --root public`;
const data = (file: string): unknown => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const isFolder = (path: string): boolean => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;

/** `exitCode` and not `exit()`, which can cut off what is still being written. What stops a run is no answer, 2: thrown, it would end with 1, an error found. */
try {
  const { values, positionals: [folder = '.', ...more] } = parseArgs({
    allowPositionals: true,
    options: { root: { type: 'string', default: '' }, json: { type: 'boolean', default: false }, help: { type: 'boolean', default: false } },
  });
  if (more.length > 0) throw new Error(`one folder at a time, and ${more.join(' ')} is a second`);
  for (const path of [folder, join(folder, values.root)]) if (!isFolder(path)) throw new Error(`${path} is not a folder`);
  if (values.help) console.log(USAGE);
  else {
    const { version } = data('package.json') as { version: string };
    const report = run(folder, { version, known: data('known.json') as Known, read: await sourceReader(), root: values.root });
    console.log(values.json ? JSON.stringify(report, null, 2) : printed(report));
    process.exitCode = exitCodeOf(report);
  }
} catch (error) {
  console.error(`${plain((error as Error).message)}.\n${USAGE}`);
  process.exitCode = 2;
}
