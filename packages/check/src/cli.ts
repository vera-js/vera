#!/usr/bin/env node
/** `vera-check [folder] [--json]`. */
import { readFileSync, statSync } from 'node:fs';
import { exitCodeOf, printed } from './report.js';
import { run } from './run.js';
import { sourceReader } from './source.js';

const USAGE = 'Usage: vera-check [folder] [--json]';
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
const given = process.argv.slice(2);
const folder = given.find((each) => !each.startsWith('-')) ?? '.';
const unknown = given.filter((each) => each !== folder && each !== '--json');

/** `exitCode` and not `exit()`, which can cut off what is still being written. 2 is "no answer", as in `exitCodeOf`. */
if (given.includes('--help')) console.log(USAGE);
else if (unknown.length > 0 || !statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
  console.error(`${unknown.length > 0 ? `${unknown.join(' ')} is not an option` : `${folder} is not a folder`}.\n${USAGE}`);
  process.exitCode = 2;
} else {
  /** What stops a run is no answer either: thrown, it would end the process with 1, which says an error was found. */
  try {
    const report = run(folder, version, await sourceReader());
    console.log(given.includes('--json') ? JSON.stringify(report, null, 2) : printed(report));
    process.exitCode = exitCodeOf(report);
  } catch (error) {
    console.error(`The check stopped: ${(error as Error).message}`);
    process.exitCode = 2;
  }
}
