// Puts a backup (backup/export.js) back into Firestore: every daycare, key, member and trip as it was then.
// Documents that are not in the backup are left alone. Needs an owner's token (e.g. `gcloud auth print-access-token`).
// Usage: GOOGLE_TOKEN=<token> node backup/restore.js backup.json [daycare-id]
const fs = require('node:fs');
const PROJECT = process.env.PROJECT || 'gan-tiyulim-db';
const DB = `projects/${PROJECT}/databases/(default)`;
const URL_ = (process.env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/${DB}/documents:commit`;
const H = { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.GOOGLE_TOKEN || 'owner') };

const fv = v => v == null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(fv) } }
  : { mapValue: { fields: fields(v) } };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)]));
const doc = (path, { id, ...data }) => ({ update: { name: `${DB}/documents/${path}`, fields: fields(data) } });

(async () => {
  const b = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  if (b.format !== 'ganim-backup') throw new Error('not a ganim backup');
  const only = process.argv[3];
  const writes = [];
  for (const { keys, members, trips, rosters = [], attendance = [], ...o } of b.orgs.filter(o => !only || o.id === only)) {
    writes.push(doc(`orgs/${o.id}`, o));
    if (keys) writes.push(doc(`orgs/${o.id}/keys/k`, keys));
    // the manager and teacher code lookups are rebuilt from the keys
    if (keys?.mk) writes.push(doc(`codes/${keys.mk}`, { oid: o.id }));
    if (keys?.tc) writes.push(doc(`tcodes/${keys.tc}`, { oid: o.id }));
    for (const [c, n] of Object.entries(keys?.pc || {})) writes.push(doc(`tcodes/${c}`, { oid: o.id, n }));
    for (const m of members) writes.push(doc(`orgs/${o.id}/members/${m.id}`, m));
    for (const t of trips) writes.push(doc(`orgs/${o.id}/trips/${t.id}`, t));
    for (const r of rosters) writes.push(doc(`orgs/${o.id}/rosters/${r.id}`, r));
    for (const a of attendance) writes.push(doc(`orgs/${o.id}/attendance/${a.id}`, a));
  }
  for (let i = 0; i < writes.length; i += 400) {
    const r = await fetch(URL_, { method: 'POST', headers: H, body: JSON.stringify({ writes: writes.slice(i, i + 400) }) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  }
  console.error(`restored ${writes.length} documents`);
})().catch(e => { console.error(e.message); process.exit(1); });
