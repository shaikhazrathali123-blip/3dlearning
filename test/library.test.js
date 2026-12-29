import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { listModels } from '../lib/models.js';

test('every model has valid details, a page and a cover', () => {
  const models = listModels();
  assert.ok(models.length);
  for (const m of models) {
    assert.ok(existsSync(`models/${m.slug}/index.html`), `${m.slug}: index.html`);
    assert.ok(m.cover, `${m.slug}: cover picture`);
    assert.ok(m.holo, `${m.slug}: 3D file for the home page`);
    assert.match(m.added, /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/, `${m.slug}: added`);
  }
});
