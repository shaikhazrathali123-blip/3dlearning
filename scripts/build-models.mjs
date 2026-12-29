// Turns each models/<name> folder into a ready-to-run page in public/play/<name>. Unchanged models are skipped.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = resolve(import.meta.dirname, '..'), MODELS = join(ROOT, 'models'), OUT = join(ROOT, 'public', 'play');
export const IGNORE = new Set(['blender', 'test', 'README.md']); // source material that never reaches the page

const newest = (path) => {
  const s = statSync(path);
  return s.isDirectory() ? Math.max(s.mtimeMs, ...readdirSync(path).filter((n) => !IGNORE.has(n)).map((n) => newest(join(path, n)))) : s.mtimeMs;
};

export async function buildModel(slug) {
  const root = join(MODELS, slug), outDir = join(OUT, slug), page = join(outDir, 'index.html');
  if (!existsSync(join(root, 'index.html'))) throw new Error(`models/${slug} has no index.html`);
  if (existsSync(page) && statSync(page).mtimeMs > Math.max(newest(root), statSync(join(ROOT, 'package-lock.json')).mtimeMs)) return;
  await build({ root, base: './', configFile: false, logLevel: 'warn', worker: { format: 'es' }, build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 3000 } });
  console.log(`Built model: ${slug}`);
}

export async function buildAll() {
  const slugs = readdirSync(MODELS).filter((n) => existsSync(join(MODELS, n, 'model.json')));
  mkdirSync(OUT, { recursive: true });
  for (const old of readdirSync(OUT)) if (!slugs.includes(old)) rmSync(join(OUT, old), { recursive: true });
  for (const slug of slugs) await buildModel(slug);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildAll();
