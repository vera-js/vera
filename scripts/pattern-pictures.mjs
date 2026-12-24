/**
 * **Pictures of patterns, for a person to look at**: each version named, in the three engines, in light, in dark and at 320 px.
 * It needs a build. The pictures go to a folder of their own under the system's temporary one, and each is named in full. **It says nothing of
 * what they show**: a picture of a broken page is taken as any other.
 *
 *   node scripts/pattern-pictures.mjs features/1 [more versions]
 *
 * `VERA_PICTURES_LIST` is a file to write the names into, for the shorter gate, which says them last.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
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
const taken = [];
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
          /** An entrance begins some frames after the page is ready, so that it has begun is waited for too. */
          await page.waitForFunction(() => [...document.querySelectorAll('[data-vd-motion]')].every((node) => !node.checkVisibility() || node.hasAttribute('data-vm-armed')), null, { timeout: 5000 });
          await page.evaluate(async () => {
            for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
          });
          await page.waitForFunction(() => document.getAnimations().every((one) => one.playState !== 'running' || one.effect?.getComputedTiming().endTime === Infinity), null, { timeout: 5000 });
          const path = join(out, `${id.replace('/', '-')}-${engine.name()}-${look}.png`);
          await page.screenshot({ path, fullPage: true });
          taken.push(path);
          await page.close();
        }
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill();
}
if (process.env.VERA_PICTURES_LIST) writeFileSync(process.env.VERA_PICTURES_LIST, taken.join('\n'));
console.log(`NOT LOOKED AT:\n${taken.join('\n')}`);
