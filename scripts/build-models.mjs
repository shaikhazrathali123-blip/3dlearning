// Turns each models/<name> folder into a ready-to-run page in public/play/<name>. Unchanged models are skipped.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { build } from 'vite';

const ROOT = resolve(import.meta.dirname, '..'), MODELS = join(ROOT, 'models'), OUT = join(ROOT, 'public', 'play'), THUMBS = join(ROOT, 'public', 'thumbs');
export const IGNORE = new Set(['blender', 'test', 'README.md']); // source material that never reaches the page

const newest = (path) => {
  const s = statSync(path);
  return s.isDirectory() ? Math.max(s.mtimeMs, ...readdirSync(path).filter((n) => !IGNORE.has(n)).map((n) => newest(join(path, n)))) : s.mtimeMs;
};

/** The folders in shared/ that a model uses: model.json says "shared": "maths". */
export const sharedOf = (slug) => { const { shared } = JSON.parse(readFileSync(join(MODELS, slug, 'model.json'), 'utf8')); return shared ? join(ROOT, 'shared', shared) : null; };

export async function buildModel(slug) {
  mkdirSync(THUMBS, { recursive: true }); await makeThumb(slug);
  const root = join(MODELS, slug), outDir = join(OUT, slug), page = join(outDir, 'index.html');
  if (!existsSync(join(root, 'index.html'))) throw new Error(`models/${slug} has no index.html`);
  if (existsSync(page) && statSync(page).mtimeMs > Math.max(newest(root), sharedOf(slug) ? newest(sharedOf(slug)) : 0, statSync(join(ROOT, 'package-lock.json')).mtimeMs)) return;
  await build({ root, base: './', configFile: false, logLevel: 'warn', worker: { format: 'es' }, build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 3000 } });
  console.log(`Built model: ${slug}`);
}

/** The small picture on a model card. Hundreds of these load quickly; the full covers would not. */
async function makeThumb(slug) {
  const from = ['cover.webp', 'cover.png', 'cover.jpg'].map((n) => join(MODELS, slug, 'public', n)).find(existsSync), to = join(THUMBS, `${slug}.webp`);
  if (!from) return rmSync(to, { force: true });
  if (existsSync(to) && statSync(to).mtimeMs > statSync(from).mtimeMs) return;
  await sharp(from).resize(400, 314, { fit: 'cover' }).webp({ quality: 74 }).toFile(to);
}

export async function buildAll() {
  const slugs = readdirSync(MODELS).filter((n) => existsSync(join(MODELS, n, 'model.json')));
  mkdirSync(OUT, { recursive: true });
  for (const old of readdirSync(OUT)) if (!slugs.includes(old)) rmSync(join(OUT, old), { recursive: true });
  mkdirSync(THUMBS, { recursive: true });
  for (const old of readdirSync(THUMBS)) if (!slugs.includes(old.replace(/\.webp$/, ''))) rmSync(join(THUMBS, old));
  for (const slug of slugs) await buildModel(slug);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildAll();
