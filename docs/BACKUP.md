# Daily backup

Every night at 02:30 (Israel winter time) `.github/workflows/backup.yml` copies all the data (`backup/export.js`),
encrypts it with `backup/backup-public.pem` and keeps it 90 days as an artifact of the run (Actions → backup).
It reads the database through GitHub's own sign-in to Google (workload identity, read-only role
`roles/datastore.viewer` of `ganim-backup@gan-tiyulim-db.iam.gserviceaccount.com`); no password is stored in GitHub.
Only the private key (kept apart from the repository, as the Devin secret `GANIM_BACKUP_PRIVATE_KEY`) opens a backup.

## Restore

```bash
gh run download <run id> -R eilonosher/ganim          # backup.json.enc, key.enc
openssl pkeyutl -decrypt -inkey private.pem -pkeyopt rsa_padding_mode:oaep -in key.enc -out k.bin
openssl enc -d -aes-256-cbc -pbkdf2 -in backup.json.enc -out backup.json -pass file:k.bin
GOOGLE_TOKEN=$(gcloud auth print-access-token) node backup/restore.js backup.json [daycare id]
```

## Export, delete, and retention pruning

Export one daycare on request:

```bash
umask 077
GOOGLE_TOKEN=$(gcloud auth print-access-token) node backup/export.js <daycare-id> > daycare.json
```

Delete a daycare and all of its keys, members, trips, and manager code (dry-run by default):

```bash
GOOGLE_TOKEN=$(gcloud auth print-access-token) node backup/delete-org.js <daycare-id>
GOOGLE_TOKEN=$(gcloud auth print-access-token) node backup/delete-org.js <daycare-id> --confirm
```

Delete finished trips older than N days (keeps open trips; dry-run by default):

```bash
GOOGLE_TOKEN=$(gcloud auth print-access-token) node backup/prune.js --days=365 [--org=<daycare-id>]
GOOGLE_TOKEN=$(gcloud auth print-access-token) node backup/prune.js --days=365 [--org=<daycare-id>] --confirm
```

Automatic: `.github/workflows/prune.yml` runs this every night with `--days` from the repository variable `RETENTION_DAYS` (default 365). Encrypted backups are kept 90 days more, so a deleted trip is fully gone after RETENTION_DAYS + 90 days.
