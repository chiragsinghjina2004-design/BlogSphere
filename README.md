# BlogSphere

A full-stack blogging platform where visitors can read, search, filter, and sort published blogs; registered users can create, edit, publish, like, comment on, and bookmark stories; and administrators can manage users, moderate blogs, organize categories, and review contact messages.

## Features

- **Public Editorial Experience:** Home showcase, published blog listing with debounced search, category/tag/author filters, sorting (`newest`, `oldest`, `popular`, `mostViewed`), pagination, article reading view, author profiles, About page, and Contact submission form (`POST /api/contact`).
- **Authentication & Authorization:** JWT-based registration, login, stateless logout (`POST /api/auth/logout`), `bcryptjs` password hashing, password change (`PUT /api/auth/change-password`), single-use expiring password reset tokens (`POST /api/auth/forgot-password` & `reset-password`; outbound email not configured), rate-limited auth/contact/write endpoints, profile updates, and DB-backed role checks (`user`, `admin`).
- **Blog CRUD & Publishing:** Draft/published workflow, automatic URL-friendly unique slug generation, reading-time calculation, owner-only edit/status transitions, and owner blog deletion with cascade cleanup of comments, likes, and bookmarks (via Mongoose transactions when supported or ordered fallback).
- **Reader Engagement:** Likes (duplicate-protected via compound unique index), active/hidden comments with author edit/delete, and personal bookmarks.
- **Admin Console:** Dashboard analytics, paginated user directory with suspend/reactivate, role controls, and cascade user deletion (`DELETE /api/admin/users/:userId`), blog moderation with cascade cleanup on deletion, reference-safe category management, comment moderation (`Manage Comments` / `/api/admin/comments*`), and contact message inbox.

## Technology Stack

- **Frontend:** React 18, Vite, JavaScript (ES6+), React Router DOM 7, HTML5, CSS3 (plain CSS)
- **Backend:** Node.js, Express.js, `helmet`, `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `morgan`, `dotenv`, `cors`
- **Database:** MongoDB, Mongoose

## Folder Structure

```text
BlogSphere/
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   ├── authorController.js
│   │   ├── blogController.js
│   │   ├── bookmarkController.js
│   │   ├── categoryController.js
│   │   ├── commentController.js
│   │   ├── contactController.js
│   │   ├── likeController.js
│   │   └── tagController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   ├── morganMiddleware.js
│   │   ├── notFoundMiddleware.js
│   │   ├── rateLimitMiddleware.js
│   │   └── roleMiddleware.js
│   ├── models/
│   │   ├── Blog.js
│   │   ├── Bookmark.js
│   │   ├── Category.js
│   │   ├── Comment.js
│   │   ├── ContactMessage.js
│   │   ├── Like.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── authorRoutes.js
│   │   ├── blogRoutes.js
│   │   ├── bookmarkRoutes.js
│   │   ├── categoryRoutes.js
│   │   ├── commentRoutes.js
│   │   ├── contactRoutes.js
│   │   ├── likeRoutes.js
│   │   └── tagRoutes.js
│   ├── scripts/
│   │   ├── seed.js
│   │   └── seedAdmin.js
│   ├── tests/
│   │   ├── api.test.js
│   │   ├── completionFeatures.test.js
│   │   ├── phase2LoggingAndSeed.test.js
│   │   ├── rateLimit.test.js
│   │   └── v1Compatibility.test.js
│   ├── utils/
│   │   ├── blogHelpers.js
│   │   ├── blogQueryUtils.js
│   │   ├── slugUtils.js
│   │   ├── tokenUtils.js
│   │   └── transactionUtils.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── docs/
│   └── BlogSphere_Postman.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── hooks/
│   │   │   └── useAuth.js
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   │   ├── adminService.js
│   │   │   ├── apiClient.js
│   │   │   ├── authService.js
│   │   │   ├── authorService.js
│   │   │   ├── blogService.js
│   │   │   ├── contactService.js
│   │   │   └── engagementService.js
│   │   ├── styles/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── API_DOCUMENTATION.md
├── FINAL_REQUIREMENT_AUDIT.md
├── PROJECT_PROGRESS.md
└── README.md
```

## Prerequisites

- Node.js (v18+ recommended; verified on v24.12.0) and npm
- MongoDB (local MongoDB instance or MongoDB Atlas cluster)

## Installation Instructions

1. Install frontend dependencies:

```bash
cd frontend
npm install
```

2. Install backend dependencies:

```bash
cd backend
npm install
```

## Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure your values:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
TRUST_PROXY=

# Used only by manual CLI script: npm run seed:admin
ADMIN_NAME=
ADMIN_EMAIL=
ADMIN_PASSWORD=

# Isolated sample seed opt-in (used only by npm run seed; NEVER point to production MONGODB_URI)
ALLOW_SAMPLE_SEED=false
SEED_MONGODB_URI=
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` if customizing the API URL:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

The frontend targets `/api/v1` by default, while legacy `/api` routes remain identically mounted on the backend for backward compatibility. Never commit `.env` files or hardcode secrets in source code.

## MongoDB Setup & Admin Bootstrap

1. Set `MONGODB_URI` in `backend/.env` to your local MongoDB URI (`mongodb://127.0.0.1:27017/blogsphere`) or MongoDB Atlas connection string.
2. To create an initial admin account securely without exposing any public registration route, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (at least 8 characters) in `backend/.env` and run:

```bash
cd backend
npm run seed:admin
```

The bootstrap script refuses to overwrite an existing account and never prints credentials.

### Isolated Sample Seed (`npm run seed`)

To populate an **isolated test database** with 5 sample categories and 10 sample published blogs (without modifying genuine Atlas data or creating admin credentials):

1. Set `ALLOW_SAMPLE_SEED=true` and `SEED_MONGODB_URI=<your_isolated_test_db_uri>` in `backend/.env` (must differ from `MONGODB_URI`, and is blocked when `NODE_ENV=production`).
2. Run:

```bash
cd backend
npm run seed
```

Running `npm run seed` repeatedly is idempotent and preserves any genuine user-created records.

## Running the Application

### Backend Server

```bash
cd backend
npm run dev
```

Or without watch mode:

```bash
cd backend
npm start
```

Primary health check endpoint: `GET http://localhost:5000/api/v1/health` (legacy `GET http://localhost:5000/api/health` and all `/api/*` routes also remain supported for backward compatibility).

### Frontend Development Server

```bash
cd frontend
npm run dev
```

The frontend runs on `http://localhost:5173`.

## Testing & Production Build

### Backend API Test Suite

```bash
cd backend
npm test
```

Runs [`backend/tests/api.test.js`](backend/tests/api.test.js), [`backend/tests/rateLimit.test.js`](backend/tests/rateLimit.test.js), [`backend/tests/completionFeatures.test.js`](backend/tests/completionFeatures.test.js), [`backend/tests/v1Compatibility.test.js`](backend/tests/v1Compatibility.test.js), and [`backend/tests/phase2LoggingAndSeed.test.js`](backend/tests/phase2LoggingAndSeed.test.js) (using isolated in-memory Mongoose stubs when `MONGODB_URI` is unconfigured).

### Postman Collection

Import [`docs/BlogSphere_Postman.json`](docs/BlogSphere_Postman.json) into Postman (`File` → `Import` → choose `docs/BlogSphere_Postman.json`) to test all 63 API request specifications across 17 folders:

1. Ensure the backend server is running at `http://localhost:5000` (configured via `baseUrl = http://localhost:5000/api/v1`, with `legacyBaseUrl = http://localhost:5000/api` also supported).
2. Run **Authentication → Register User** or **Authentication → Login** — the request test script automatically stores the returned JWT in `token` (and your user ID in `userId`).
3. Use `Admin *` requests after logging in as an admin account. Collection variables (`blogId`, `blogSlug`, `commentId`, `categoryId`, `categorySlug`, `userId`, `messageId`) auto-populate as you run list/create requests.

### Frontend Production Build

```bash
cd frontend
npm run build
```

For full endpoint specifications, request/response schemas, and query parameters, see [`API_DOCUMENTATION.md`](API_DOCUMENTATION.md).

## Operations, Deployment & Recovery

- **Production Deployment:** See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) (Vercel SPA frontend + separate Express backend + MongoDB Atlas configuration).
- **Database Backup & Recovery:** See [`docs/BACKUP_AND_RECOVERY.md`](docs/BACKUP_AND_RECOVERY.md) (Atlas Cloud Backup, manual `mongodump`/`mongorestore`, verification, and retention).
- **Rollback Runbook:** See [`docs/ROLLBACK_GUIDE.md`](docs/ROLLBACK_GUIDE.md) (Git/lockfile restore, independent frontend/backend rollbacks, and security baseline versions).
