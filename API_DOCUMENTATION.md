# BlogSphere API Documentation

## Base URL

```text
http://localhost:5000/api/v1   (frontend default & assignment spec prefix)
http://localhost:5000/api      (preserved backward-compatible legacy prefix)
```

All endpoints below are mounted identically under both `/api/v1/*` and `/api/*` via a shared Express router (sharing rate-limit buckets across both prefixes). The frontend uses `/api/v1` by default, while legacy `/api` routes remain supported for backward compatibility. Configure the frontend base URL via `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

## Authentication Format

Protected endpoints require a JWT Bearer token in the `Authorization` HTTP header:

```http
Authorization: Bearer <your_jwt_token>
```

Role-restricted endpoints (`/api/admin/*`) verify the user's live database role (`role: "admin"`).

## Standard Response Structures

### Success Response

```json
{
  "success": true,
  "message": "Optional human-readable message",
  "data": {}
}
```

### Error Response

```json
{
  "success": false,
  "message": "Descriptive error message"
}
```

*(Stack traces are included only when `NODE_ENV=development`.)*

### Rate Limiting & Headers (`429 Too Many Requests`)

All rate limiters emit standard draft-6 headers (`RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`) and omit legacy `X-RateLimit-*` headers. Exceeding any limit returns HTTP `429` with:

```json
{
  "success": false,
  "message": "Too many requests. Please try again later."
}
```

- **Keying strategy:** Unauthenticated routes and global read limits key on IPv6-normalized `req.ip` (`ipKeyGenerator`). Authenticated write limiters execute **after** `protect` (and `authorizeRoles("admin")` for admin writes) and key on `user:<req.user.id>`, so unauthenticated `401` / unauthorized `403` calls do not exhaust user quotas.
- **Global read limit (`publicApiRateLimiter`):** `120 req / 1m` per IP across all `/api/*` and `/api/v1/*` `GET`/`HEAD` requests (including public reads, user reads, and admin `GET` endpoints). `/api/health` and `/api/v1/health` are always exempt.
- **Proxy trust (`TRUST_PROXY`):** Express sets `trust proxy` via `parseTrustProxy(process.env.TRUST_PROXY, process.env.NODE_ENV)` — defaults to `false` in development/test and `1` (first reverse-proxy hop) in production; `"true"` is clamped to `1` to prevent client `X-Forwarded-For` spoofing.

### Pagination Format

Public blog listing (`/api/blogs`) returns:

```json
{
  "currentPage": 1,
  "totalPages": 3,
  "totalBlogs": 24,
  "limit": 9,
  "hasNextPage": true,
  "hasPrevPage": false
}
```

Admin paginated endpoints (`/api/admin/users`, `/api/admin/blogs`, `/api/admin/comments`, `/api/admin/contacts`) use `totalItems` in place of `totalBlogs`.

---

## Endpoint Inventory (62 Implemented Routes / 63 Logical Specs, mounted on `/api/v1` and `/api`)

### 1. System

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (`{"success":true,"message":"BlogSphere API is running"}`; exempt from rate limiting) |

### 2. Authentication & Profile

| Method | Path | Access | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | 5 req / 15m (IP) | Register user (`role` forced to `"user"`) |
| `POST` | `/api/auth/login` | Public | 10 req / 15m (IP) | Login with email & password, returns JWT |
| `POST` | `/api/auth/logout` | Public | — | Stateless JWT logout acknowledgment (`serverSideRevocation: false`; client discards token) |
| `POST` | `/api/auth/forgot-password` | Public | 5 req / 15m (IP) | Generates expiring single-use SHA-256 reset token (15m TTL); never exposes raw token in HTTP responses (`emailConfigured: false`) |
| `POST` | `/api/auth/reset-password` | Public | 10 req / 15m (IP) | Resets password using valid single-use reset token and strong password rules |
| `GET` | `/api/auth/me` | Authenticated | 120 req / 1m (IP global read) | Get current authenticated user's safe profile |
| `PUT` | `/api/auth/me` | Authenticated | 20 req / 15m (User) | Update `name`, `avatar`, `bio`, `website`, `socialLinks` |
| `PUT` | `/api/auth/change-password` | Authenticated | 10 req / 15m (User) | Verify `currentPassword` and update hashed password (`8–128` chars, letter + number) |

**Example Register Request (`POST /api/auth/register`):**

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "StrongPassword123!"
}
```

### 3. Public Categories & Tags

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/categories` (or `/api/v1/categories`) | Public | List available categories sorted alphabetically by `name` with published `blogCount` (used by Home, Blogs, and Create/Edit Blog forms) |
| `GET` | `/api/categories/:slug` (or `/api/v1/categories/:slug`) | Public | Retrieve single category by `slug` with published `blogCount` (`404` if missing) |
| `GET` | `/api/tags` (or `/api/v1/tags`) | Public | Return deduplicated, lowercase sorted tags across published blogs via `Blog.distinct('tags', { status: 'published' })` |

**Example Response (`GET /api/categories`):**

```json
{
  "success": true,
  "data": {
    "categories": [
      {
        "_id": "65f1a2b3c4d5e6f7a8b9c0d1",
        "name": "Technology",
        "slug": "technology",
        "description": "Articles about software, engineering, and digital innovation.",
        "blogCount": 4
      }
    ]
  }
}
```

### 4. Public Authors

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/authors` | Public | List active authors with published articles, `publishedBlogsCount`, and `totalReads` (never exposes email, password, or private fields) |
| `GET` | `/api/authors/:id` | Public | Return one active author's safe public profile, genuine `stats`, and published `blogs` (`404` if not found) |

**Example Author Profile Response (`GET /api/authors/:id`):**

```json
{
  "success": true,
  "data": {
    "author": {
      "id": "65f1a2b3c4d5e6f7a8b9c0d1",
      "name": "Jane Doe",
      "avatar": "",
      "bio": "Systems writer",
      "website": "https://example.com",
      "socialLinks": { "twitter": "", "github": "", "linkedin": "" },
      "role": "user",
      "createdAt": "2026-12-17T10:00:00.000Z"
    },
    "stats": {
      "publishedBlogsCount": 3,
      "totalViews": 145,
      "totalLikes": 18
    },
    "blogs": []
  }
}
```

### 5. Public Blogs, Search, Filters & Pagination

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/blogs` | Public | Published blogs with search, filters, sorting, pagination, and live `categories` |
| `GET` | `/api/blogs/:slug` | Public | Retrieve single published blog by slug and increment `views` |
| `GET` | `/api/blogs/:id` | Public | Retrieve single published blog by 24-char MongoDB ObjectId (`404` for drafts or missing; handled cleanly alongside `:slug`) |
| `POST` | `/api/blogs/:id/view` | Public | Increment `views` by `1` on a published blog by ObjectId (`400` on invalid ID, `404` on missing or draft) |

**Query Parameters for `GET /api/blogs`:**
- `search` — Optional string (max 100 chars); case-insensitive escaped regex across `title`, `excerpt`, and `content`.
- `category` — Optional `Category` ObjectId, slug, or name (`all` ignored).
- `tag` — Optional lowercase tag filter (max 50 chars).
- `author` — Optional `User` ObjectId.
- `featured` — Optional boolean (`true` or `false`) filtering `isFeatured`.
- `sort` — Allowlisted: `newest` (default), `oldest`, `popular` (by Like count), `mostViewed` (by `views`).
- `page` — Positive integer (default `1`).
- `limit` — Positive integer (default `9`, max `50`).
- `status` — Ignored on public endpoint; `status: "published"` is always enforced.

### 6. Blog CRUD & Publishing

| Method | Path | Access | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/blogs` | Authenticated | 10 req / 1h (User) | Create draft or published blog owned by `req.user.id` |
| `GET` | `/api/blogs/my-blogs` | Authenticated | 120 req / 1m (IP read) | List all drafts & published blogs of `req.user.id` |
| `GET` | `/api/blogs/my/drafts` | Authenticated | 120 req / 1m (IP read) | List only draft blogs belonging to `req.user.id` |
| `GET` | `/api/blogs/my/stats` | Authenticated | 120 req / 1m (IP read) | Personal totals: `totalBlogs`, `publishedBlogs`, `draftBlogs`, `totalViews`, `totalLikes` |
| `GET` | `/api/blogs/my-blogs/:id` | Authenticated (Owner) | 120 req / 1m (IP read) | Get single owned blog (`404` if missing or not owner) |
| `PUT` | `/api/blogs/:id` | Authenticated (Owner or Admin) | 20 req / 1h (User) | Update `title`, `excerpt`, `content`, `coverImage`, `category`, `tags`, `status` (owner OR admin) |
| `DELETE` | `/api/blogs/:id` | Authenticated (Owner) | 10 req / 1h (User) | Delete owned blog and cascade-clean associated `Comment`, `Like`, and `Bookmark` records (uses Mongoose transaction when supported, else ordered cleanup) |
| `PATCH` | `/api/blogs/:id/status` | Authenticated (Owner) | 20 req / 1h (User) | Transition status between `"draft"` and `"published"` |

**Example Create Blog Payload (`POST /api/blogs`):**

```json
{
  "title": "Designing Calm Interfaces",
  "excerpt": "Why generous whitespace and clear hierarchy improve readability.",
  "content": "Full article text...",
  "coverImage": "https://example.com/cover.jpg",
  "category": "65f1a2b3c4d5e6f7a8b9c0d1",
  "tags": ["design", "typography"],
  "status": "published"
}
```

### 7. Likes

| Method | Path | Access | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/blogs/:blogId/likes` | Public (Optional Auth) | 120 req / 1m (IP read) | Returns `{ blogId, likesCount, isLiked }` |
| `POST` | `/api/blogs/:blogId/like` | Authenticated | 30 req / 15m (User) | Like a published blog (`409` if already liked) |
| `DELETE` | `/api/blogs/:blogId/like` | Authenticated | 30 req / 15m (User) | Remove user's like (`404` if none exists) |

### 8. Comments

| Method | Path | Access | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/blogs/:blogId/comments` | Public | 120 req / 1m (IP read) | List `active` comments on a published blog |
| `POST` | `/api/blogs/:blogId/comments` | Authenticated | 10 req / 15m (User) | Add `active` comment (`1..2000` chars) |
| `PUT` | `/api/comments/:commentId` | Authenticated (Author) | 20 req / 15m (User) | Edit comment `content` |
| `DELETE` | `/api/comments/:commentId` | Authenticated (Author) | 20 req / 15m (User) | Delete own comment |

### 9. Bookmarks

| Method | Path | Access | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/bookmarks` | Authenticated | 120 req / 1m (IP read) | List current user's bookmarked `published` blogs (including `likesCount`) |
| `GET` | `/api/blogs/:blogId/bookmark` | Authenticated | 120 req / 1m (IP read) | Check if current user bookmarked the published blog |
| `POST` | `/api/blogs/:blogId/bookmark` | Authenticated | 30 req / 15m (User) | Bookmark a published blog (`409` if duplicate) |
| `DELETE` | `/api/blogs/:blogId/bookmark` | Authenticated | 30 req / 15m (User) | Remove bookmark (`404` if missing) |

### 10. Public Contact Submission

| Method | Path | Access | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/api/contact` | Public | 5 req / 15m (IP) | Submit a contact inquiry (server forces `status: "new"`) |

**Example Contact Payload (`POST /api/contact`):**

```json
{
  "name": "Jane Reader",
  "email": "jane@example.com",
  "subject": "Editorial Suggestion",
  "message": "I would love to read more guides on backend reliability."
}
```

Validation rules:
- `name`: 2–100 chars (required)
- `email`: valid email format, normalized lowercase (required)
- `subject`: 3–180 chars (required)
- `message`: 10–3000 chars (required)

### 11. Admin Dashboard & Moderation (Role: `admin`)

All `/api/admin/*` routes require `Authorization: Bearer <token>` and database `role === "admin"`. All admin `GET` endpoints follow the global `120 req / 1m` (IP) read limit; all admin `POST`, `PUT`, `PATCH`, and `DELETE` endpoints share `adminWriteRateLimiter` (`30 req / 15m`, user-keyed per admin).

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard/stats` | User/blog/comment/contact aggregate counts + recent users/blogs |
| `GET` | `/api/admin/users` | Paginated user list (`search`, `role`, `status`) |
| `GET` | `/api/admin/users/:userId` | Safe user details + activity counts |
| `PATCH` | `/api/admin/users/:userId/status` | Suspend (`"suspended"`) or reactivate (`"active"`); blocks self-suspension |
| `PATCH` | `/api/admin/users/:userId/role` | Update role (`"user"` / `"admin"`); blocks self-demotion |
| `DELETE` | `/api/admin/users/:userId` | Delete user + cascade-clean authored blogs and related `Comment`, `Like`, and `Bookmark` records; blocks self-deletion |
| `GET` | `/api/admin/blogs` | List all drafts & published blogs (`search`, `status`, `category`, pagination) |
| `GET` | `/api/admin/blogs/:blogId` | View blog details (draft or published) |
| `PATCH` | `/api/admin/blogs/:blogId/status` | Update status (`"draft"` / `"published"`) |
| `PATCH` | `/api/admin/blogs/:blogId/featured` | Set or toggle `isFeatured` boolean |
| `DELETE` | `/api/admin/blogs/:blogId` | Delete blog and clean up related `Comment`, `Like`, and `Bookmark` records |
| `GET` | `/api/admin/categories` | List categories with blog counts |
| `POST` | `/api/admin/categories` | Create category (`409` on duplicate name/slug) |
| `PUT` | `/api/admin/categories/:categoryId` | Update category (`409` on duplicate name/slug) |
| `DELETE` | `/api/admin/categories/:categoryId` | Delete category (`409` if referenced by existing blogs) |
| `GET` | `/api/admin/comments` | Paginated comment list (`search`, `status`: `active`/`hidden`/`all`, `blogId`) |
| `GET` | `/api/admin/comments/:commentId` | View single comment with safe author & blog metadata |
| `PATCH` | `/api/admin/comments/:commentId/status` | Update comment status (`"active"` / `"hidden"`) |
| `PATCH` | `/api/admin/comments/:commentId/hide` | Hide comment from public blog listings (`status: "hidden"`) |
| `PATCH` | `/api/admin/comments/:commentId/restore` | Restore hidden comment to public view (`status: "active"`) |
| `DELETE` | `/api/admin/comments/:commentId` | Permanently delete comment |
| `GET` | `/api/admin/contacts` | Paginated contact messages (`status` filter: `new`, `read`, `resolved`) |
| `GET` | `/api/admin/contacts/:messageId` | View single contact message |
| `PATCH` | `/api/admin/contacts/:messageId/status` | Update message status (`new`, `read`, `resolved`) |
| `DELETE` | `/api/admin/contacts/:messageId` | Delete contact message |

---

## Required Environment Variables

### Backend (`backend/.env` — see `backend/.env.example`)

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
# Optional reverse-proxy trust override (defaults: false in dev/test, 1 hop in production; "true" clamps to 1)
TRUST_PROXY=

# Manual CLI bootstrap only (backend/scripts/seedAdmin.js)
ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=

# Isolated sample seed opt-in (backend/scripts/seed.js; must NOT match MONGODB_URI)
ALLOW_SAMPLE_SEED=false
SEED_MONGODB_URI=
```

### Frontend (`frontend/.env` — see `frontend/.env.example`)

```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## Postman Collection (`docs/BlogSphere_Postman.json`)

An importable Postman Collection v2.1 covering all **63 logical API specs** (`62` distinct Express routes) across 17 folders is included at [`docs/BlogSphere_Postman.json`](docs/BlogSphere_Postman.json):

1. Open Postman and click **Import** → select [`docs/BlogSphere_Postman.json`](docs/BlogSphere_Postman.json).
2. Confirm collection variables (`baseUrl` defaults to `http://localhost:5000/api/v1`; `legacyBaseUrl` points to `http://localhost:5000/api`; `token`, `blogId`, `blogSlug`, `commentId`, `categoryId`, `categorySlug`, `userId`, `messageId`).
3. Run **Authentication → Login** (or **Register User**) first so the built-in test script saves your JWT into `{{token}}` for all Bearer-authenticated requests.

---

## Running Tests

### Isolated API Test Suite (No Live MongoDB Required)

```bash
cd backend
npm test
```

This runs [`backend/tests/api.test.js`](backend/tests/api.test.js), [`backend/tests/rateLimit.test.js`](backend/tests/rateLimit.test.js), [`backend/tests/completionFeatures.test.js`](backend/tests/completionFeatures.test.js), [`backend/tests/v1Compatibility.test.js`](backend/tests/v1Compatibility.test.js), and [`backend/tests/phase2LoggingAndSeed.test.js`](backend/tests/phase2LoggingAndSeed.test.js) using isolated in-memory Mongoose model stubs when `MONGODB_URI` is unconfigured, verifying routes across `/api` and `/api/v1`, validation, JWT/role security, per-endpoint rate limiting (`429` & `RateLimit-*` headers), proxy trust parsing, safe `morgan` request logging, seed safety/idempotency, password change/reset/logout, blog & user cascade deletions, admin comment moderation, tags/category-slug/stats/drafts/view endpoints, and error handling.

### Tests Requiring Live MongoDB

Once `MONGODB_URI`, `JWT_SECRET`, and `ADMIN_*` are configured in `backend/.env`:
1. Run `npm run seed:admin` in `backend/` to verify admin creation and duplicate-account protection against MongoDB.
2. Start the server (`npm run dev`) and verify real MongoDB connection, index creation (`User.email`, `Blog.slug`, `Like` & `Bookmark` compound unique indexes), aggregation queries (`sort=popular`, `/api/admin/dashboard/stats`, `/api/admin/categories`), and cascade deletions (`DELETE /api/admin/blogs/:blogId`).
