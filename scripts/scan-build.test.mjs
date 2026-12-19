// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';

const folders = [];
afterEach(() => folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function scan(text) {
  const folder = mkdtempSync(join(tmpdir(), 'scan-build-'));
  folders.push(folder);
  writeFileSync(join(folder, 'index.js'), text);
  try {
    execFileSync(process.execPath, ['scripts/scan-build.mjs', folder], { stdio: 'pipe', env: { PRIVATE_TERMS: '' } });
    return 0;
  } catch (error) {
    return error.status;
  }
}

test('the key prefix that supabase-js checks for is not a secret', () => {
  expect(scan('a=e=>e.startsWith(`sb_publishable_`)||e.startsWith(`sb_secret_`)')).toBe(0);
});

test('a secret key in the build fails the scan', () => {
  expect(scan('const key = "sb_secret_Zx81kQ0pLmN3vB7cT2wR9yHd";')).toBe(1);
});
