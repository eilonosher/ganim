// Emulator tests for backup/export.js (single daycare), backup/restore.js, backup/prune.js, and backup/delete-org.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..');
const ENV = { ...process.env, FIRESTORE_URL: 'http://127.0.0.1:8085', PROJECT: 'gan-tiyulim-db' };
const run = (script, args = []) => execFileSync(process.execPath, [path.join(ROOT, script), ...args], { env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const oidA = 'orgbackupaaaa0001';
const oidB = 'orgbackupbbbb0002';
const now = Date.now();
const oldMs = now - 400 * 86400000;
const recentMs = now - 10 * 86400000;

const FS = 'http://127.0.0.1:8085/v1/projects/gan-tiyulim-db/databases/(default)/documents';
const OWNER = { 'content-type': 'application/json', authorization: 'Bearer owner' };
const put = (p, fields) => fetch(`${FS}/${p}`, { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields }) }).then(r => assert.ok(r.ok, p));
const exists = p => fetch(`${FS}/${p}`, { headers: OWNER }).then(r => r.status === 200);

test('restore, single-org export, prune old finished trips, and delete one daycare without touching others', async () => {
  const seed = {
    format: 'ganim-backup',
    version: 1,
    project: 'gan-tiyulim-db',
    exportedAt: new Date(now).toISOString(),
    orgs: [
      {
        id: oidA,
        name: 'גן בדיקה א',
        phone: '972501112233',
        ch: '',
        remind: 120,
        groups: [{ n: 'חצב', a: '3-4' }],
        teachers: ['רינה'],
        admins: ['uid1'],
        nt: 'gan1234567890123456789012',
        createdAt: oldMs,
        u: now,
        keys: { id: 'k', tk: 'a'.repeat(24), mk: 'abcde2345678', vk: 'b'.repeat(24), tc: 'tcorga234567', pc: { pcrina234567: 'רינה' } },
        rosters: [{ id: 'g1', grp: 'חצב', kids: ['נועה כהן', 'יואב לוי'] }],
        attendance: [{ id: 'a1', day: '2026-12-21', grp: 'חצב', marks: { 'נועה כהן': 'p' } }],
        members: [{ id: 'uid2', role: 'teacher', key: 'a'.repeat(24), at: now }],
        trips: [
          { id: 'tripoldback1', by: 'רינה', grp: 'חצב', age: '3-4', dest: 'הפארק', kids: 10, staff: 2, start: oldMs, eta: null, r: oldMs + 3600000, status: 'back', back: 10, at: oldMs + 3600000, month: '2025-01', uid: 'uid2' },
          { id: 'tripoldopen1', by: 'רינה', grp: 'חצב', age: '3-4', dest: 'הספרייה', kids: 8, staff: 2, start: oldMs, eta: null, r: oldMs + 3600000, status: 'out', back: null, at: oldMs, month: '2025-01', uid: 'uid2' },
          { id: 'triprecent01', by: 'רינה', grp: 'חצב', age: '3-4', dest: 'הגינה', kids: 12, staff: 2, start: recentMs, eta: null, r: recentMs + 3600000, status: 'back', back: 12, at: recentMs + 3600000, month: '2026-12', uid: 'uid2' },
        ],
      },
      {
        id: oidB,
        name: 'גן בדיקה ב',
        phone: '',
        ch: '',
        remind: 120,
        groups: [],
        teachers: ['דנה'],
        admins: ['uid3'],
        nt: 'gan9876543210987654321098',
        createdAt: recentMs,
        u: now,
        keys: { id: 'k', tk: 'c'.repeat(24), mk: 'fghjk2345678', vk: 'd'.repeat(24) },
        members: [],
        trips: [
          { id: 'tripbold0001', by: 'דנה', grp: '', age: '', dest: 'השדה', kids: 6, staff: 1, start: oldMs, eta: null, r: oldMs + 3600000, status: 'cancel', back: null, at: oldMs + 1000, month: '2025-01', uid: 'uid3' },
        ],
      },
    ],
  };

  const tmp = path.join(os.tmpdir(), `ganim-seed-${now}.json`);
  fs.writeFileSync(tmp, JSON.stringify(seed));
  try {
    run('backup/restore.js', [tmp]);
    await put(`orgs/${oidA}/locs/triprecent01`, { lat: { doubleValue: 32.7 }, lng: { doubleValue: 35.3 } });
    await put(`orgs/${oidA}/pings/triprecent01_teacher`, { at: { integerValue: String(now) } });
    await put(`orgs/${oidB}/rosters/g1`, { grp: { stringValue: 'רקפת' } });

    // Single-org export returns only oidA, and rejects empty/invalid IDs instead of exporting all orgs
    assert.throws(() => run('backup/export.js', ['']), /invalid daycare id/);
    assert.throws(() => run('backup/export.js', ['../bad']), /invalid daycare id/);
    const expA = JSON.parse(run('backup/export.js', [oidA]));
    assert.equal(expA.orgs.length, 1);
    assert.equal(expA.orgs[0].id, oidA);
    assert.equal(expA.orgs[0].trips.length, 3);

    // Prune rejects empty/split/unknown options instead of widening deletion
    assert.throws(() => run('backup/prune.js', ['--org=', '--confirm']), /invalid --org id/);
    assert.throws(() => run('backup/prune.js', ['--org', oidA, '--confirm']), /unknown argument/);
    assert.throws(() => run('backup/prune.js', ['--days', '30', '--confirm']), /unknown argument/);
    assert.throws(() => run('backup/prune.js', ['--days=', '--confirm']), /--days must be a positive integer/);
    assert.throws(() => run('backup/prune.js', [`--org=${oidA}`, `--org=${oidB}`, '--confirm']), /duplicate --org/);
    assert.throws(() => run('backup/prune.js', ['--days=365', '--days=30', '--confirm']), /duplicate --days/);

    // Prune dry-run does not delete anything
    run('backup/prune.js', ['--days=365', `--org=${oidA}`]);
    assert.equal(JSON.parse(run('backup/export.js', [oidA])).orgs[0].trips.length, 3);

    // Prune with --confirm deletes only old finished trip in oidA, keeps open trip and recent trip, leaves oidB alone
    run('backup/prune.js', ['--days=365', `--org=${oidA}`, '--confirm']);
    const afterPruneA = JSON.parse(run('backup/export.js', [oidA])).orgs[0].trips.map(t => t.id).sort();
    assert.deepEqual(afterPruneA, ['tripoldopen1', 'triprecent01']);
    assert.equal(JSON.parse(run('backup/export.js', [oidB])).orgs[0].trips.length, 1);

    // Delete-org dry-run keeps oidA intact
    run('backup/delete-org.js', [oidA]);
    assert.equal(JSON.parse(run('backup/export.js', [oidA])).orgs[0].id, oidA);

    // Delete-org with --confirm removes oidA completely, leaving oidB untouched
    run('backup/delete-org.js', [oidA, '--confirm']);
    assert.throws(() => run('backup/export.js', [oidA]), /404/);
    for (const p of [`orgs/${oidA}/rosters/g1`, `orgs/${oidA}/attendance/a1`, `orgs/${oidA}/locs/triprecent01`, `orgs/${oidA}/pings/triprecent01_teacher`,
      `orgs/${oidA}/members/uid2`, `orgs/${oidA}/keys/k`, 'codes/abcde2345678', 'tcodes/tcorga234567', 'tcodes/pcrina234567']) assert.equal(await exists(p), false, p);
    assert.equal(await exists(`orgs/${oidB}/rosters/g1`), true);
    assert.equal(JSON.parse(run('backup/export.js', [oidB])).orgs[0].id, oidB);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
});
