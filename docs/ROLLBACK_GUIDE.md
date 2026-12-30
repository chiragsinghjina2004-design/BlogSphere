# BlogSphere Rollback & Recovery Guide

Use this runbook to revert the frontend, backend, dependencies, or database safely if a release introduces a regression.

---

## 1. Current Verified Dependency Baseline

Before rolling back, note the current security-patched production and tooling baseline:

| Workspace | Package | Current Verified Version | Notes |
|---|---|---|---|
| `backend` | `mongoose` | `9.14.1` | Major upgrade from `8.24.15`; uses `returnDocument: "after"` |
| `backend` | `mongodb` | `7.10.1` | Resolves driver advisories (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`) |
| `frontend` | `react-router-dom` / `react-router` | `7.18.8` | Major upgrade from `6.30.6`; resolves all 4 router advisories |
| `frontend` | `vite` | `6.4.6` | Upgraded from `5.4.21` (with `esbuild@0.25.12`); resolves Vite/esbuild dev advisories |

---

## 2. Application Code Rollback (Git)

Always create a new revert commit or check out a known-good release tag rather than rewriting shared history (`git push --force`):

```bash
# Inspect recent commits / tags
git log --oneline -n 10

# Preferred safe rollback: revert a specific bad commit
git revert <bad-commit-sha>

# Or inspect / restore a known-good tagged release cleanly
git checkout <last-known-good-tag>
```

After restoring code, perform deterministic lockfile installs:

```bash
# Backend deterministic install
cd backend
npm ci
npm test

# Frontend deterministic install & build verification
cd ../frontend
npm ci
npm test
npm run build
```

---

## 3. Independent Rollback: Frontend (Vercel)

Because Vercel serves the static SPA independently of the Express backend:
1. Open the Vercel Dashboard → **Deployments**.
2. Locate the previous healthy production deployment.
3. Click **Promote to Production** (or **Rollback**).
4. Verify:
   - Homepage (`/`) and article routes (`/blogs`, `/blogs/:slug`) load without console errors.
   - `VITE_API_URL` still targets the active backend `/api/v1` origin.
   - Direct refreshes on client routes continue returning the SPA shell via [vercel.json](../vercel.json).

If an API schema or route contract changed in an incompatible way, coordinate frontend rollback with the backend release version.

---

## 4. Independent Rollback: Backend (Express API)

1. In your backend hosting platform, redeploy the previous verified release artifact / commit SHA (or run `git revert <commit>` and trigger deployment).
2. Reinstall dependencies deterministically using `cd backend && npm ci`.
3. Verify environment variables (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `TRUST_PROXY`) match what that release expects.
4. Confirm service health and DB connectivity before routing full traffic:
   - `GET /api/v1/health` → `200 OK`
   - `GET /api/v1/ready` → `200 OK` (`"database": "connected"`)

### Note on Dependency-Specific Code Rollbacks
- Rolling `backend` back to **Mongoose 8 (`8.24.15`)**: restore `backend/package.json` and `backend/package-lock.json` from the target Git commit and run `npm ci`. Note that Mongoose `8.x` + `mongodb@6.20.0` reintroduces the 3 `mongodb` security advisories resolved in `9.14.1` (`mongodb@7.10.1`), so avoid rolling back Mongoose unless required by an emergency bug.
- Rolling `frontend` back to **React Router 6 (`6.30.6`)** or **Vite 5 (`5.4.21`)**: restore `frontend/package.json` and `frontend/package-lock.json` from the target Git commit and run `npm ci`. Rolling `react-router-dom` back to `6.x` reintroduces the 4 React Router advisories resolved in `7.18.8`.

---

## 5. Database Rollback (MongoDB Atlas)

Follow [BACKUP_AND_RECOVERY.md](./BACKUP_AND_RECOVERY.md):
1. Identify the verified pre-release snapshot or `mongodump` archive.
2. Restore to an **isolated staging database first** and verify document counts, indexes, and application reads.
3. Freeze backend write traffic, capture a safety backup of the current database state, then restore.

---

## 6. Critical Warnings & Irreversible Operations

> [!WARNING]
> **Irreversible Operations & Compatibility Risks:**
> - **MongoDB `mongorestore --drop` or Atlas Point-in-Time Overwrite:** Permanently deletes any documents created after the snapshot timestamp (new users, published posts, comments, likes, bookmarks, contact submissions). Always take a pre-rollback dump first.
> - **Schema & Index Drift:** Rolling code backward after adding unique indexes or changing field formats/enums can fail writes or reads if existing database records no longer match the older code's assumptions.
> - **JWT Secret Rotation:** Rotating `JWT_SECRET` during rollback immediately invalidates all active user sessions across browsers.
> - **Environment & Seeding Safety:** Never run `npm run seed` against production `MONGODB_URI`, and never run `npm audit fix --force` blindly during incident response—rely on tested lockfile commits (`npm ci`).
