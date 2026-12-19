// Runs the database test without Docker: a throwaway Postgres on this machine, the migrations, then
// supabase/tests/*.test.sql. A small stand-in replaces the auth schema of Supabase and the parts of pgTAP
// that the tests use. It is a copy, not the real project: `supabase test db` is still the check there.
//
//   npm run db-test        (set PG_BIN to the folder of initdb and psql if they are not on the PATH)
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const bin = (name) => (process.env.PG_BIN ? join(process.env.PG_BIN, name) : name);
const port = String(process.env.PG_PORT ?? 54329);
const dir = mkdtempSync(join(tmpdir(), 'life-rpg-db-'));
const data = join(dir, 'data');
const run = (name, args) => execFileSync(bin(name), args, { stdio: 'ignore' });
const psql = (file) =>
  spawnSync(bin('psql'), ['-h', 'localhost', '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-tA', '-f', file], { encoding: 'utf8' });

let failed = false;
run('initdb', ['-D', data, '-U', 'postgres', '--auth=trust', '-E', 'UTF8']);
// The server keeps the output of pg_ctl open, so nothing waits on it. The server writes to a log file.
run('pg_ctl', ['-D', data, '-o', `-p ${port} -c listen_addresses=localhost`, '-l', join(dir, 'log.txt'), '-w', 'start']);
try {
  const migrations = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).toSorted().map((f) => join('supabase/migrations', f));
  for (const file of ['supabase/tests/stand-in.sql', ...migrations]) {
    const out = psql(file);
    if (out.status !== 0) throw new Error(`${file}\n${out.stderr}`);
  }
  for (const test of readdirSync('supabase/tests').filter((f) => f.endsWith('.test.sql'))) {
    // The stand-in already has the pgTAP functions.
    const text = readFileSync(join('supabase/tests', test), 'utf8').replace(/^create extension if not exists pgtap.*$/m, '');
    const copy = join(dir, test);
    writeFileSync(copy, text);
    const out = psql(copy);
    process.stdout.write(`${test}\n${out.stdout}${out.stderr}`);
    if (out.status !== 0 || /^not ok/m.test(out.stdout)) failed = true;
  }
} catch (error) {
  console.error(String(error));
  failed = true;
} finally {
  run('pg_ctl', ['-D', data, '-m', 'fast', 'stop']);
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
