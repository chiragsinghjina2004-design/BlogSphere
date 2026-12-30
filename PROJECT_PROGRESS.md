# BlogSphere Project Progress

### Project Information

- **Name:** BlogSphere
- **Type:** Full Stack Blogging Platform
- **Frontend:** React 18 + Vite
- **Backend:** Node.js + Express.js
- **Database:** MongoDB + Mongoose

### Development Milestones

1. **Project Initialization and Setup** — Completed
2. **Frontend UI Development** — Completed
3. **Backend Architecture and Database** — Completed
4. **Authentication and Authorization** — Completed
5. **Blog CRUD Operations** — Completed
6. **Likes, Comments and Bookmarks** — Completed
7. **Search, Filters and Pagination** — Completed
8. **Admin Dashboard** — Completed
9. **API Testing** — Completed
10. **Final Testing and Submission** — Completed (Ready with documented limitations)

---

### Milestone Tracking Log

#### Completed Work

- **Milestone 1 (Project Initialization and Setup):**
  - Created `frontend/`, `backend/`, `.gitignore`, `README.md`, and `PROJECT_PROGRESS.md`, and verified React 18 + Vite and Express + `/api/health`.

- **Milestone 2 (Frontend UI Development):**
  - Implemented the light editorial design system, 3 layouts (`MainLayout`, `DashboardLayout`, `AdminLayout`), 18 reusable components, 19 pages (plus 404), sample data (`mockData.js`), and local SVG assets. Verified desktop/mobile layouts and production build.

- **Milestone 3 (Backend Architecture and Database):**
  - Created `config/env.js`, `config/db.js`, `middleware/notFoundMiddleware.js`, `middleware/errorMiddleware.js`, `server.js`, and 7 Mongoose models (`User`, `Blog`, `Category`, `Comment`, `Like`, `Bookmark`, `ContactMessage`).

- **Milestone 4 (Authentication and Authorization):**
  - Installed `bcryptjs`, `jsonwebtoken`, `express-rate-limit` and implemented `/api/auth/register`, `/api/auth/login`, `/api/auth/me` (`GET`/`PUT`), `protect`, `authorizeRoles`, and auth rate limiting.

- **Milestone 5 (Blog CRUD Operations):**
  - Implemented `slugUtils.js`, `blogController.js`, `blogRoutes.js` (`/api/blogs`), `apiClient.js`, `blogService.js`, and compatible frontend CRUD page integrations with sample fallbacks.

- **Milestone 6 (Likes, Comments and Bookmarks):**
  - Implemented `likeController.js`, `commentController.js`, `bookmarkController.js`, their routes, `optionalAuth`, `blogHelpers.js`, `engagementService.js`, and frontend engagement integrations.

- **Milestone 7 (Search, Filters and Pagination):**
  - Implemented `blogQueryUtils.js`, Blog compound indexes, search/filter/sort/pagination on `GET /api/blogs`, and debounced URL-synced frontend `BlogsPage.jsx` integration.

- **Milestone 8 (Admin Dashboard):**
  - Implemented `adminController.js`, `adminRoutes.js` (`/api/admin/*`), `scripts/seedAdmin.js`, `adminService.js`, and integrated `/admin`, `/admin/users`, `/admin/blogs`, `/admin/categories`, and `/admin/contacts`.

- **Milestone 9 (API Testing and Verification):**
  - **API Inventory & Coverage:** Documented all 43 implemented endpoints across System (1), Authentication & Profile (4), Public Blogs/Search/Filters/Pagination (2), Blog CRUD (6), Likes (3), Comments (4), Bookmarks (4), Public Contact (1), and Admin Dashboard/Moderation (18), with 0 duplicates. Identified and documented intentionally deferred/omitted endpoints vs. a generic 50-endpoint target (e.g., public categories/authors endpoints, destructive user delete, password reset/logout, and newsletter endpoint).
  - **Missing Public Contact API Implemented:**
    - Added `backend/controllers/contactController.js`, `backend/routes/contactRoutes.js`, and `contactRateLimiter` (`10` req / `15` min) in `backend/middleware/rateLimitMiddleware.js`, mounted at `POST /api/contact` in `backend/server.js`.
    - Validates `name` (2–100), `email` (normalized lowercase), `subject` (3–180), `message` (10–3000); enforces `status: "new"` regardless of client input; handles DB errors safely without exposing connection strings.
    - Integrated `frontend/src/services/contactService.js` with `frontend/src/pages/public/ContactPage.jsx` (loading state, duplicate-submission prevention, real API error handling).
  - **Bugs Fixed:**
    - Hardened `backend/middleware/errorMiddleware.js` so unexpected 500 errors without explicit `statusCode` return `"Internal server error"` when `NODE_ENV=production` instead of leaking raw driver messages.
  - **Automated API Test Suite (`backend/tests/api.test.js`, `npm test`):**
    - Verified all modules via isolated in-memory Mongoose stubs (because `MONGODB_URI` is unconfigured): System/404/malformed JSON, Auth & Profile, Search/Filters/Sorting/Pagination, Blog CRUD & Publishing, Likes/Comments/Bookmarks, Public Contact API (including rate limit `429` & DB failure masking), and Admin APIs.
  - **API Documentation:** Created root [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md) with base URL, auth header format, all 43 endpoints, request/response schemas, query parameters, environment variables, and test execution instructions.
  - **Verification Results:**
    - `cd backend && npm test` passed cleanly (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED`).
    - All backend JS files passed `node -c` syntax checks.
    - Live server check (`node server.js`): `GET /api/health` returned `200`, invalid `POST /api/contact` returned `400`.
    - Frontend `npm run build` passed (`98 modules transformed`, built in `763ms`).
  - **Security Audit Findings (`npm audit`):**
    - **Existing (unchanged):** Frontend has 4 vulnerabilities (`esbuild`/`vite` moderate, `react-router`/`react-router-dom` high/critical); Backend has 2 critical vulnerabilities (`mongodb` driver via `mongoose`).
    - **New:** 0 new vulnerabilities introduced.

- **Milestone 10 (Final Testing and Submission):**
  - **Browser End-to-End & Responsive Verification:**
    - Verified all 20 frontend routes (`HTTP 200`, non-empty content, `0` console errors) at `1280x800`, and tested representative views across all 5 viewports (`1440x900`, `1280x800`, `768x1024`, `390x844`, `360x800`) with zero horizontal overflow (`344.8px <= 360px` on small mobile, `375.2px <= 390px` on mobile, `752.8px/768px <= 768px` on tablet, `1280px` on laptop, `1424.8px <= 1440px` on desktop) and working mobile nav/sidebar drawers.
    - Verified UI flows: `/blogs` search, category filter, `popular` sort, page 2 pagination, and Reset Filters (sample fallback); `/contact` validation and real backend error feedback; `/login` & `/register` password toggles and validation; `/admin/contacts` status tabs & View modal; `/admin/users` Suspend modal.
    - Clearly distinguished integration modes: `BlogsPage`, `BlogDetailsPage`, `ContactPage`, `CreateBlogPage`, `EditBlogPage`, `MyBlogsPage`, `BookmarksPage`, and all 5 Admin pages are integrated with backend APIs (`ContactPage` real error feedback verified against live backend; auth-gated pages fall back to preview mode when no `blogsphere_token` is present), while `LoginPage`, `RegisterPage`, `ProfilePage`, `DashboardPage`, `HomePage`, and `AuthorProfilePage` remain UI preview / sample-data pages.
  - **Bugs Discovered & Fixed in Final QA:**
    - Fixed invalid unescaped XML `&` in `frontend/src/assets/covers/cover-career.svg` (`CAREER &amp; GROWTH`) and `cover-backend.svg` (`DATA &amp; APIS`) that prevented `cover-career.svg` from rendering on `/blogs` page 2; re-verified all 9 cover images load cleanly (`366.40 x 206.10 px`).
    - Fixed ~20–22s Mongoose buffering timeout when running `server.js` without `MONGODB_URI` (`mongoose.set("bufferTimeoutMS", 50)` in `startServer()` when `!dbStatus.connected`, and mapped buffering timeout to HTTP `503` in `backend/middleware/errorMiddleware.js`); re-verified `/blogs` fallback in `430ms` and `/contact` error response in `1266ms`.
  - **Backend, Build & Security Verification:**
    - `cd backend && npm test` passed (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED`, isolated in-memory stubs).
    - `node -c` passed on all backend `.js` files; live `node server.js` returned `200` on `/api/health` and `503` on `/api/blogs` (without `MONGODB_URI`).
    - `cd frontend && npm run build` passed (`98 modules transformed`, built in `754ms`).
    - `npm audit` re-verified: Frontend `4` vulnerabilities (`2` moderate, `1` high, `1` critical); Backend `2` critical vulnerabilities (`mongodb` via `mongoose`); no `--force` applied.
  - **Documentation & Hygiene:** Updated `README.md` with full setup, MongoDB, admin bootstrap, testing, and build instructions; verified `API_DOCUMENTATION.md`, `.env.example` files, `.gitignore`, and clean directory hygiene (`0` `.env` or temp files).
  - **Final Submission Status:** **Ready with documented limitations** (updated below after Frontend Authentication Integration against live MongoDB Atlas).

### Post-Milestone 10 Follow-up — Profile & User Dashboard Integration

#### Completed Work
- **Frontend Authentication Integration (`LoginPage` & `RegisterPage`):**
  - Updated `frontend/src/services/apiClient.js`, created `frontend/src/services/authService.js`, `frontend/src/context/AuthContext.jsx` (`AuthProvider`), and `frontend/src/hooks/useAuth.js`, wrapped `<App />` in `frontend/src/main.jsx`, and connected `LoginPage.jsx`, `RegisterPage.jsx`, `Navbar.jsx`, and `Sidebar.jsx` with `blogsphere_token` JWT persistence, role-based redirects (`/admin` vs `/dashboard`), and logout.
- **Profile Page Integration (`ProfilePage.jsx`):**
  - Added `updateCurrentAuthProfile` in `frontend/src/services/authService.js` (`PUT /api/auth/me`) and `updateProfile` / `syncUser` in `frontend/src/context/AuthContext.jsx` so profile updates synchronize globally across `Navbar`, `Sidebar`, and dashboard pages.
  - Connected `frontend/src/pages/dashboard/ProfilePage.jsx` to `GET /api/auth/me` and `PUT /api/auth/me`: displays authenticated user's `name`, read-only `email`, `avatar` (with default fallback), `bio`, `website`, and `socialLinks` (`twitter`, `github`, `linkedin`), enforces matching validation, handles loading/empty/error/session-expired states, and preserves UI preview mode when signed out.
- **User Dashboard Integration (`DashboardPage.jsx`):**
  - Updated `normalizeApiBlog` in `frontend/src/services/blogService.js` to preserve `updatedAt`.
  - Connected `frontend/src/pages/dashboard/DashboardPage.jsx` to `useAuth()` and `fetchMyBlogs()` (`GET /api/blogs/my-blogs`): displays real welcome greeting, total/published/draft blog counts, total views, recent authored blog activity (linking to published articles or draft editor), loading/empty/error/session-expired states, and preview fallback when signed out.
- **Verification Results (Live MongoDB Atlas + Build + Backend Suite):**
  - **MongoDB Atlas Connection:** Verified live connection (`db: blogsphere`).
  - **Live Browser Verification (0 console errors across all flows, plus `390x844` mobile check with `0` horizontal overflow):**
    - Unauthenticated preview mode verified cleanly on `/dashboard` and `/dashboard/profile`.
    - Newly registered user (`QA Empty Author`) redirected to `/dashboard` with `0` total / `0` published / `0` draft / `0` views and `"No stories yet"` empty state; `/dashboard/profile` showed read-only email and empty-profile prompt.
    - Authenticated author (`QA Profile Writer`) on `/dashboard` displayed live counts (`Total Blogs: 2`, `Published Blogs: 1`, `Draft Blogs: 1`, `Total Views: 12`) and both real stories in `Recent Blog Activity`.
    - `/dashboard/profile` rejected invalid website (`not-a-url`), saved valid edits (`name`, `avatar`, `bio`, `website`, `twitter`, `github`, `linkedin`) via `PUT /api/auth/me`, updated `Sidebar` and `/dashboard` greeting immediately, and persisted all fields across page reload via `GET /api/auth/me`.
    - Temporary QA records (`2` users, `2` blogs, `1` category) were cleaned up from Atlas afterward.
  - **Frontend Production Build:** `npm run build` in `frontend/` passed (`vite v5.4.21`, `101 modules transformed`, `built in 786ms`).
  - **Backend Regression Suite:** `npm test` in `backend/` passed (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`, isolated in-memory stubs).

### Post-Milestone 10 E2E Testing & Bug Fixes — Completed

#### Completed & Verified Live Tests (MongoDB Atlas `db: blogsphere`)
- **Live API + MongoDB Atlas Persistence Script (`qa_api_live_verify.js`):** All 8 modules passed against live MongoDB Atlas (`db: blogsphere`) with direct Mongoose DB assertions:
  1. **Blog Likes:** Unauthenticated `401`, draft rejection `404`, `POST /like` (`201`, DB doc verified), duplicate `409`, `GET /likes` count, `DELETE /like` (`200`, DB doc deleted).
  2. **Comments:** Unauthenticated `401`, empty `400`, `POST` (`201`, DB doc verified), cross-user `PUT`/`DELETE` `403`, owner `PUT` (`200`, client `status` override ignored), owner `DELETE` (`200`, DB doc removed).
  3. **Bookmarks:** Unauthenticated `401`, draft `404`, `POST` (`201`, DB doc verified), duplicate `409`, `GET /api/bookmarks` retrieval, `DELETE` (`200`, DB doc deleted).
  4. **Public Search:** Title search, content-body search, draft exclusion (`status=draft` ignored on public search, draft slug `404`).
  5. **Filters:** Category (`Engineering`: 5), tag (`qafilter`: 3 published, draft excluded), author (`3`), invalid author ObjectId (`400`).
  6. **Sorting:** `newest`, `oldest`, `mostViewed` (`950` views), `popular` (`2` likes).
  7. **Pagination:** Page 1 (`9` of `11`, `totalPages: 2`, `hasNextPage: true`, `hasPrevPage: false`) and Page 2 (`2` of `11`, `hasNextPage: false`, `hasPrevPage: true`).
  8. **Contact API:** Validation (`400`), valid `POST /api/contact` (`201`, client `status: "resolved"` ignored -> `new`, normalized email persisted in Atlas).
- **Live Browser E2E Verification (`http://localhost:5173`, `0` console errors across both runs):**
  - Verified Pagination (page 1/2 navigation), Search (title, body keyword, draft exclusion), Tag (`?tag=qafilter`) & Author (`?author=...`) filters, Sorting (`newest`, `oldest`, `mostViewed`, `popular`), Draft URL protection (`404` EmptyState), Guest engagement restrictions, Likes add/persist/remove, Comments create/edit/delete + cross-user ownership isolation, Bookmarks add/persist/remove on `/dashboard/bookmarks`, and Contact form empty validation errors.
  - Resumed after MongoDB Atlas IP Access List update and verified:
    - **Contact Form Live Submission (`/contact`):** Submitted `"QA Browser Contact Resumed"` (`qa-browser-contact-resumed@example.com`), observed success banner `"Your message has been received. Thank you for reaching out."`, verified inputs cleared, and verified persisted ContactMessage document (`status: "new"`) in Atlas.
    - **Fix 3 (`/blogs` Live `CategoryList`):** Confirmed only live DB categories (`["All", "Engineering", "Technology"]`) appear after load, and clicking `Engineering` (`5` articles) / `Technology` (`6` articles) works with `0` error banners.
    - **Fix 2 (`/dashboard/bookmarks` Real Likes Count):** Bookmarked the `2`-like article and confirmed `/dashboard/bookmarks` rendered `"2 likes"` before and after full page reload; removing bookmark restored `"Your reading list is empty"`.
    - **Fix 4 (`Sidebar.jsx` Auth Hydration):** Confirmed Sidebar cleanly restored `"QA Author Alpha"` and `"Log out"` across reload without auth errors.
    - **Fix 1 (`errorMiddleware.js` Sanitization):** Directly verified `MongoServerSelectionError` containing an OpenSSL path returns HTTP `503` with safe message `"Database connection is not available. Please try again later."` (`leaksOpenSsl: false`).
- **QA Cleanup & Database Integrity Verification (`qa_cleanup.js`):**
  - Executed `qa_cleanup.js` using `qa_manifest.json` (`QA_CLEANUP_DONE: {"likes":2,"comments":0,"bookmarks":0,"blogs":12,"categories":2,"users":2,"contacts":2}`).
  - Verified Atlas post-cleanup counts (`POST_CLEANUP_COUNTS: {"users":1,"categories":0,"blogs":0,"comments":0,"likes":0,"bookmarks":0,"contactMessages":0}`), with the genuine admin account (`Chirag`, `role: "admin"`, `status: "active"`) preserved untouched.
- **Post-Cleanup Build & Regression Verification:**
  - `cd frontend && npm run build` passed (`vite v5.4.21`, `101 modules transformed`, `built in 747ms`).
  - `cd backend && npm test` passed (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`, isolated in-memory stubs).

#### Bugs Found & Code Fixes Applied
- **`backend/middleware/errorMiddleware.js`:** Normalized `MongoServerSelectionError`, `MongooseServerSelectionError`, `MongoNetworkError`, `MongoNetworkTimeoutError`, and `MongoTopologyClosedError` to HTTP `503` with safe user-facing message `"Database connection is not available. Please try again later."` instead of leaking raw OpenSSL C paths/alerts.
- **`backend/controllers/bookmarkController.js` (`getMyBookmarks`):** Enriched bookmarked blog records with real `likesCount` via `Like.aggregate` so `/dashboard/bookmarks` renders actual like counts.
- **`backend/controllers/blogController.js`, `frontend/src/services/blogService.js`, `frontend/src/pages/public/BlogsPage.jsx`:** Returned live DB `categories` from `GET /api/blogs` and rendered them in `<CategoryList>` on `/blogs` when connected to the API.
- **`frontend/src/components/dashboard/Sidebar.jsx`:** Used `isAuthLoading` from `useAuth()` to show `"Checking session..."` while `GET /api/auth/me` restores the session instead of flashing `"Log in"`.
- **Live Category Dropdown in BlogForm (`backend/controllers/categoryController.js`, `backend/routes/categoryRoutes.js`, `backend/server.js`, `frontend/src/services/blogService.js`, `frontend/src/components/dashboard/BlogForm.jsx`, `frontend/src/pages/dashboard/EditBlogPage.jsx`):**
  - Added public `GET /api/categories` endpoint returning sorted MongoDB categories (`_id`, `name`, `slug`, `description`), plus `fetchCategories()` in `blogService.js` and an assertion in `backend/tests/api.test.js`.
  - Updated `BlogForm.jsx` to fetch live categories from `/api/categories`, populate `<select>` with real Category ObjectIds and names (removing `SAMPLE_CATEGORIES`), and display loading, empty-DB, and error+retry states. Updated `EditBlogPage.jsx` to avoid `SAMPLE_CATEGORIES` fallback for API blogs.
  - Verified live on `/dashboard/blogs/create` and `/dashboard/blogs/edit/:id` (`0` console/network errors): dropdown showed the 4 real Atlas categories (`Artificial Intelligence`, `Programming`, `Technology`, `Web Development`), publishing `"Web Development"` stored its exact Category ObjectId (`6b23cfd9897c8a553076fa8c`) in MongoDB Atlas, Edit Blog preselected it cleanly, and temporary QA post/user were deleted afterward (`4` genuine categories preserved).
  - Re-verified `frontend` `npm run build` (`101 modules`, `866ms`) and `backend` `npm test` (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`).

#### Pending Work
- Integrate `HomePage.jsx` and `AuthorProfilePage.jsx` with live backend APIs (currently sample-data pages).

#### Files Created or Modified in Milestone 10 & Follow-ups
- `README.md`
- `API_DOCUMENTATION.md`
- `frontend/src/assets/covers/cover-career.svg`
- `frontend/src/assets/covers/cover-backend.svg`
- `backend/server.js`
- `backend/middleware/errorMiddleware.js`
- `backend/controllers/bookmarkController.js`
- `backend/controllers/blogController.js`
- `backend/controllers/categoryController.js`
- `backend/routes/categoryRoutes.js`
- `backend/tests/api.test.js`
- `frontend/src/services/apiClient.js`
- `frontend/src/services/authService.js`
- `frontend/src/services/blogService.js`
- `frontend/src/context/AuthContext.jsx`
- `frontend/src/hooks/useAuth.js`
- `frontend/src/main.jsx`
- `frontend/src/pages/auth/LoginPage.jsx`
- `frontend/src/pages/auth/RegisterPage.jsx`
- `frontend/src/components/common/Navbar.jsx`
- `frontend/src/components/dashboard/Sidebar.jsx`
- `frontend/src/components/dashboard/BlogForm.jsx`
- `frontend/src/pages/public/BlogsPage.jsx`
- `frontend/src/pages/dashboard/EditBlogPage.jsx`
- `frontend/src/pages/dashboard/ProfilePage.jsx`
- `frontend/src/pages/dashboard/DashboardPage.jsx`
- `PROJECT_PROGRESS.md`

#### Errors or Known Issues
- **Unresolved npm audit vulnerabilities:** 4 frontend (`esbuild`/`vite`, `react-router`/`react-router-dom`) and 2 backend (`mongodb`/`mongoose`) vulnerabilities remain because only breaking major-version upgrades are available.

#### Next Recommended Task
- Initialize Git cleanly (`git init`, verify `.gitignore` excludes `backend/.env`, `node_modules/`, and `frontend/dist/`) when ready to publish to GitHub.

---

### Final Project Status Review & Zero Dummy Data Integration

- **All 10 Milestones & Zero Dummy Data Integration Complete:**
  - Deleted `frontend/src/data/mockData.js` (`MOCKDATA_EXISTS: False`) and eliminated all runtime `SAMPLE_*`, `mockData`, fake author, fake stats, fake newsletter, and signed-out Dashboard/Admin preview fallbacks across every component, layout, and page.
  - Added `GET /api/authors` and `GET /api/authors/:id` (`backend/controllers/authorController.js`, `backend/routes/authorRoutes.js`, `frontend/src/services/authorService.js`), returning safe public author profiles (no email, password, or private fields), real stats (`publishedBlogsCount`, `totalViews`, `totalLikes`), and published blogs (`404` / `400` on missing/invalid authors).
  - Enhanced `GET /api/blogs` (`featured=true|false`) and `GET /api/categories` (`blogCount` from live published blogs), and wired `HomePage.jsx`, `BlogsPage.jsx`, `BlogDetailsPage.jsx` (live category/tag related stories excluding current blog), `AuthorProfilePage.jsx`, `DashboardLayout.jsx` (login redirect for guests), and `AdminLayout.jsx` (login redirect for guests, `403 Access Denied` for non-admin users) to live MongoDB Atlas APIs.
- **MongoDB Atlas Live Verification (`db: blogsphere`):**
  - Confirmed `DB_CONNECTED: true` (`users: 1`, `categories: 4`, `blogs: 1`, `comments: 1`, `likes: 1`, `bookmarks: 0`, `contactMessages: 0`) — temporary QA test user deleted (`TEMP_USER_DELETED: 1`) with genuine records untouched.
  - Verified live browser E2E (`0` console errors, `0` failed network requests): `HomePage` live sections + `"No featured articles yet"` EmptyState, `BlogsPage` live categories + empty category filter state, `BlogDetailsPage` `"No related articles yet"` EmptyState, `AuthorProfilePage` genuine author (`Chirag`) + nonexistent/invalid author `"Author not found"` state, signed-out `/dashboard*` & `/admin*` redirects to `/login`, non-admin `/admin` `403` guard, normal user empty dashboard states, and `390x844` mobile layout (`0` overflow).
- **Build, Regression & Documentation Sync:**
  - Frontend `npm run build` passed (`91 modules transformed`, `287.48 kB` bundle, `705ms`).
  - Backend `npm test` passed (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`, including `GET /api/authors`, `GET /api/authors/:id`, `GET /api/categories`, and `featured` filter assertions) and `node -c` syntax checks passed.
  - Updated `API_DOCUMENTATION.md` (`46` endpoints) and `README.md` folder structure to match the live codebase cleanly (`0` hardcoded secrets in tracked source/docs; `.gitignore` protects `backend/.env`).
- **Role-Based Navigation & Admin Panel Visibility Update:**
  - Updated `frontend/src/components/common/Navbar.jsx`, `frontend/src/components/common/Footer.jsx`, and `frontend/src/layouts/DashboardLayout.jsx`:
    - **Guests & Loading (`isAuthLoading` or unauthenticated):** Desktop Navbar, mobile drawer, and Footer show only public navigation (`Home`, `Blogs`, `About`, `Contact`, Discover links) and `Log in` / `Get started` — zero `/dashboard` or `/admin` links exposed.
    - **Normal Authenticated Users (`role: "user"`):** Navbar, Footer, and Dashboard Sidebar show Writer Dashboard links only (`Dashboard`, Workspace items) and hide all `/admin` / `Admin Console` links. Direct `/admin` access returns `Access Denied (403)`.
    - **Confirmed Admin (`role: "admin"`):** Desktop/mobile Navbar, Footer, and Writer Dashboard Quick Switch show `/admin` (`Admin` / `Admin Console`) only after `AuthContext` verifies `user.role === "admin"`.
  - Preserved all backend `authorizeRoles("admin")` protections and `/admin` route guards unchanged.
  - Verified live across Guest, Normal User, and Admin roles at `http://localhost:5173` (`0` console errors; temporary QA accounts deleted afterward: `QA_NAV_CLEANUP: {"deletedUsers":2,"users":1,"categories":4,"blogs":1}`), and re-verified `frontend` `npm run build` (`91 modules`, `288.21 kB`, `776ms`) and `backend` `npm test` (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`).
- **Home Hero Badge Removal:**
  - Removed `<span className="hero-badge">Editorial Publishing Platform</span>` from `frontend/src/pages/public/HomePage.jsx` and unused `.hero-badge` rules from `frontend/src/styles/pages.css`, keeping the hero heading, subtitle, and CTA buttons unchanged.
  - Verified desktop (`1280x800`) and mobile (`390x844`) layouts at `http://localhost:5173/` (`0` console errors, `0` failed requests, `0` horizontal overflow) and passed `frontend` `npm run build` (`91 modules`, `31.43 kB` CSS, `288.13 kB` JS, `1.48s`).
- **Dynamic Profile Avatar Initials Fix:**
  - Identified and removed leftover hardcoded SVG avatar assets (`frontend/src/assets/avatars/author-1.svg` through `author-4.svg`, which rendered `"AM"` / `"RS"` / `"EL"` / `"DK"`).
  - Added `getUserInitials(name, fallback = "U")` in `frontend/src/utils/formatters.js` (e.g., `"Chirag Singh Jina"` -> `"CSJ"`, `"Riya Verma"` -> `"RV"`, empty -> `"U"`) and created reusable `frontend/src/components/common/Avatar.jsx` with `.avatar-fallback` styles in `frontend/src/styles/components.css`.
  - Replaced all `defaultAvatar` imports across `authorService.js`, `blogService.js`, `engagementService.js`, `AuthorCard.jsx`, `BlogCard.jsx`, `FeaturedBlogCard.jsx`, `CommentCard.jsx`, `HomePage.jsx`, `BlogDetailsPage.jsx`, `AuthorProfilePage.jsx`, and `ProfilePage.jsx`, and added `<Avatar>` to `Navbar.jsx` and `Sidebar.jsx` (Writer Dashboard & Admin Panel).
  - Verified live across public pages, Admin (`"Chirag Singh Jina"` -> `"CSJ"`), and Normal User (`"Riya Verma"` -> `"RV"`) at `http://localhost:5173` (`0` occurrences of `"AM"`, `0` console errors, `0` failed network requests; temp QA users cleaned up: `QA_AVATAR_CLEANUP: {"deletedUsers":2,"remainingUsers":2,"remainingBlogs":2}`) and passed `frontend` `npm run build` (`91 modules`, `31.99 kB` CSS, `288.22 kB` JS, `684ms`).
- **API Rate Limiting Security Audit & Implementation:**
  - Configured safe Express `trust proxy` parsing (`parseTrustProxy` in `backend/config/env.js`, wired via `app.set("trust proxy", env.trustProxy)` in `backend/server.js`, and documented `TRUST_PROXY=` in `backend/.env.example`): defaults to `false` in development/test and `1` hop in production; clamps `"true"` to `1` to prevent client `X-Forwarded-For` spoofing.
  - Updated `backend/middleware/rateLimitMiddleware.js` with `ipKeyGenerator` IPv6 normalization, user-keyed (`user:<id>` after `protect`) write limiters, IP-keyed (`ip:<normalizedIp>`) public/auth limiters, consistent HTTP `429` `{ success: false, message }` JSON responses, and standard `RateLimit-*` headers (`standardHeaders: true`, `legacyHeaders: false`):
    - Global GET/HEAD reads (`publicApiRateLimiter` on `/api`): `120 req / 1m` per IP (`/api/health` exempt)
    - `POST /api/auth/register`: `5 req / 15m` (IP)
    - `POST /api/auth/login`: `10 req / 15m` (IP)
    - `POST /api/contact`: `5 req / 15m` (IP)
    - `PUT /api/auth/me`: `20 req / 15m` (User)
    - `POST /api/blogs`: `10 req / 1h` (User)
    - `PUT /api/blogs/:id` & `PATCH /api/blogs/:id/status`: `20 req / 1h` (User)
    - `DELETE /api/blogs/:id`: `10 req / 1h` (User)
    - `POST /api/blogs/:blogId/comments`: `10 req / 15m` (User)
    - `PUT` / `DELETE /api/comments/:commentId`: `20 req / 15m` (User)
    - `POST` / `DELETE /api/blogs/:blogId/like`: `30 req / 15m` (User)
    - `POST` / `DELETE /api/blogs/:blogId/bookmark`: `30 req / 15m` (User)
    - Admin writes (`POST`/`PUT`/`PATCH`/`DELETE` under `/api/admin/*` after `protect, authorizeRoles("admin")`): `30 req / 15m` (User)
  - Updated routes (`authRoutes.js`, `blogRoutes.js`, `likeRoutes.js`, `commentRoutes.js`, `bookmarkRoutes.js`, `adminRoutes.js`), added `backend/tests/rateLimit.test.js`, updated `backend/tests/api.test.js`, updated `backend/package.json` `"test"` script, and documented all limits in `API_DOCUMENTATION.md`.
  - Verification: `backend` `npm test` (isolated in-memory stubs, no `MONGODB_URI`) passed both `tests/api.test.js` (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`) and `tests/rateLimit.test.js` (`ALL API RATE LIMITING SECURITY SUITE CHECKS PASSED.`); `frontend` `npm run build` passed (`91 modules`, `31.99 kB` CSS, `288.22 kB` JS, `705ms`).
  - Remaining limitation: default `express-rate-limit` `MemoryStore` is single-instance in-memory (resets on restart / not shared across multiple server instances); tests ran in isolated in-memory stub mode without `MONGODB_URI`, and background dev server `task-1244` (if still open from before these edits) should be restarted before live manual probing of the new rate limits.
- **Final Completion Milestone 1 — Missing Backend Features & Admin UI:**
  - **Admin User Deletion (`DELETE /api/admin/users/:userId`):** Added `deleteUser` in `backend/controllers/adminController.js` and `backend/routes/adminRoutes.js` behind `protect`, `authorizeRoles("admin")`, and `adminWriteRateLimiter`, blocking self-deletion (`400`), stripping password hashes, and cascade-deleting the user's authored blogs plus associated `Comment`, `Like`, and `Bookmark` records via `runWithTransactionFallback`. Integrated `deleteAdminUser` into `frontend/src/services/adminService.js` and `frontend/src/pages/admin/ManageUsersPage.jsx`.
  - **Admin Comment Moderation:** Added `GET /api/admin/comments`, `GET /api/admin/comments/:commentId`, `PATCH /api/admin/comments/:commentId/status`, `PATCH /api/admin/comments/:commentId/hide`, `PATCH /api/admin/comments/:commentId/restore`, and `DELETE /api/admin/comments/:commentId` in `adminController.js` / `adminRoutes.js`, keeping regular comment owner protections untouched. Created `frontend/src/pages/admin/ManageCommentsPage.jsx`, added `Manage Comments` nav item in `frontend/src/layouts/AdminLayout.jsx`, and routed `/admin/comments` in `frontend/src/App.jsx`.
  - **Password Change & Password Reset:** Added `passwordResetTokenHash` and `passwordResetExpiresAt` (`select: false`) in `backend/models/User.js`, plus `PUT /api/auth/change-password` (`passwordChangeRateLimiter` `10/15m`), `POST /api/auth/forgot-password` (`forgotPasswordRateLimiter` `5/15m`), and `POST /api/auth/reset-password` (`resetPasswordRateLimiter` `10/15m`) in `authController.js` / `authRoutes.js`. Uses SHA-256 hashed single-use expiring tokens (15m TTL), strong password validation (`8–128` chars, letter + digit), and never exposes raw reset tokens in HTTP responses or fakes outbound email delivery (`emailConfigured: false`).
  - **Stateless JWT Logout:** Added `POST /api/auth/logout` returning `serverSideRevocation: false`, added `logoutUser` and `changeCurrentAuthPassword` in `frontend/src/services/authService.js`, and wired `AuthContext.jsx` `logout()` to clear token/state immediately while acknowledging logout cleanly.
  - **Blog Deletion Cascade (`DELETE /api/blogs/:id`):** Added `backend/utils/transactionUtils.js` (`runWithTransactionFallback`) and updated `blogController.deleteBlog` to cascade-delete related `Comment`, `Like`, and `Bookmark` documents atomically inside a Mongoose transaction when connected to a replica set or via ordered sequential fallback on standalone servers / test stubs, preserving owner-only authorization.
  - **Verification (`backend` `npm test` & `frontend` `npm run build`):** Updated `backend/package.json` `"test"` script and added `backend/tests/completionFeatures.test.js`. Verified all 3 isolated stub test suites pass (`ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.`, `ALL API RATE LIMITING SECURITY SUITE CHECKS PASSED.`, `ALL FINAL COMPLETION MILESTONE 1 BACKEND TESTS PASSED.`) and `frontend` `npm run build` passed (`92 modules`, `31.99 kB` CSS, `295.50 kB` JS, `699ms`). Endpoint count progressed cleanly from `43` (Milestone 9) to `46` (public `/api/categories` and `/api/authors*`) to `57` (`API_DOCUMENTATION.md`, `FINAL_REQUIREMENT_AUDIT.md`).
  - **Live API Verification (2026-12-18 against `http://localhost:5000`, non-mutating):**
    - **Rate Limiting Live Check:** `GET /api/health` returned `200` (rate-limit exempt) before and after throttling; `GET /api/blogs` (`200`, `2` blogs, `RateLimit-Limit: 120`, `RateLimit-Remaining: 119` -> `115` after `429`) and `GET /api/categories` (`200`, `4` categories, `RateLimit-Limit: 120`) operated normally; `POST /api/auth/login` with a non-existent email returned `401` across attempts `1–10` (`RateLimit-Limit: 10`, `RateLimit-Remaining: 9..0`) and HTTP `429` (`"Too many login attempts. Please try again later."`, `RateLimit-Remaining: 0`, `RateLimit-Reset: 900`) on attempt `11`; unauthenticated `GET /api/auth/me`, `PUT /api/auth/me`, `POST /api/blogs`, and `GET /api/admin/dashboard/stats` all returned `401`.
    - **Completion Milestone 1 Safe Live Check:** `GET /api/health` -> `200`; `POST /api/auth/logout` -> `200` (`serverSideRevocation: false`); `POST /api/auth/forgot-password` -> `400` on invalid email and `200` (`emailConfigured: false`) on non-existent email; `POST /api/auth/reset-password` -> `400` on weak password and `400` on invalid reset token; unauthenticated and invalid-JWT calls to `PUT /api/auth/change-password`, `DELETE /api/admin/users/:userId`, and all 6 `/api/admin/comments*` endpoints (`GET /`, `GET /:id`, `PATCH /:id/status`, `PATCH /:id/hide`, `PATCH /:id/restore`, `DELETE /:id`) returned `401` with zero Atlas records created, modified, or deleted.
  - **Remaining Limitations:**
    - Outbound password reset email delivery is not configured (`emailConfigured: false`; reset tokens are hashed and stored without sending emails).
    - JWT logout is client-side only (`serverSideRevocation: false`); there is no server-side JWT blacklist or revocation store.
    - Some destructive and authenticated role-gated operations (non-admin `403`, admin user deletion, comment moderation mutations, `change-password`, valid `reset-password`, and author blog cascade deletion) were verified via isolated in-memory Mongoose stub tests (`completionFeatures.test.js`), not executed against live MongoDB Atlas, to protect genuine Atlas user/project data.
    - `README.md`, `API_DOCUMENTATION.md`, `PROJECT_PROGRESS.md`, and `FINAL_REQUIREMENT_AUDIT.md` reviewed and synchronized (`57` endpoints); Git repository not yet initialized (`.git` absent) and `docs/BlogSphere_Postman.json` absent.
- **Assignment Compliance — Backend Compatibility Phase 1 (`/api/v1` + Missing Endpoints):**
  - **Dual Prefix Mounting (`/api/v1` & `/api`):** Refactored `backend/server.js` to mount a shared `apiRouter` at `["/api/v1", "/api"]` (ordering `/api/v1` first so Express prefix matching never strips `/api` prematurely) and exempted `/api/v1/health` alongside `/api/health` in `backend/middleware/rateLimitMiddleware.js`. Existing frontend calls to `/api/*` remain 100% compatible.
  - **Tags & Category-by-Slug Endpoints:** Created `backend/controllers/tagController.js` + `backend/routes/tagRoutes.js` (`GET /api/v1/tags` & `/api/tags` using `Blog.distinct("tags", { status: "published" })`) and added `getPublicCategoryBySlug` (`GET /api/v1/categories/:slug` & `/api/categories/:slug`) in `backend/controllers/categoryController.js` + `categoryRoutes.js`.
  - **Blog ID, View, Drafts, Stats & Owner/Admin Update (`blogController.js`, `blogRoutes.js`):**
    - Updated `GET /blogs/:slug` to cleanly resolve both published 24-char MongoDB ObjectIds (`GET /api/v1/blogs/:id` without view side-effect; `404` on drafts) and slugs (`GET /api/v1/blogs/:slug` preserving view increment).
    - Added `POST /api/v1/blogs/:id/view` (`incrementBlogView`) with ObjectId validation (`400`) and published-only check (`404` on drafts/missing).
    - Added `GET /api/v1/blogs/my/drafts` (`getMyDrafts`) and `GET /api/v1/blogs/my/stats` (`getMyBlogStats` returning `totalBlogs`, `publishedBlogs`, `draftBlogs`, `totalViews`, `totalLikes`), mounted before `/:slug`.
    - Updated `PUT /api/v1/blogs/:id` (and `/api/blogs/:id`) in `blogController.updateBlog` to permit the blog owner OR an authenticated admin while preserving `author` and `views` protections.
  - **Tests, Postman & Docs:** Added `backend/tests/v1Compatibility.test.js`, added it to `backend/package.json` `"test"` script, updated `docs/BlogSphere_Postman.json` (`17` folders, `63` requests targeting `baseUrl = http://localhost:5000/api/v1` with `legacyBaseUrl = http://localhost:5000/api`), and updated `API_DOCUMENTATION.md` (`62` routes / `63` specs).
  - **Verification:** `backend` `npm test` (isolated in-memory stubs, no `MONGODB_URI`) passed all 4 suites (`api.test.js`, `rateLimit.test.js`, `completionFeatures.test.js`, `v1Compatibility.test.js`); `frontend` `npm run build` passed cleanly.
  - **Live Atlas Verification (2026-12-18 against `http://localhost:5000`, non-mutating):**
    - **PASS:** `GET /api/v1/health` (`200`, exempt), `GET /api/health` (`200`, exempt), `GET /api/v1/blogs` & `/api/blogs` (`200`, `2` published blogs; `?status=draft` still enforces published-only), `GET /api/v1/categories` & `/api/categories` (`200`, `4` categories), `GET /api/v1/authors` (`200`, `2` authors), `GET /api/v1/tags` & `/api/tags` (`200`, `10` published tags), `GET /api/v1/categories/artificial-intelligence` (`200`, `blogCount: 1`), `GET /api/v1/categories/nonexistent-category-slug-xyz` (`404`), `GET /api/v1/blogs/:id` & `/api/blogs/:id` (`200` on published blog `views: 0`; `404` on missing ObjectId/slug), `POST /api/v1/blogs/:id/view` validation (`400` invalid ObjectId, `404` nonexistent ObjectId), invalid ObjectId rejection (`400` on `/api/v1/authors/:id`, `/likes`, `/comments`), and unauthenticated/bad-JWT `401` on `GET /api/v1/blogs/my/drafts`, `GET /api/v1/blogs/my/stats`, `/api/blogs/my/drafts`, `/api/blogs/my/stats`, and `PUT /api/v1/blogs/:id`.
    - **NOT TESTED live (safety constraints — zero Atlas writes/credential creation):** `POST /api/v1/blogs/:id/view` (`200` view increment on a genuine blog), authenticated `GET /api/v1/blogs/my/drafts` (`200`), authenticated `GET /api/v1/blogs/my/stats` (`200`), private draft rejection (`404` on a known draft ID/slug), and authenticated `PUT /api/v1/blogs/:id` owner edit (`200`), admin edit (`200`), and unrelated user rejection (`403`) — all previously verified via isolated stub suite `v1Compatibility.test.js`.
  - **Remaining Compatibility Scope (deferred out of this backend phase):** Frontend alignment (`HomePage` hero search, `ProfilePage` change password UI, tag dropdown, `/api/v1` switch), `morgan` request logging, `npm run seed` sample data script, and Git initialization.
- **Assignment Compliance — Backend Compatibility Phase 2 (Morgan Logging & Safe Sample Seed):**
  - **Morgan HTTP Request Logging:** Installed `morgan` (`^1.12.1`) in `backend/package.json` and created `backend/middleware/morganMiddleware.js` (`createHttpLogger`, `sanitizeRequestUrl`), mounted in `backend/server.js` immediately after `express.json()` and before API routes. Uses clean dev/short log formats, skips log noise when `NODE_ENV=test`, redacts sensitive URL query parameters (`token`, `password`, etc.), and never logs authorization headers, JWT tokens, request bodies, or MongoDB URIs.
  - **Safe, Idempotent Sample Seed Script (`npm run seed`):** Added `backend/scripts/seed.js` (`validateSeedSafety`, `seedDatabase`) and wired `"seed": "node scripts/seed.js"` in `backend/package.json` plus `ALLOW_SAMPLE_SEED` / `SEED_MONGODB_URI` placeholders in `backend/.env.example`. Strictly requires `ALLOW_SAMPLE_SEED=true`, non-production `NODE_ENV`, and a separate `SEED_MONGODB_URI` distinct from `MONGODB_URI`. Creates 1 non-admin sample writer (`role: "user"`), 5 sample categories (`sample-*` slugs), and 10 sample published blogs (`sample-seed-*` slugs & `"sample-seed"` marker tag) idempotently without overwriting or deleting genuine records or creating admin users.
  - **Verification:** Added `backend/tests/phase2LoggingAndSeed.test.js` and ran `backend` `npm test` (all 5 suites passed via isolated in-memory stubs), `frontend` `npm run build` (`92 modules`, `693ms` passed), ephemeral startup health verification (`200` on `/api/health` and `/api/v1/health` with Morgan output), and verified `npm run seed` CLI safely aborts with exit code `1` when `ALLOW_SAMPLE_SEED=true` is not opted in.
  - **Remaining Assignment Gaps:** Live execution of `npm run seed` against an empty isolated test DB (deferred without touching genuine Atlas), and Git initialization / milestone commits.

- **Assignment Compliance — Frontend Compatibility Phase 1 (Versioned API Alignment & UI Enhancements):**
  - **Frontend API Base URL (`/api/v1`):** Updated default base URL in `frontend/src/services/apiClient.js` from `http://localhost:5000/api` to `http://localhost:5000/api/v1` (preserving `VITE_API_URL` env configurability) and updated `frontend/.env.example` to `VITE_API_URL=http://localhost:5000/api/v1`.
  - **Service Additions (`frontend/src/services/blogService.js`):** Added `fetchTags()` (`GET /tags`), `fetchMyDrafts()` (`GET /blogs/my/drafts`), and `fetchMyBlogStats()` (`GET /blogs/my/stats`).
  - **HomePage Hero Search (`frontend/src/pages/public/HomePage.jsx` & `frontend/src/styles/pages.css`):** Added a responsive search form (`.hero-search-form` / `.hero-search-input-wrap`) inside `.hero-inner` using `<SearchBar>` + Submit button that navigates to `/blogs?search=<query>` (preserving hero typography, buttons, and mobile layout at `<= 680px`).
  - **BlogsPage Tag Filter (`frontend/src/pages/public/BlogsPage.jsx`):** Added a live `#blog-tag` `<select>` dropdown populated from `GET /api/v1/tags`, synced `?tag=` query state, active filter chip reset (`Tag: # ...`), and full preservation of search, category, sort, and pagination controls.
  - **ProfilePage Change Password (`frontend/src/pages/dashboard/ProfilePage.jsx`):** Added a `Change Password` form panel below the profile editor calling `PUT /api/v1/auth/change-password` (`currentPassword`, `newPassword`, `confirmPassword`) with strength checks (`8–128` chars, letter + digit, confirmation match), loading/success/error feedback, and non-logout handling on incorrect current password `401` responses.
  - **DashboardPage Personal Stats & Drafts (`frontend/src/pages/dashboard/DashboardPage.jsx`):** Wired `fetchMyBlogStats()`, `fetchMyBlogs()`, and `fetchMyDrafts()` to display 5 stat cards (including personal `Total Likes`) and inline `Published` / `Drafts` tabs scoped strictly to the authenticated user.
  - **Verification:**
    - `frontend`: `npm run build` passed (`92 modules`, `32.28 kB` CSS, `301.13 kB` JS, `697ms`).
    - `backend`: `npm test` passed (`5` isolated in-memory test suites passed without modifying live Atlas).
    - **Live Browser Verification — Guest & Public (`localhost:5173` -> `localhost:5000/api/v1` + Atlas):** Tested desktop (`1280x800`) and mobile (`390x844`) viewports with `0` console errors, `0` failed same-origin requests, and `0` horizontal overflow. Verified HomePage live data rendering, hero search navigation (`/blogs?search=artificial`), `#blog-tag` live tag dropdown (`All tags` + `10` live Atlas tags), tag filtering (`/blogs?tag=ai`) and chip reset, and signed-out redirects from `/dashboard` and `/dashboard/profile` to `/login`.
    - **Live Browser Verification — Authenticated Session (`localhost:5173`, existing admin session `Chirag Singh Jina`, zero data/password mutation):**
      - **Dashboard (`/dashboard`):** Confirmed active session stayed signed in, rendered all 5 stat cards (`Total Blogs: 1`, `Published Blogs: 1`, `Draft Blogs: 0`, `Total Views: 22`, `Total Likes: 2`), `Published ( 1 )` showed only the authored published story (`Introduction to Web Development: A Beginner's Guide`), and `Drafts ( 0 )` showed only the drafts empty state (`No drafts in progress`), with `0` console errors, `0` failed requests, and no overflow at `1280x800` (`1264.8px`) and `390x844` (`375.2px`).
      - **Profile Change Password (`/dashboard/profile`):** Verified `Change Password` panel rendered and checked empty fields (`Current password is required.`, `New password must be between 8 and 128 characters.`), short weak password (`New password must be between 8 and 128 characters.`), mismatched confirmation (`Passwords do not match.`), and a single wrong-current-password submission (`Current password is incorrect.` displayed without logging the user out), with `0` console errors and no overflow at `1280x800` and `390x844`.
      - **Not Tested Live / Tooling Constraints:** Successful password change on the genuine Atlas account was skipped by design (covered by isolated backend suite `completionFeatures.test.js`); `apiClient.js` confirms `http://localhost:5000/api/v1` for all frontend calls, while the browser worker sandbox capped `networkRequests()` at 50 Vite module entries and did not expose `waitForResponse` JSON payloads or direct JS `evaluate()` (`scrollWidth` / `localStorage`).

- **Final Compliance — Documentation Alignment Phase:**
  - Updated [README.md](README.md): changed the frontend default API URL example from `http://localhost:5000/api` to `http://localhost:5000/api/v1`, updated the primary health check endpoint to `GET http://localhost:5000/api/v1/health`, and documented backward compatibility for legacy `/api` routes.
  - Updated [API_DOCUMENTATION.md](API_DOCUMENTATION.md): changed both frontend `VITE_API_URL` configuration snippets (`Base URL` and `Required Environment Variables`) to `http://localhost:5000/api/v1`, documented `/api/v1` as the frontend default, and clarified backward compatibility with `/api`.
  - Preserved all application code, MongoDB Atlas records, dependencies, and Git state untouched.

- **Final Compliance — Remember Me Authentication Fix:**
  - **Storage Routing (`frontend/src/services/apiClient.js`):** Added `getAuthTokenStorageType()`, updated `setAuthToken(token, { rememberMe })` to clear both storages first and store `blogsphere_token` exclusively in `localStorage` when `rememberMe` is `true` or `sessionStorage` when `rememberMe` is `false`, updated `getAuthToken()` to read from the active storage (`sessionStorage` then `localStorage`) with stale/blank token trimming and storage-exception guards, and updated `clearAuthToken()` to clear both `localStorage` and `sessionStorage`. Guarded `import.meta?.env?.VITE_API_URL` so `apiClient.js` can also be tested directly in Node.js.
  - **AuthContext & LoginPage (`frontend/src/context/AuthContext.jsx`, `frontend/src/pages/auth/LoginPage.jsx`):** Passed `rememberMe` from `LoginPage` through `AuthContext.login(...)` into `setAuthToken(...)`; `AuthContext.register(...)` defaults to persistent `localStorage` (`rememberMe: true`); `refreshUser()` also clears both storages safely if `fetchCurrentAuthUser()` returns empty or `401`/`403`; `logout()` clears both storages. Never stores passwords or form fields.
  - **Automated Tests (`frontend/tests/authStorage.test.js`, `frontend/package.json`):** Added `"test": "node tests/authStorage.test.js"` covering `localStorage` vs `sessionStorage` selection, single-active-storage switching, simulated page refresh vs browser session end, dual-storage logout clearing, blank/stale `401` token cleanup, storage exception fallback, and `LoginPage`/`AuthContext` source assertions.
  - **Verification:**
    - `frontend` `npm test`: `ALL FRONTEND AUTH STORAGE & REMEMBER ME TESTS PASSED.` (`exit code 0`).
    - `frontend` `npm run build`: passed (`92 modules`, `32.28 kB` CSS, `301.59 kB` JS, `1.37s`).
    - `backend` `npm test`: passed (`exit code 0`, all 5 isolated suites passed).
    - **Live Browser Session Check (`http://localhost:5173`, `1280x800`, non-mutating):** Verified `/dashboard` load & full page reload restored the authenticated session cleanly (`Welcome back, Chirag Singh Jina`, 5 stat cards), `/dashboard/profile`, `/dashboard/blogs`, and `/blogs` loaded with `0` console errors and `0` failed network requests. Live login submission toggling Remember Me on Atlas was deferred to avoid modifying Atlas records/credentials and is covered by `frontend/tests/authStorage.test.js`.

- **Final Compliance — Forgot Password & Reset Password Frontend Completion:**
  - **Auth Service (`frontend/src/services/authService.js`):** Added `requestPasswordReset({ email })` (`POST /api/v1/auth/forgot-password`) returning `{ message, emailConfigured }` and `confirmPasswordReset({ token, newPassword })` (`POST /api/v1/auth/reset-password`), using explicit `.js` ESM imports (`./apiClient.js`) so Node test runs resolve cleanly.
  - **Forgot Password Page & Login Integration (`frontend/src/pages/auth/ForgotPasswordPage.jsx`, `frontend/src/pages/auth/LoginPage.jsx`):** Replaced the informational-only Forgot Password modal on `LoginPage` with a `<Link to="/forgot-password">`, added `LoginPage` banner support for `location.state?.passwordResetSuccess`, and created `ForgotPasswordPage` with email validation, generic non-enumerating feedback from `/api/v1/auth/forgot-password`, and honest warning text when `emailConfigured: false`.
  - **Reset Password Page & Routing (`frontend/src/pages/auth/ResetPasswordPage.jsx`, `frontend/src/App.jsx`):** Registered `/forgot-password` and `/reset-password` under `<MainLayout>`, reading `?token=` via `useSearchParams()` without logging, rendering, or storing the raw token in web storage; validates password length (`8–128` chars), letter + number rule, confirmation match, handles missing/invalid/expired/already-used tokens safely, and redirects to `/login` on success.
  - **Email Delivery Limitation (Documented):** Inspected `backend/package.json`, `backend/config/env.js`, `backend/.env.example`, and `backend/controllers/authController.js`: no mail transport dependency (e.g., `nodemailer`) or SMTP configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) is configured, so the backend safely sets `emailConfigured: false` without claiming emails were sent or exposing raw reset tokens.
  - **Verification:**
    - `frontend` `npm test`: passed (`exit code 0` — both `authStorage.test.js` and `authResetFlows.test.js` passed).
    - `frontend` `npm run build`: passed (`exit code 0`, `94 modules`, `32.28 kB` CSS, `307.50 kB` JS, `698ms`).
    - `backend` `npm test`: passed (`exit code 0`, all 5 isolated suites passed).
    - **Live `/api/v1` Backend Check (`http://localhost:5000`, non-mutating):** `POST /api/v1/auth/forgot-password` with non-existent email returned `200` (`emailConfigured: false`); `POST /api/v1/auth/reset-password` with invalid token returned `400` (`"Password reset token is invalid or has expired."`).
    - **Live Browser Check (`http://localhost:5173`):** Visiting `/forgot-password` while the existing admin session was active redirected cleanly to `/admin` with `0` console errors and `0` failed requests; interactive guest rendering of `/forgot-password` & `/reset-password` in the browser and live end-to-end password reset on Atlas were **not tested live** so the active browser session and Atlas credentials remain untouched (covered by `authResetFlows.test.js`, `completionFeatures.test.js`, and live `/api/v1` endpoint checks).
- **Final Compliance — Guest Password Reset Browser Verification (Re-Check):**
  - **Incognito/Clean Context Support:** Checked whether `webview_browser` supports opening a separate clean/incognito context without modifying the existing admin browser profile; `page.context().browser` is unavailable (only same-session tabs sharing storage are supported), and navigating to `http://localhost:5173/forgot-password` redirected to `/admin` (`Chirag Singh Jina`). Preserved the active admin profile untouched (no logout/storage clear).
  - **Status Summary:**
    - **PASS:** Separate admin-profile preservation + active-session auth redirect (`/forgot-password` -> `/admin`), re-run of `frontend` `npm test` (`authStorage.test.js` & `authResetFlows.test.js`, `exit code 0`), and `frontend` `npm run build` (`94 modules`, `32.28 kB` CSS, `307.50 kB` JS, `714ms`).
    - **NOT TESTED (Blocked by Environment):** Live guest browser interactions/desktop-mobile layout checks on `/forgot-password` and `/reset-password` while keeping the active admin profile signed in (`emailConfigured: false` backend `200` and invalid token `400` already verified directly against `http://localhost:5000/api/v1`).

- **Final Bug Fix Phase 1 — Four Minor Blog Form Bugs:**
  - **1. Custom Slug Persistence (`backend/controllers/blogController.js`, `frontend/src/pages/dashboard/CreateBlogPage.jsx`, `frontend/src/pages/dashboard/EditBlogPage.jsx`):** Forwarded `slug` from `BlogForm` through `CreateBlogPage` and `EditBlogPage` to `POST /api/v1/blogs` and `PUT /api/v1/blogs/:id`; updated `createBlog` and `updateBlog` to validate optional custom `slug` strings (max `200` chars, requires alphanumeric content), normalize via `slugify()`, preserve auto-generation from `title` when blank/omitted, and enforce unique suffixed slugs via `generateUniqueSlug()` to prevent duplicate conflicts. `EditBlogPage` also syncs `initialValues` with the returned `result.blog`.
  - **2. Duplicate Submission Prevention (`frontend/src/components/dashboard/BlogForm.jsx`, `CreateBlogPage.jsx`, `EditBlogPage.jsx`, `MyBlogsPage.jsx`):** Added synchronous ref locks (`submitLockRef` / `submittingRef`) alongside `disabled={isSubmitting}` on `Save as Draft` and `Publish`, navigated cleanly to `/dashboard/blogs` (`state.statusMessage`) upon creation success (rendered in `MyBlogsPage.jsx`), and preserved full error recovery when submissions fail.
  - **3. Session Expiry Consistency (`CreateBlogPage.jsx`, `EditBlogPage.jsx`):** Added consistent `401`/`403` handling calling `logout()` and redirecting to `/login` cleanly across `CreateBlogPage` submit and both `EditBlogPage` load and submit paths.
  - **4. Client-Side Max-Length Validation (`BlogForm.jsx`):** Added client-side maximum length guards matching backend limits (`title <= 180`, `excerpt <= 400`, `slug <= 200`) with inline field-change error clearing while keeping existing minimums (`5`, `15`, `30`).
  - **Verification:**
    - `frontend` `npm test` (`authStorage.test.js`, `authResetFlows.test.js`, `blogFormFixes.test.js`): **PASS** (`exit code 0`).
    - `backend` `npm test` (all 5 suites including custom slug create/duplicate/reject/update checks in `v1Compatibility.test.js`): **PASS** (`exit code 0`).
    - `frontend` `npm run build`: **PASS** (`vite v5.4.21`, `94 modules`, `32.28 kB` CSS, `308.97 kB` JS, `745ms`).
    - **Not Tested Live Against Atlas:** Live blog creation/edit writes in the browser were not executed to preserve existing MongoDB Atlas records.

- **Security Improvement Phase 2 — JWT Revocation & Password Change Invalidation:**
  - **Backward-Compatible Schema (`backend/models/User.js`):** Added `tokenVersion` (`type: Number`, `default: 0`, `min: 0`, `select: false`) to `User`. Zero Atlas migration or raw JWT storage required; legacy `User` documents without `tokenVersion` safely normalize to `0`.
  - **Token Generation & Verification (`backend/utils/tokenUtils.js`, `backend/middleware/authMiddleware.js`):** Added `normalizeTokenVersion()`, embedded `tv` in JWT claims via `generateToken(userId, tokenVersion)`, and added `extractBearerToken()` + `isTokenVersionCurrent()` to both `protect` and `optionalAuth` (`.select("+tokenVersion")`). Legacy JWTs without `tv` compare as `0` until `tokenVersion` increments; negative/non-integer `tv` or mismatched versions reject with HTTP `401`, while deleted (`401`) and suspended (`403`) users remain blocked.
  - **Controller & Frontend Revocation Flows (`backend/controllers/authController.js`, `frontend/src/services/authService.js`, `frontend/src/context/AuthContext.jsx`):**
    - `POST /api/auth/logout` now increments `user.tokenVersion` and returns `serverSideRevocation: true, revoked: true` when given a valid Bearer JWT (while staying idempotent for unauthenticated/already-revoked calls).
    - `AuthContext.logout()` captures `activeToken` before `clearAuthToken()` so `logoutUser(activeToken)` delivers the Bearer header for immediate server revocation.
    - `PUT /api/auth/change-password` and `POST /api/auth/reset-password` increment `user.tokenVersion`, invalidating all previously issued JWTs immediately.
    - `register` and `login` issue tokens with the user's current `tokenVersion`.
  - **Verification:**
    - `backend` `npm test`: **PASS** (`exit code 0` — all 5 isolated stub suites passed, including new assertions in `completionFeatures.test.js` proving old tokens fail with `401` after logout, password change, and password reset; legacy users/tokens work until revoked; new login tokens succeed; invalid `tv`, expired tokens, and suspended accounts fail cleanly).
    - `frontend` `npm test`: **PASS** (`exit code 0` — `authStorage.test.js`, `authResetFlows.test.js`, `blogFormFixes.test.js`).
    - `frontend` `npm run build`: **PASS** (`vite v5.4.21`, `94 modules`, `32.28 kB` CSS, `309.06 kB` JS, `721ms`).
    - **Not Tested Live Against Atlas:** Live logout/password-change/reset token invalidation against MongoDB Atlas was skipped to preserve existing Atlas user records and active admin session credentials.

- **Security Improvement Phase 3 — Avatar & Cover Image URL Validation:**
  - **Shared Backend Validator (`backend/utils/urlValidation.js`, `backend/models/User.js`, `backend/models/Blog.js`):** Added `isValidHttpUrl()` and `validateOptionalHttpUrl()` accepting only `http://` and `https://` URLs with valid hostnames and no control/whitespace characters, trimming whitespace and permitting empty optional values (`""`). Added model-level Mongoose `maxlength` & `validate` guards to `User.avatar` (`500` chars) and `Blog.coverImage` (`1000` chars).
  - **Backend Controller Enforcement (`backend/controllers/authController.js`, `backend/controllers/blogController.js`):** Enforced HTTP `400` safe HTTP/HTTPS validation across `POST /api/auth/register` (when `avatar` is provided), `PUT /api/auth/me` (`avatar`, `website`), `POST /api/blogs` (`coverImage`), and `PUT /api/blogs/:id` (`coverImage`). Rejects `javascript:`, `data:`, `vbscript:`, `file://`, malformed URLs, and oversized strings.
  - **Frontend Validation & Edit-Form Fix (`frontend/src/utils/formatters.js`, `ProfilePage.jsx`, `BlogForm.jsx`, `blogService.js`, `EditBlogPage.jsx`):** Exported shared `isValidHttpUrl()` in `formatters.js`, enforced safe HTTP/HTTPS URL checks on `ProfilePage` (`#profile-avatar`) and `BlogForm` (`#blog-cover`), and added `rawCoverImage` to `normalizeApiBlog()` in `blogService.js` (used by `EditBlogPage`) so editing a blog without a custom cover image never pre-fills the fallback Vite asset SVG into `#blog-cover`.
  - **Verification:**
    - `backend` `npm test`: **PASS** (`exit code 0` — all 6 suites passed, including new `backend/tests/imageUrlValidation.test.js` testing `https://`, `http://`, whitespace trimming, empty optional strings, `javascript:`, `data:`, `vbscript:`, `file://`, invalid URLs, Mongoose schema `.validateSync()`, registration, profile update, and blog create/update HTTP responses).
    - `frontend` `npm test`: **PASS** (`exit code 0` — all 3 suites passed, including `isValidHttpUrl` & `rawCoverImage` assertions in `blogFormFixes.test.js`).
    - `frontend` `npm run build`: **PASS** (`vite v5.4.21`, `94 modules`, `32.28 kB` CSS, `309.53 kB` JS, `725ms`).
    - **Not Tested Live Against Atlas:** Live profile/blog image saves against MongoDB Atlas were skipped to preserve genuine Atlas records.

- **Security Improvement Phase 4 — Rate Limiter Production Readiness Audit:**
  - **Code Changes Required:** None (no application source changes needed; existing configuration is sound and verified).
  - **Audit Findings:**
    - Inspected all **16** limiters in `backend/middleware/rateLimitMiddleware.js`, `parseTrustProxy` in `backend/config/env.js`, `app.set("trust proxy", env.trustProxy)` in `backend/server.js`, and all route mounts across `backend/routes/*.js`: global `GET`/`HEAD` reads (`120 / 1m` per IP with `/api/health` and `/api/v1/health` exempt), IP-keyed auth/contact (`register 5/15m`, `login 10/15m`, `forgot-password 5/15m`, `reset-password 10/15m`, `contact 5/15m`), and post-`protect` user-keyed writes (`change-password 10/15m`, `profile 20/15m`, `blog create/delete 10/1h`, `blog update/status 20/1h`, `comment create 10/15m`, `comment edit/delete 20/15m`, `likes 30/15m`, `bookmarks 30/15m`, `admin writes 30/15m`).
    - All limiters emit standard `RateLimit-*` headers and consistent HTTP `429` `{ success: false, message }` JSON responses without locking out legitimate single-IP users or non-exhausted users on shared IPs.
    - `parseTrustProxy` prevents arbitrary `X-Forwarded-For` header spoofing (`false` in dev/test, `1` in production, clamps `"true"` to `1` with a warning, and `ipKeyGenerator` normalizes IPv6 `/64` prefixes).
    - **Single-Instance Store Limitation:** `express-rate-limit` (`^8.7.6`) uses the default in-memory `MemoryStore`, which resets on restart and is **suitable for single-instance deployment only** (multi-replica horizontal deployments require adding a shared Redis/Mongo store without installing unapproved external services now).
  - **Verification:** Re-ran `backend` `npm test` (6 isolated suites including `rateLimit.test.js`), `frontend` `npm test` (3 suites), and `frontend` `npm run build` (`94 modules`).
