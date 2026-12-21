# Data and moving to another database

The app talks to the database only through `fb.js`. To move to another database (Supabase, a council's own
server), write a file with the same functions and load it instead of `fb.js` in `app.js` (`import('./fb.js')`).
Nothing else changes.

## The interface (`fb.js`)

| Function | Does |
|---|---|
| `init()` | Connects. Keeps unsent writes on the phone across a closed app or no signal. |
| `user()`, `isManager()`, `email()` | The signed-in user. A manager has an email account; a teacher is anonymous. |
| `signUp(email, pass)`, `signIn(email, pass)`, `reset(email)`, `signOut()`, `anon()` | Accounts. |
| `createOrg(o)` → id | New daycare; the caller is its first manager. Creates its invite keys. |
| `saveOrg(id, o)` | Changes settings. Every member's phone gets them live (`watchOrg`). |
| `watchOrg(id, cb, err)` → stop | Settings, live. |
| `myOrgs()` | The daycares the signed-in manager manages. |
| `getKeys(id)`, `newKey(id, 'tk' \| 'mk')` | Invite keys (managers only): `tk` teachers, `mk` another manager. |
| `join(id, key, 'teacher' \| 'manager')` | Joins a daycare with an invite key. |
| `newId()`, `putTrip(id, tripId, t)`, `patchTrip(id, tripId, p)` | Report a trip, then back / cancel. |
| `watchTrips(id, since, cb, err)` → stop | Open trips and everything since `since`, live (the board). |
| `monthTrips(id, 'YYYY-MM')` | A month's trips (history, CSV). |
| `putLoc(id, tripId, l)`, `dropLoc(id, tripId)`, `watchLocs(id, cb, err)` → stop | Where an open trip is now: the teacher's phone writes it, the boards' map reads it. |

## The data

- `orgs/{id}`: `name`, `phone`, `mph` (the manager's WhatsApp, for the officer), `ch` (`''` WhatsApp, `'sms'`), `remind` (minutes), `groups` (`[{n, a}]`: garden, age),
  `teachers` (names), `admins` (manager user ids), `nt` (ntfy alert channel), `createdAt`, `u` (ms).
- `orgs/{id}/keys/k`: `mk` (manager code), `vk` (officer link), `pc` (each teacher's own code → her name); `tk`, `tc`: the older shared teacher link and code, until the manager closes them.
- `orgs/{id}/members/{uid}`: `role`, `key`, `at`, `n` (a teacher in by her own code: the only name she may report under).
- `tcodes/{code}`: `oid`, `n`: a teacher typing her code finds her place. `codes/{code}`: `oid`, the same for a manager code.
- `orgs/{id}/trips/{tripId}`: `by`, `grp`, `age`, `dest`, `kids`, `staff`, `start`, `eta`, `r` (return due), `status`
  (`out` → `back` | `cancel`, final), `back` (children back), `at`, `month`, `uid` (who reported).
- `orgs/{id}/locs/{tripId}`: `lat`, `lng`, `acc` (metres), `at`, `uid`: the last place of an open trip, written only by the phone that
  reported it while it is `out`, read by managers and officers only, deleted on return. Not part of the backup.

No children's names are stored: the rules allow only these fields. Who may read and write what: `firestore.rules`,
tested in `tests/e2e.test.js`. The same model on Postgres with row-level security: `supabase/schema.sql`.

## Backup and moving the data

`backup/export.js` writes everything as one JSON file (`format: ganim-backup`): each daycare with its `keys`,
`members` and `trips`. `backup/restore.js` puts it back into Firestore; for another database, the same file maps
one to one onto the tables in `supabase/schema.sql`. The daily backup: `docs/BACKUP.md`.
