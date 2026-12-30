# BlogSphere Database Backup & Recovery Guide

This guide covers safe backup, restore, and verification procedures for the BlogSphere MongoDB database (tested against Mongoose `9.14.1` and MongoDB Node.js driver `7.10.1`).

> [!CAUTION]
> Never point manual restore or seed commands (`npm run seed`) at your live production `MONGODB_URI`. Always verify backups against an isolated staging or local database first.

---

## 1. MongoDB Atlas Backup Options

- **M10+ Dedicated Clusters (Recommended for Production):**
  - Enable **Continuous Cloud Backup** (automated snapshots on scheduled intervals plus point-in-time recovery / oplog restore).
  - Configure snapshot retention policies (for example, daily snapshots retained for 7–30 days, plus weekly/monthly retention depending on compliance needs).
- **M0 Free / M2 / M5 Shared Tiers:**
  - Automated Cloud Backup / Continuous Backup is unavailable on M0 free clusters and limited on shared tiers.
  - Perform scheduled logical exports using MongoDB Database Tools (`mongodump`) stored in encrypted, access-controlled storage outside this repository.

---

## 2. Safe Manual Backup Procedure (`mongodump`)

Requires [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools) installed locally or on a secure operations host.

1. Keep backup directories outside the repository (or inside ignored `backups/` / `dump/` folders so credentials/data dumps are never committed to Git).
2. Read the connection string from a secure secret store or local environment variable without echoing it to logs or terminal history:

```bash
# Linux / macOS
mkdir -p ./backups
mongodump --uri="$MONGODB_URI" --archive="./backups/blogsphere-$(date +%Y%m%d-%H%M%S).archive.gz" --gzip
```

```powershell
# Windows PowerShell
New-Item -ItemType Directory -Force -Path ".\backups" | Out-Null
$ts = Get-Date -Format "yyyyMMdd-HHmmss"
mongodump --uri="$env:MONGODB_URI" --archive=".\backups\blogsphere-$ts.archive.gz" --gzip
```

3. Encrypt and store the `.archive.gz` artifact in private cloud storage (such as an encrypted S3 bucket or restricted backup vault). Never commit `.archive`, `.dump`, or `.bak` files into Git.

---

## 3. Safe Restore Procedure (`mongorestore`)

### A. Atlas Snapshot Restore (M10+)
1. Open MongoDB Atlas → **Backup** → **Snapshots**.
2. Choose the target verified snapshot (or Point-in-Time timestamp).
3. Restore to a **new temporary/staging cluster** first to validate integrity, or perform an automated cluster restore after placing the backend in maintenance mode (stopping write traffic).

### B. Manual Archive Restore (`mongorestore`)
Restore first to an **isolated verification database** (`RESTORE_TEST_URI`), never directly over production without a fresh pre-restore backup:

```bash
# Restore to an isolated staging/local database for validation
mongorestore --uri="$RESTORE_TEST_URI" --archive="./backups/blogsphere-YYYYMMDD-HHMMSS.archive.gz" --gzip --nsInclude="blogsphere.*"
```

If restoring over a target database after full validation and maintenance-mode freeze:
1. Capture a safety snapshot/dump of the current database state before overwriting.
2. Temporarily stop the backend API workers so no concurrent writes occur during restore.
3. Run `mongorestore` with `--drop` only when you intend to replace existing collections cleanly:

```bash
mongorestore --uri="$TARGET_MONGODB_URI" --archive="./backups/blogsphere-YYYYMMDD-HHMMSS.archive.gz" --gzip --drop
```

---

## 4. Backup Verification

A backup is only reliable once verified in isolation:
1. Restore the archive or snapshot to an isolated test/staging MongoDB instance (`RESTORE_TEST_URI`).
2. Confirm collection presence and document counts across core collections (`users`, `blogs`, `categories`, `comments`, `likes`, `bookmarks`, `contactmessages`).
3. Confirm critical indexes exist (such as unique `users.email`, unique `blogs.slug`, and compound `likes`/`bookmarks` unique indexes).
4. Point a local/staging backend instance at the restored DB and check `GET /api/v1/ready` (`200 OK`, `"database": "connected"`) and `GET /api/v1/blogs` (`200 OK`).

---

## 5. Recovery Limitations

- **RPO (Recovery Point Objective):** Manual `mongodump` snapshots only capture data up to the last completed dump; writes occurring after the dump timestamp are lost unless Atlas M10+ Continuous Oplog Point-in-Time Recovery is active.
- **No Automated Schema Migration:** `mongorestore` restores documents and indexes as exported; code rollbacks must match the document shape and indexes expected by that application release.
- **Cascading & Cross-Collection Consistency:** Logical dumps taken under live write traffic without Atlas snapshots or `--oplog` (replica set required) can contain point-in-time skew between related collections (e.g., `blogs` vs. `comments`/`likes`).
- **Environment Secrets Excluded:** Database backups do not preserve `JWT_SECRET`, `CLIENT_URL`, or hosting environment variables; manage those separately in your hosting provider's encrypted secret manager.

---

## 6. Recommended Backup Frequency

| Environment / Tier | Recommended Strategy | Frequency | Retention |
|---|---|---|---|
| Production (Atlas M10+) | Atlas Continuous Cloud Backup + PITR | Hourly/6-hour snapshots + continuous oplog | 7–30 days |
| Pre-Release / Major Upgrade | Pre-change manual `mongodump` or on-demand snapshot | Before every deployment or dependency/schema change | Minimum 14 days |
| Staging / Development | Manual `mongodump` (only if preserving test fixtures) | On demand | Local/ignored `backups/` |
