/**
 * **Pictures of patterns, for a person to look at**: each version named, in the three engines, in light, in dark and at 320 px.
 * It needs a build. The pictures go to a folder of their own under the system's temporary one, whose name it prints.
 *
 *   node scripts/pattern-pictures.mjs features/1 [more versions]
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { heavyBatch } from './heavy-batch.mjs';

const ids = process.argv.slice(2);
if (ids.length === 0) throw new Error('name the versions to picture: node scripts/pattern-pictures.mjs features/1');
heavyBatch('pattern pictures', { pause: false });

const PORT = 5199;
const out = mkdtempSync(join(tmpdir(), 'vera-patterns-'));
const server = spawn(process.execPath, ['examples/components/serve.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
const LOOKS = { light: { width: 1100, height: 760 }, dark: { width: 1100, height: 760 }, narrow: { width: 320, height: 900 } };

try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('exit', (code) => reject(new Error(`the example server ended with ${code}`)));
  });
  /** One browser at a time: three at once do not fit a small machine beside a build. */
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      for (const id of ids)
        for (const [look, viewport] of Object.entries(LOOKS)) {
          const page = await browser.newPage({ viewport, colorScheme: look === 'dark' ? 'dark' : 'light' });
          await page.goto(`http://127.0.0.1:${PORT}/packages/patterns/?${id}`);
          await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 10000 });
          await page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running' || one.effect?.getComputedTiming().endTime === Infinity), null, { timeout: 5000 });
          await page.screenshot({ path: join(out, `${id.replace('/', '-')}-${engine.name()}-${look}.png`), fullPage: true });
          await page.close();
        }
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill();
}
console.log(`pictures: ${out}`);
