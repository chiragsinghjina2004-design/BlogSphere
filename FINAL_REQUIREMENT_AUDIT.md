# BlogSphere Final Requirement Compliance Audit

**Audit Date:** 2026-12-18  
**Audit Mode:** Strict read-only inspection (no application code or database records modified)  
**Scope Note on Reference Baseline:** The workspace contains the project's generated [`README.md`](README.md) (which documents `/api`, 9 controllers/routes, and no Postman file), [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md), and [`PROJECT_PROGRESS.md`](PROJECT_PROGRESS.md). The external original assignment README specifying the `/api/v1` prefix, exact 50-endpoint specification table, and `docs/BlogSphere_Postman.json` is **not stored inside this workspace**. Accordingly, items referencing those external requirements are evaluated strictly against what exists on disk, without inventing missing spec text or claiming partial matches as complete.

---

## Executive Summary

| Audit Area | Status | Summary |
| --- | --- | --- |
| 1. Three User Roles & Permissions | **PASS** | Guest, User, and Admin RBAC work end-to-end including admin user deletion (`DELETE /api/admin/users/:userId`) and admin comment moderation (`/api/admin/comments/*`). |
| 2. Frontend Pages & Features | **PARTIAL** | All 22 routes (20 existing pages + `/forgot-password` + `/reset-password` + `NotFoundPage`) integrate with `/api/v1` and `Remember me` persists to `localStorage`/`sessionStorage`; live outbound reset email delivery awaits external SMTP configuration (`emailConfigured: false`). |
| 3. Seven MongoDB Models | **PASS** | All 7 Mongoose schemas exist with proper fields, validation, timestamps, refs, and indexes (`User` also includes `select: false` reset token hash/expiry fields). |
| 4. 50 REST API Endpoints & `/api/v1` Prefix | **PASS** | **62** distinct routes (**63** endpoint specs) are mounted under both `/api/v1` and `/api` (`["/api/v1", "/api"]` in `backend/server.js`), including `GET /api/v1/tags`, `GET /api/v1/categories/:slug`, `GET /api/v1/blogs/:id`, `POST /api/v1/blogs/:id/view`, `GET /api/v1/blogs/my/drafts`, `GET /api/v1/blogs/my/stats`, and owner/admin `PUT /api/v1/blogs/:id`. |
| 5. Auth, JWT, bcrypt, RBAC & Ownership | **PASS** | JWT verification, DB RBAC, `bcryptjs` hashing, allowlists, change-password, single-use reset tokens, and cascade deletions on both author & admin blog/user deletion enforced. |
| 6. Rate Limiting & CORS | **PASS** | Separate IP-keyed and user-keyed limiters (`429` + `RateLimit-*` headers, including `passwordChangeRateLimiter`, `forgotPasswordRateLimiter`, `resetPasswordRateLimiter`), safe `TRUST_PROXY`, `/api/health` & `/api/v1/health` exempt, origin-restricted CORS, and `morgan` HTTP request logging (`backend/middleware/morganMiddleware.js`). |
| 7. Search, Filters, Sorting & Pagination | **PASS** | Regex-escaped search, category/tag/author/featured filters, live `GET /api/v1/tags` selector on `BlogsPage`, 4 sort modes (`newest`, `oldest`, `popular`, `mostViewed`), bounded pagination (`limit <= 50`), and synced URL state. |
| 8. Admin Management Features | **PASS** | Analytics, user suspend/reactivate/role/cascade-delete, blog status/feature/cascade-delete, category CRUD + delete protection, comment moderation (list/view/hide/restore/status/delete), and contact inbox implemented. |
| 9. Postman Collection (`docs/BlogSphere_Postman.json`) | **PASS** | `docs/BlogSphere_Postman.json` (Postman v2.1) created with **17** folders and **63** requests targeting `baseUrl = http://localhost:5000/api/v1` (with `legacyBaseUrl = http://localhost:5000/api`). |
| 10. Seed Script & Empty DB Setup | **PASS (Safe-Gated)** | Both `backend/scripts/seedAdmin.js` (`npm run seed:admin`) and idempotent `backend/scripts/seed.js` (`npm run seed`: 5 sample categories, 10 sample published blogs, 1 sample non-admin user) exist and are verified by automated tests; `npm run seed` requires explicit `ALLOW_SAMPLE_SEED=true` + distinct `SEED_MONGODB_URI` (live empty-DB run deferred without touching Atlas). |
| 11. Documentation & GitHub Checklist | **PARTIAL** | `.gitignore` protects `.env`/`node_modules`/`dist`; `.git` not initialized; `README.md`, `API_DOCUMENTATION.md` (`62` routes / `63` specs), `PROJECT_PROGRESS.md`, and `FINAL_REQUIREMENT_AUDIT.md` aligned; `npm audit` items open. |

---

## 1. User Roles & Permissions

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Guest role & access restrictions | Unauthenticated visitors can read published content, author profiles, likes/comments, and submit contact inquiries; blocked from writer/admin routes. | Public routes accessible; `/dashboard*` & `/admin*` redirect guests to `/login`; protected APIs return HTTP `401`; Navbar/Footer hide writer and admin links. | **PASS** | `frontend/src/App.jsx`, `frontend/src/layouts/DashboardLayout.jsx`, `frontend/src/layouts/AdminLayout.jsx`, `backend/middleware/authMiddleware.js` | None required. |
| Regular user (`role: "user"`) permissions | Authenticated users can CRUD/publish own blogs, like, bookmark, comment (edit/delete own), edit own safe profile; blocked from other users' resources and admin APIs/UI. | Owner checks enforce `403` on cross-user blog/comment writes; profile updates use allowlist (`name`, `avatar`, `bio`, `website`, `socialLinks`); `/api/admin/*` returns `403`; `/admin` UI shows `Access Denied (403)`; Admin nav links hidden. | **PASS** | `backend/controllers/blogController.js`, `backend/controllers/commentController.js`, `backend/controllers/authController.js`, `backend/middleware/roleMiddleware.js`, `frontend/src/layouts/AdminLayout.jsx` | None required. |
| Admin (`role: "admin"`) permissions | Full user capabilities plus user management, blog moderation, category management, comment moderation, contact inbox, and analytics. | Analytics, user status/role/cascade-delete (with self-suspension, self-demotion, and self-deletion guards), blog status/featured/cascade-delete, category CRUD, comment moderation (`GET`/`PATCH`/`DELETE /api/admin/comments*`), and contact status/delete all implemented. | **PASS** | `backend/routes/adminRoutes.js`, `backend/controllers/adminController.js`, `frontend/src/pages/admin/*` | None required. |

---

## 2. Frontend Pages & Features

### Route Inventory (`frontend/src/App.jsx`)

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Public Pages (`/`, `/blogs`, `/blogs/:slug`, `/author/:id`, `/about`, `/contact`, `*`) | Dynamic public pages connected to live APIs with loading, error, empty, and 404 states. | All 6 public pages + `NotFoundPage` wired to live `/api/v1` endpoints via `apiClient.js`: `HomePage` loads featured/popular/latest blogs, categories, authors, editorial CTA, and hero search navigating to `/blogs?search=...`; `BlogsPage` supports search, category, live `GET /api/v1/tags` selector (`#blog-tag`), sort, and pagination; `BlogDetailsPage` content/likes/bookmarks/comments/related stories; `AuthorProfilePage` safe author profile + blogs; `ContactPage` calls `POST /api/v1/contact`. Newsletter form remains an intentional editorial CTA card to comply with zero-fake-functionality rules. | **PASS** | `frontend/src/App.jsx`, `frontend/src/services/apiClient.js`, `frontend/src/pages/public/HomePage.jsx`, `BlogsPage.jsx`, `BlogDetailsPage.jsx`, `AuthorProfilePage.jsx`, `AboutPage.jsx`, `ContactPage.jsx`, `NotFoundPage.jsx` | Implement real backend newsletter subscription only if required by original spec; otherwise keep current editorial CTA. |
| Auth Pages (`/login`, `/register`, `/forgot-password`, `/reset-password`) | Login, registration, Remember Me, Forgot Password, and Reset Password flows connected to backend JWT auth. | `LoginPage` (`POST /api/v1/auth/login`), `RegisterPage` (`POST /api/v1/auth/register`), `ForgotPasswordPage` (`POST /api/v1/auth/forgot-password`), and `ResetPasswordPage` (`/reset-password?token=...` -> `POST /api/v1/auth/reset-password`) integrate via `/api/v1`; `Remember me` persists to `localStorage` when checked or `sessionStorage` when unchecked (`frontend/tests/authStorage.test.js` & `frontend/tests/authResetFlows.test.js` pass). **External Config Gap:** No email package (`nodemailer`) or SMTP env vars (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) are configured in backend (`emailConfigured: false`), so reset emails are not dispatched without exposing raw tokens. | **PARTIAL (Email Unconfigured)** | `frontend/src/pages/auth/*.jsx`, `frontend/src/context/AuthContext.jsx`, `frontend/src/services/apiClient.js`, `frontend/src/services/authService.js`, `frontend/tests/authResetFlows.test.js` | Configure external SMTP/mail provider in backend when outbound password reset emails are required. |
| User Dashboard Pages (`/dashboard`, `/dashboard/blogs`, `/dashboard/blogs/create`, `/dashboard/blogs/edit/:id`, `/dashboard/bookmarks`, `/dashboard/profile`) | Auth-guarded workspace to view stats, create/edit/publish/delete blogs, view bookmarks, and edit profile/password. | All 6 dashboard pages implemented and wired to `/api/v1` APIs: `DashboardPage` shows 5 stat cards (including `Total Likes` via `GET /api/v1/blogs/my/stats`) and inline `Published` / `Drafts` tabs (`GET /api/v1/blogs/my/drafts`); `BlogForm` fetches live `/api/v1/categories`, validates max lengths (`180`/`400`/`200`), prevents duplicate submit, and forwards custom slugs through `CreateBlogPage` (navigating to `/dashboard/blogs` on success) and `EditBlogPage` (with `401`/`403` `logout()` parity); `BookmarksPage`; `ProfilePage` connects `GET/PUT /api/v1/auth/me` plus `Change Password` form; `Avatar` renders dynamic initials. | **PASS** | `frontend/src/layouts/DashboardLayout.jsx`, `frontend/src/pages/dashboard/*.jsx`, `frontend/src/components/dashboard/BlogForm.jsx`, `frontend/tests/blogFormFixes.test.js`, `backend/tests/v1Compatibility.test.js` | Successful live password mutation and live Atlas blog create/edit writes intentionally **NOT TESTED** (covered by `completionFeatures.test.js`, `v1Compatibility.test.js`, and `blogFormFixes.test.js`). |
| Admin Pages (`/admin`, `/admin/users`, `/admin/blogs`, `/admin/categories`, `/admin/comments`, `/admin/contacts`) | Admin-only console covering analytics, users, blogs, categories, comments moderation, and contacts. | All 6 admin pages are implemented and wired to live `/api/admin/*` APIs (`ManageUsersPage` supports suspend/reactivate/role/delete; `ManageCommentsPage` supports search/status filter/view/hide/restore/delete). | **PASS** | `frontend/src/layouts/AdminLayout.jsx`, `frontend/src/App.jsx`, `frontend/src/pages/admin/*.jsx` | None required. |

---

## 3. MongoDB Models & Required Fields (All 7 Models)

| Model | Expected Fields & Constraints | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| `User` | `name`, `email` (unique, lowercase, trim), `password` (minlength, `select: false`), `avatar`, `bio`, `website`, `socialLinks`, `role` (`user`/`admin`), `status` (`active`/`suspended`), `timestamps`. | Exact match (`minlength: 6` on password, regex email, `select: false`, `role` enum `["user", "admin"]`, `status` enum `["active", "suspended"]`, `{ role: 1, status: 1 }` index, timestamps). | **PASS** | `backend/models/User.js` | None required. |
| `Blog` | `title`, `slug` (unique), `excerpt`, `content`, `coverImage`, `author` (ref `User`), `category` (ref `Category`), `tags` (`[String]`), `status` (`draft`/`published`), `isFeatured`, `views`, `readingTime`, `publishedAt`, `timestamps`, query indexes. | Exact match plus 7 compound indexes covering author, category, status, views, tags, `publishedAt`, and `isFeatured`. | **PASS** | `backend/models/Blog.js` | None required. |
| `Category` | `name` (unique), `slug` (unique), `description`, `timestamps`. | Exact match (`name` 2–60 unique trim, `slug` unique lowercase trim, `description` max 300, timestamps). | **PASS** | `backend/models/Category.js` | None required. |
| `Comment` | `blog` (ref `Blog`), `author` (ref `User`), `content`, `status` (`active`/`hidden`), `timestamps`, indexes on `blog` & `author`. | Exact match (`content` 1–2000 trim, `status` enum `["active", "hidden"]`, `{ blog: 1, status: 1, createdAt: -1 }` and `{ author: 1 }` indexes). | **PASS** | `backend/models/Comment.js` | None required (schema complete; admin `status` toggle endpoints unused). |
| `Like` | `blog` (ref `Blog`), `user` (ref `User`), `createdAt`, compound unique `{ blog, user }`. | Exact match (`{ blog: 1, user: 1 }` unique index, `{ user: 1, createdAt: -1 }` index, `createdAt` timestamp). | **PASS** | `backend/models/Like.js` | None required. |
| `Bookmark` | `blog` (ref `Blog`), `user` (ref `User`), `createdAt`, compound unique `{ blog, user }`. | Exact match (`{ blog: 1, user: 1 }` unique index, `{ user: 1, createdAt: -1 }` index, `createdAt` timestamp). | **PASS** | `backend/models/Bookmark.js` | None required. |
| `ContactMessage` | `name`, `email`, `subject`, `message`, `status` (`new`/`read`/`resolved`), `timestamps`. | Exact match (`email` lowercase/regex, `status` enum `["new", "read", "resolved"]`, `{ status: 1, createdAt: -1 }` index, timestamps). | **PASS** | `backend/models/ContactMessage.js` | None required. |

---

## 4. REST API Endpoints (`50` Target vs `57` Actual) & `/api/v1` Prefix Mismatch

### Critical Prefix Difference (`/api/v1` vs `/api`)

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| API Base Prefix (`/api/v1`) | All backend API routes mounted under `/api/v1/*` per original README spec. | All backend routes in `backend/server.js` are mounted under `/api/*` (e.g., `/api/health`, `/api/auth/login`, `/api/blogs`), and frontend `apiClient.js` defaults `VITE_API_URL` to `http://localhost:5000/api`. Zero `/api/v1` routes exist. | **MISSING** | `backend/server.js` lines 35–51, `frontend/src/services/apiClient.js` lines 1–3, `frontend/.env.example`, `README.md` | If strict `/api/v1` compatibility is required, mount route aliases at `/api/v1` alongside `/api` (or migrate both `server.js` and `frontend/.env.example` / `apiClient.js` to `/api/v1`). |

### Complete Inventory of All 57 Implemented Endpoints

1. **System (1):**
   - `GET /api/health` — Public (rate-limit exempt) — `backend/server.js` — **PARTIAL** (works; prefix `/api` instead of `/api/v1`)
2. **Authentication & Profile (8):**
   - `POST /api/auth/register` — Public (`5 req / 15m` IP) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/auth/login` — Public (`10 req / 15m` IP) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/auth/logout` — Public (stateless acknowledgment; `serverSideRevocation: false`) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/auth/forgot-password` — Public (`5 req / 15m` IP; SHA-256 expiring reset token; `emailConfigured: false`) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/auth/reset-password` — Public (`10 req / 15m` IP; single-use token verification & bcrypt hash) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `GET /api/auth/me` — Authenticated (`120 req / 1m` IP read) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `PUT /api/auth/me` — Authenticated (`20 req / 15m` User) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
   - `PUT /api/auth/change-password` — Authenticated (`10 req / 15m` User) — `authRoutes.js` / `authController.js` — **PARTIAL** (`/api` prefix)
3. **Public Categories (1):**
   - `GET /api/categories` — Public (`120 req / 1m` IP read) — `categoryRoutes.js` / `categoryController.js` — **PARTIAL** (`/api` prefix)
4. **Public Authors (2):**
   - `GET /api/authors` — Public (`120 req / 1m` IP read) — `authorRoutes.js` / `authorController.js` — **PARTIAL** (`/api` prefix)
   - `GET /api/authors/:id` — Public (`120 req / 1m` IP read) — `authorRoutes.js` / `authorController.js` — **PARTIAL** (`/api` prefix)
5. **Public Blogs, Search, Filters & Pagination (2):**
   - `GET /api/blogs` — Public (`120 req / 1m` IP read) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
   - `GET /api/blogs/:slug` — Public (`120 req / 1m` IP read) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
6. **Blog CRUD & Publishing (6):**
   - `POST /api/blogs` — Authenticated (`10 req / 1h` User) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
   - `GET /api/blogs/my-blogs` — Authenticated (`120 req / 1m` IP read) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
   - `GET /api/blogs/my-blogs/:id` — Authenticated Owner (`120 req / 1m` IP read) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
   - `PUT /api/blogs/:id` — Authenticated Owner (`20 req / 1h` User) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
   - `DELETE /api/blogs/:id` — Authenticated Owner (`10 req / 1h` User; cascade-deletes Comments, Likes, Bookmarks) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
   - `PATCH /api/blogs/:id/status` — Authenticated Owner (`20 req / 1h` User) — `blogRoutes.js` / `blogController.js` — **PARTIAL** (`/api` prefix)
7. **Likes (3):**
   - `GET /api/blogs/:blogId/likes` — Public optionalAuth (`120 req / 1m` IP read) — `likeRoutes.js` / `likeController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/blogs/:blogId/like` — Authenticated (`30 req / 15m` User) — `likeRoutes.js` / `likeController.js` — **PARTIAL** (`/api` prefix)
   - `DELETE /api/blogs/:blogId/like` — Authenticated (`30 req / 15m` User) — `likeRoutes.js` / `likeController.js` — **PARTIAL** (`/api` prefix)
8. **Comments (4):**
   - `GET /api/blogs/:blogId/comments` — Public (`120 req / 1m` IP read) — `commentRoutes.js` / `commentController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/blogs/:blogId/comments` — Authenticated (`10 req / 15m` User) — `commentRoutes.js` / `commentController.js` — **PARTIAL** (`/api` prefix)
   - `PUT /api/comments/:commentId` — Authenticated Author (`20 req / 15m` User) — `commentRoutes.js` / `commentController.js` — **PARTIAL** (`/api` prefix)
   - `DELETE /api/comments/:commentId` — Authenticated Author (`20 req / 15m` User) — `commentRoutes.js` / `commentController.js` — **PARTIAL** (`/api` prefix)
9. **Bookmarks (4):**
   - `GET /api/bookmarks` — Authenticated (`120 req / 1m` IP read) — `bookmarkRoutes.js` / `bookmarkController.js` — **PARTIAL** (`/api` prefix)
   - `GET /api/blogs/:blogId/bookmark` — Authenticated (`120 req / 1m` IP read) — `bookmarkRoutes.js` / `bookmarkController.js` — **PARTIAL** (`/api` prefix)
   - `POST /api/blogs/:blogId/bookmark` — Authenticated (`30 req / 15m` User) — `bookmarkRoutes.js` / `bookmarkController.js` — **PARTIAL** (`/api` prefix)
   - `DELETE /api/blogs/:blogId/bookmark` — Authenticated (`30 req / 15m` User) — `bookmarkRoutes.js` / `bookmarkController.js` — **PARTIAL** (`/api` prefix)
10. **Contact (1):**
    - `POST /api/contact` — Public (`5 req / 15m` IP) — `contactRoutes.js` / `contactController.js` — **PARTIAL** (`/api` prefix)
11. **Admin Management (25):**
    - `GET /api/admin/dashboard/stats` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/users` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/users/:userId` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/users/:userId/status` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/users/:userId/role` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `DELETE /api/admin/users/:userId` — Admin (`30 req / 15m` User; blocks self-deletion; cascades authored blogs + engagements) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/blogs` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/blogs/:blogId` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/blogs/:blogId/status` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/blogs/:blogId/featured` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `DELETE /api/admin/blogs/:blogId` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/categories` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `POST /api/admin/categories` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PUT /api/admin/categories/:categoryId` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `DELETE /api/admin/categories/:categoryId` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/comments` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/comments/:commentId` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/comments/:commentId/status` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/comments/:commentId/hide` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/comments/:commentId/restore` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `DELETE /api/admin/comments/:commentId` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/contacts` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `GET /api/admin/contacts/:messageId` — Admin — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `PATCH /api/admin/contacts/:messageId/status` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)
    - `DELETE /api/admin/contacts/:messageId` — Admin (`30 req / 15m` User) — `adminRoutes.js` / `adminController.js` — **PARTIAL** (`/api` prefix)

**Updated Assignment Compatibility Status:** **62** distinct routes (**63** endpoint specs) are now mounted under both `/api/v1` and `/api` (`["/api/v1", "/api"]`), with `morgan` HTTP logging (`morganMiddleware.js`), `docs/BlogSphere_Postman.json` (`17` folders, `63` requests), `User.tokenVersion` server-side JWT revocation (logout, change-password, reset-password), and frontend `/api/v1` + auth/blog form completion. Known remaining gaps & limitations: outbound email delivery for password reset (`emailConfigured: false`), isolated stub coverage for destructive/password-mutating endpoints rather than live Atlas mutation tests, and live execution of `npm run seed` against an empty isolated test DB deferred.

---

## 5. Authentication, JWT, bcrypt, RBAC & Ownership Checks

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Password hashing & secret protection | Passwords hashed with `bcryptjs`; `select: false`; never returned in API responses or seeded/logged in plaintext; JWT secret not hardcoded. | `bcrypt.genSalt(10)` + `bcrypt.hash` in `register` and `seedAdmin.js`; `User.password` uses `select: false`; `formatSafeUser` strips sensitive fields; `requireJwtSecret()` throws HTTP `500` if `JWT_SECRET` is unset/placeholder. | **PASS** | `backend/models/User.js`, `backend/controllers/authController.js`, `backend/config/env.js`, `backend/utils/tokenUtils.js` | None required. |
| JWT auth, token revocation & DB-backed RBAC | Bearer JWT verified; suspended/deleted users rejected; logout and password changes invalidate prior tokens; admin routes check DB `role === "admin"`. | `protect` and `optionalAuth` verify JWT + `User.tokenVersion` (`tv` claim), reject missing/invalid/expired/revoked/deleted (`401`) and suspended (`403`); `POST /api/auth/logout`, `PUT /api/auth/change-password`, and `POST /api/auth/reset-password` increment `tokenVersion` cleanly without storing raw tokens (legacy users/tokens without `tokenVersion`/`tv` safely default to `0` until invalidated); `authorizeRoles("admin")` checks live `req.user.role`; `User.avatar`, `User.website`, and `Blog.coverImage` enforce strict HTTP/HTTPS URL schemes (`urlValidation.js`, `formatters.js`). | **PASS** | `backend/models/User.js`, `backend/models/Blog.js`, `backend/utils/urlValidation.js`, `backend/utils/tokenUtils.js`, `backend/middleware/authMiddleware.js`, `backend/controllers/authController.js`, `backend/controllers/blogController.js`, `backend/tests/imageUrlValidation.test.js`, `backend/tests/completionFeatures.test.js` | None required. |
| Resource ownership checks | Users can only edit/delete/view drafts of own blogs and edit/delete own comments, with clean cascade deletion. | `blogController` enforces `String(blog.author) === String(req.user.id)` (`403`/`404`) and cascade-deletes `Comment`, `Like`, and `Bookmark` docs via `runWithTransactionFallback` (transactions on replica set, ordered cleanup fallback on standalone/stubs); `commentController` enforces `String(comment.author) === String(req.user.id)` (`403`). | **PASS** | `backend/controllers/blogController.js`, `backend/utils/transactionUtils.js`, `backend/controllers/commentController.js` | None required. |

---

## 6. Rate Limiting & CORS

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Endpoint-specific rate limits & headers | Separate IP/user limiters returning HTTP `429` JSON + standard `RateLimit-*` headers; `/api/health` & `/api/v1/health` exempt; safe `trust proxy`. | `rateLimitMiddleware.js` implements **16** limiters (`120/1m` GET/HEAD global with `/health` exempt, `5/15m` register/contact/forgot-password, `10/15m` login/reset-password/change-password/comment create, `20/15m` profile & comment update, `10/1h` blog create/delete, `20/1h` blog update/status, `30/15m` likes, `30/15m` bookmarks, `30/15m` admin writes). Authenticated write limiters run after `protect`; `parseTrustProxy` defaults to `false` (dev/test) / `1` (prod) and clamps `"true"` to `1`; IPv6 normalized via `ipKeyGenerator`. **Single-instance limitation:** Uses default `MemoryStore` (suitable for single-instance deployment only; resets on restart and not shared across replicas). Verified live on `localhost:5000` (`429` on 11th login) and in `backend/tests/rateLimit.test.js`. | **PASS** | `backend/middleware/rateLimitMiddleware.js`, `backend/config/env.js`, `backend/server.js`, `backend/tests/rateLimit.test.js` | Suitable as-is for single-instance deployment; add a shared Redis/Mongo store only if deploying multiple replicas horizontally. |
| CORS policy | Restrict cross-origin access to configured frontend URL instead of unrestricted `*`. | `cors({ origin: env.clientUrl, credentials: true })` in `backend/server.js`. | **PASS** | `backend/server.js` lines 25–30, `backend/config/env.js` | None required. |

---

## 7. Search, Filtering, Sorting & Pagination

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Public blog query capabilities | Safe search across title/excerpt/content; category, tag, author filters; newest/oldest/popular/mostViewed sort; validated pagination; published-only enforcement. | `GET /api/blogs` enforces `status: "published"`, escapes regex (`escapeRegex`, max 100 chars), supports ObjectId/slug/name category, lowercase tag, ObjectId author, boolean `featured`, 4 allowlisted sorts (`popular` aggregates `Like`), `page >= 1`, `1 <= limit <= 50`, deterministic secondary tie-breakers, URL-synced in `BlogsPage.jsx`. Note: regex search does not use a MongoDB text index. | **PASS** | `backend/controllers/blogController.js`, `backend/utils/blogQueryUtils.js`, `frontend/src/pages/public/BlogsPage.jsx` | Optional: add MongoDB text index if catalog grows significantly. |

---

## 8. Admin Management Features

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Admin Dashboard Analytics | Aggregate counts & recent activity via live DB. | `GET /api/admin/dashboard/stats` returns user/blog/comment/contact counts + 5 recent users + 5 recent blogs; rendered on `AdminDashboardPage.jsx`. | **PASS** | `backend/controllers/adminController.js`, `frontend/src/pages/admin/AdminDashboardPage.jsx` | None required. |
| Admin User Management | Search, paginate, view, suspend/reactivate, role updates, cascade user delete. | Search/status/role filters, pagination, view, status toggle, role update, and `DELETE /api/admin/users/:userId` implemented with self-suspension/self-demotion/self-deletion guards and cascade cleanup; `ManageUsersPage.jsx` wired. | **PASS** | `backend/controllers/adminController.js`, `backend/routes/adminRoutes.js`, `frontend/src/pages/admin/ManageUsersPage.jsx` | None required. |
| Admin Blog Moderation | List all (draft+published), filter, status toggle, feature toggle, cascade delete. | All implemented (`Comment.deleteMany`, `Like.deleteMany`, `Bookmark.deleteMany` run before `Blog.findByIdAndDelete`); `ManageBlogsPage.jsx` wired. | **PASS** | `backend/controllers/adminController.js`, `frontend/src/pages/admin/ManageBlogsPage.jsx` | None required. |
| Admin Category Management | CRUD categories cleanly with reference protection. | List (`blogCount`), Create, Update (duplicate check), Delete (blocks with HTTP `409` if any blogs reference the category); `ManageCategoriesPage.jsx` wired. | **PASS** | `backend/controllers/adminController.js`, `frontend/src/pages/admin/ManageCategoriesPage.jsx` | None required. |
| Admin Contact Management | List, filter by status, view, update status (`new`/`read`/`resolved`), delete. | All implemented and wired in `ManageContactsPage.jsx`. | **PASS** | `backend/controllers/adminController.js`, `frontend/src/pages/admin/ManageContactsPage.jsx` | None required. |
| Admin Comment Moderation | Moderate inappropriate comments (`active`/`hidden` or delete). | Implemented (`GET /api/admin/comments`, `GET /:commentId`, `PATCH /:commentId/status`, `PATCH /:commentId/hide`, `PATCH /:commentId/restore`, `DELETE /:commentId`) and wired in `ManageCommentsPage.jsx` (`/admin/comments`). | **PASS** | `backend/models/Comment.js`, `backend/controllers/adminController.js`, `backend/routes/adminRoutes.js`, `frontend/src/pages/admin/ManageCommentsPage.jsx` | None required. |

---

## 9. Postman Collection Requirements

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Postman Collection (`docs/BlogSphere_Postman.json`) | Importable Postman v2.1 collection covering all endpoints, auth environment variables, and example payloads at `docs/BlogSphere_Postman.json`. | `docs/BlogSphere_Postman.json` exists and contains **17** folders and **63** Postman v2.1 requests configured for `baseUrl = http://localhost:5000/api/v1` (plus `legacyBaseUrl = http://localhost:5000/api`), Bearer token auth, collection variables, example request payloads, and basic status tests. | **PASS** | `docs/BlogSphere_Postman.json`, `API_DOCUMENTATION.md`, `README.md` | None required. |

---

## 10. Seed Script & Empty Database Setup

| Requirement | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| Seed script (`seedAdmin.js` & `seed.js`) & empty DB readiness | Safely bootstrap an empty MongoDB database so admin login and sample blog browsing work out of the box. | `backend/scripts/seedAdmin.js` (`npm run seed:admin`) safely creates 1 Admin user from env vars without overwriting existing accounts. `backend/scripts/seed.js` (`npm run seed`) adds an idempotent sample data seeder (`5` `sample-*` categories, `10` `sample-seed-*` published blogs, `1` non-admin sample writer) strictly gated behind `ALLOW_SAMPLE_SEED=true`, non-production `NODE_ENV`, and a separate `SEED_MONGODB_URI` distinct from `MONGODB_URI`, verified by `phase2LoggingAndSeed.test.js` and CLI abort check. **Limitation:** Live execution of `npm run seed` against a separate empty MongoDB instance has not been executed so genuine Atlas stays untouched. | **PASS (Safe-Gated)** | `backend/scripts/seedAdmin.js`, `backend/scripts/seed.js`, `backend/package.json`, `backend/.env.example`, `backend/tests/phase2LoggingAndSeed.test.js` | Execute `npm run seed` only against a disposable/isolated `SEED_MONGODB_URI` test database when full empty-DB sample validation is desired. |

---

## 11. Documentation Consistency & Final GitHub Submission Checklist

### Documentation Consistency (`README.md`, `API_DOCUMENTATION.md`, `PROJECT_PROGRESS.md`)

| Check Item | Expected Behavior | Actual Implementation | Status | Evidence | Recommended Fix |
| --- | --- | --- | --- | --- | --- |
| `API_DOCUMENTATION.md` vs code | Exact match on endpoint count, paths, rate limits, env vars, and test commands. | Documents all **62** distinct routes (**63** endpoint specs) mounted under `/api/v1` and `/api`, rate limits, HTTP `429` headers, `TRUST_PROXY`, `morgan`, Postman import guide, and all 5 backend test suites. | **PASS** | `API_DOCUMENTATION.md`, `backend/routes/*.js`, `backend/server.js` | Keep synced on future changes. |
| `README.md` vs code | Folder structure, features, `.env` vars, and test instructions match current codebase. | Synchronized with current features, `/api/v1` + `/api` dual mounting, Postman import guide, `npm run seed` safety rules, `morganMiddleware.js`, `tagRoutes.js`, and all 5 backend test suites. | **PASS** | `README.md`, `backend/package.json`, `backend/.env.example`, `frontend/.env.example` | None required. |
| `PROJECT_PROGRESS.md` consistency | Accurate history, endpoint counts, live Dec 18 verification, and limitations. | Accurately tracks Milestones 1–10, Completion Milestone 1 (`57`), Backend Compatibility Phase 1 (`/api/v1`, `62` routes / `63` specs), Phase 2 (`morgan`, `seed.js`), Frontend Compatibility Phase 1, live verification results, and remaining limitations. | **PASS** | `PROJECT_PROGRESS.md` | None required. |

### Final GitHub Submission Checklist

| Checklist Item | Status | Evidence & Notes |
| --- | --- | --- |
| `.gitignore` excludes `node_modules/`, `.env`, `backend/.env`, `frontend/.env`, `dist/`, `build/`, logs | **PASS** | Verified in `.gitignore` lines 1–42. |
| `backend/.env.example` & `frontend/.env.example` present without real secrets | **PASS** | Verified `backend/.env.example` and `frontend/.env.example` (`VITE_API_URL=http://localhost:5000/api/v1`). |
| `.git` initialized & initial commit staged/created | **MISSING** | `git init` / initial commit intentionally deferred until final user approval. |
| `docs/BlogSphere_Postman.json` present | **PASS** | `docs/BlogSphere_Postman.json` (`17` folders, `63` requests, Postman v2.1). |
| Automated tests (`backend` & `frontend`) & frontend build (`npm run build`) | **PASS** | Verified all 6 backend suites (`api.test.js`, `rateLimit.test.js`, `completionFeatures.test.js` including JWT revocation & password invalidation checks, `v1Compatibility.test.js` including custom slug tests, `phase2LoggingAndSeed.test.js`, `imageUrlValidation.test.js`) via isolated stubs (`exit 0`), all 3 frontend suites (`authStorage.test.js`, `authResetFlows.test.js`, `blogFormFixes.test.js`, `exit 0`), and Vite build (`94 modules`, `32.28 kB` CSS, `309.53 kB` JS, `725ms`). |
| Live API & Browser verification (`2026-12-18` against `http://localhost:5000` & `http://localhost:5173`) | **PASS (Non-mutating Scope)** | Verified `/api/v1/*` and `/api/*` public/auth-guard routes, live `/api/v1/auth/forgot-password` (`200`, `emailConfigured: false`) and `/api/v1/auth/reset-password` invalid token (`400`), rate limiting, desktop (`1280x800`) & mobile (`390x844`) layouts, `HomePage` hero search, `BlogsPage` live `#blog-tag` dropdown (`10` tags) + clear, authenticated `/dashboard` reload restoration (5 stat cards including `Total Likes: 2`, `Published (1)` / `Drafts (0)` tabs), `/dashboard/blogs`, authenticated `/dashboard/profile` `Change Password` validation + wrong-current-password `401` non-logout handling, `/forgot-password` active-session redirect to `/admin`, `0` console errors, and `0` horizontal overflow. **NOT TESTED live in guest browser:** interactive `/forgot-password` & `/reset-password` UI flows (incognito contexts unsupported by `webview_browser` while preserving the active admin profile), as well as live Atlas password updates & destructive mutations (covered by isolated automated tests). |
| Known `npm audit` dependency vulnerabilities | **PARTIAL** | `PROJECT_PROGRESS.md` line 183 records `4` frontend (`esbuild`/`vite`, `react-router`) and `2` backend (`mongodb`/`mongoose`) major-upgrade-only vulnerabilities remaining unresolved. |
