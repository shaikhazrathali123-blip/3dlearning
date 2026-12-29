// npm run new-model -- rocket "Rocket engine" "Space"
import { cpSync, existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [slug, title, subject] = process.argv.slice(2);
const fail = (m) => { console.error(m); process.exit(1); };
if (!slug || !title || !subject) fail('Use: npm run new-model -- rocket "Rocket engine" "Space"');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail(`"${slug}" is the web address, so use small letters, numbers and dashes, like f1-car`);
const root = resolve(import.meta.dirname, '..'), dir = join(root, 'models', slug);
if (existsSync(dir)) fail(`models/${slug} already exists`);

const added = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16); // local time, so the newest shows first
cpSync(join(root, 'template'), dir, { recursive: true });
writeFileSync(join(dir, 'model.json'), `${JSON.stringify({ title, subject, summary: 'Write one sentence about what people can do here.', color: '#a9d4f5', device: '', added }, null, 2)}\n`);
console.log(`Made models/${slug}. Next:
  1. Put your 3D file at models/${slug}/public/model.glb
  2. Pick a bright "color" in model.json: it lights the home page
  3. Put a picture at models/${slug}/public/cover.webp (or .png, .jpg)
  4. Write the summary in model.json and the part notes in src/parts.js`);
