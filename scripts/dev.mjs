// Runs the site and rebuilds a model whenever its files change.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, watch } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildAll, buildModel, IGNORE, sharedOf } from './build-models.mjs';

const ROOT = resolve(import.meta.dirname, '..');
await buildAll();
const next = spawn(process.execPath, [join(ROOT, 'node_modules/next/dist/bin/next'), 'dev', ...process.argv.slice(2)], { cwd: ROOT, stdio: 'inherit' });
next.on('exit', (code) => process.exit(code ?? 0));

const timers = {};
let queue = Promise.resolve();
watch(join(ROOT, 'shared'), { recursive: true }, () => { // every model that uses this shared part
  clearTimeout(timers.shared);
  timers.shared = setTimeout(() => { for (const slug of readdirSync(join(ROOT, 'models'))) if (existsSync(join(ROOT, 'models', slug, 'model.json')) && sharedOf(slug)) queue = queue.then(() => buildModel(slug)).catch((e) => console.error(`Model ${slug} did not build: ${e.message}`)); }, 300);
});
watch(join(ROOT, 'models'), { recursive: true }, (_, file) => {
  const [slug, part] = (file ?? '').split(/[\\/]/);
  if (!slug || IGNORE.has(part)) return;
  clearTimeout(timers[slug]);
  timers[slug] = setTimeout(() => {
    if (!existsSync(join(ROOT, 'models', slug, 'model.json'))) return;
    queue = queue.then(() => buildModel(slug)).catch((e) => console.error(`Model ${slug} did not build: ${e.message}`));
  }, 300);
});
