// C19: smoke-live must exit 2 (inconclusive, no rollback) when playwright or a browser cannot be loaded or launched here.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const SMOKE = path.join(__dirname, '..', 'tools', 'smoke-live.js');
const run = env => cp.spawnSync(process.execPath, [SMOKE, 'http://127.0.0.1:9/'], { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 60000 });

test('C19 smoke-live: playwright missing -> exit 2', () => {
  const r = run({ SMOKE_PW_MODULE: 'playwright-does-not-exist' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
});
test('C19 smoke-live: browser cannot launch -> exit 2', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'pwb-'));
  const r = run({ PLAYWRIGHT_BROWSERS_PATH: empty });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stdout, /INCONCLUSIVE/);
});
