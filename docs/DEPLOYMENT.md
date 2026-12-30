# BlogSphere Production Deployment Guide

BlogSphere separates the **React + Vite SPA frontend** (hosted on Vercel) from the **Node.js + Express API backend** (deployed as a separate Node service connected to MongoDB Atlas).

---

## 1. Frontend Deployment (Vercel)

### Vercel Project Settings
Configure the Vercel project with these exact build settings:

- **Hosting Target:** Vercel
- **Root Directory:** `.` (repository root)
- **Build Command:** `cd frontend && npm run build`
- **Output Directory:** `frontend/dist`
- **Install Command (recommended if needed at root):** `cd frontend && npm ci`

### SPA Routing (`vercel.json`)
The repository root [vercel.json](../vercel.json) configures Vercel's catch-all SPA rewrite so client-side React Router (`react-router-dom@7.18.8`) routes such as `/blogs`, `/blogs/:slug`, `/dashboard`, and `/admin` work on direct loads and browser refreshes while preserving the requested URL:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

### Frontend Environment Variable
Set the following environment variable in Vercel Project Settings (Production & Preview as appropriate):

- `VITE_API_URL`: Full origin + versioned base path of the deployed backend API, for example:
  `https://api.yourdomain.com/api/v1`

> [!IMPORTANT]
> Because `/(.*)` rewrites all non-asset paths on the Vercel frontend domain to `/index.html`, `VITE_API_URL` **must** point to the separate deployed backend API origin (`https://<backend-host>/api/v1`), never to a relative `/api/v1` path on the frontend host.

---

## 2. Backend Deployment (Separate Express Service)

Deploy `backend/` as an independent Node.js web service (`node server.js`, Node.js `>= 20.19.0` required by Mongoose `9.14.1`; verified on Node `v24.12.0`).

### Required Backend Production Environment Variables
Configure these variables in the backend host's secret manager (do **not** commit `.env`):

| Variable | Required in Production | Purpose & Validation Rule |
|---|---|---|
| `NODE_ENV` | Yes | Set to `production`. Enables strict startup env fail-fast checks, HSTS in Helmet, and production error masking. |
| `PORT` | Platform-supplied / `5000` | Port Express listens on. |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string. Startup fails fast if missing or placeholder. |
| `JWT_SECRET` | Yes | Cryptographically random secret **at least 32 characters** (`MIN_PRODUCTION_JWT_SECRET_LENGTH = 32`). Startup fails fast if missing, placeholder, or shorter than 32 chars. |
| `JWT_EXPIRES_IN` | Optional (default `7d`) | Access token lifetime. |
| `CLIENT_URL` | Yes | Allowed frontend origin(s) for credentialed CORS, supporting single URL or comma-separated list (e.g. `https://blogsphere.vercel.app,https://customdomain.com`). Startup fails fast if empty or `*` in production. |
| `TRUST_PROXY` | Recommended | Reverse-proxy hop count or trusted IP/CIDR list (e.g., `1` behind Render/Railway/Cloudflare/ALB). Never use `true`. |

### MongoDB Atlas Connectivity & Security
1. Create a dedicated MongoDB Atlas database user with least-privilege access (`readWrite` on the `blogsphere` database only).
2. Restrict the Atlas **Network Access** IP Access List to your deployed backend egress IPs (or VPC peering / PrivateLink); avoid `0.0.0.0/0` in production unless strictly required by dynamic platform egress and paired with strong TLS + credentials.
3. Keep `validateEnv()` passing before listening: in `production`, `backend/server.js` validates `MONGODB_URI`, `JWT_SECRET` (`>= 32` chars), and `CLIENT_URL` before `connectDB()` or `app.listen()`.

### Health & Readiness Verification
Once deployed, verify both backend probes:
- **Process Liveness:** `GET https://<backend-host>/api/v1/health` → expects HTTP `200` (`{ "success": true, "message": "BlogSphere API is running" }`).
- **Database Readiness:** `GET https://<backend-host>/api/v1/ready` → expects HTTP `200` (`{ "success": true, "status": "ready", "database": "connected" }`), or HTTP `503` if MongoDB is disconnected/unavailable.

Both `/api/v1/health` and `/api/v1/ready` (plus `/api/health` and `/api/ready`) are exempt from `publicApiRateLimiter` for safe load-balancer polling.

---

## 3. Pre-Deployment Checklist

- [ ] Backend `npm test` passes (`7/7` suites) and `npm audit` reports `0` vulnerabilities.
- [ ] Frontend `npm test` passes (`36/36` suites), `npm run build` succeeds (`frontend/dist/index.html` generated), and `npm audit` reports `0` vulnerabilities.
- [ ] Backend `CLIENT_URL` includes exact production Vercel/custom frontend origins (`https://...`, no trailing slash needed, no `*`).
- [ ] Frontend `VITE_API_URL` points to `https://<deployed-backend>/api/v1`.
- [ ] No `.env` files, backup archives, or credentials are tracked in Git.
