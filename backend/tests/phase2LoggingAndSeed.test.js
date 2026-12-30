const assert = require("assert");
const http = require("http");
const express = require("express");
const mongoose = require("mongoose");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_phase_2_morgan_seed_12345";
process.env.NODE_ENV = "test";

const {
  createHttpLogger,
  sanitizeRequestUrl,
} = require("../middleware/morganMiddleware");
const {
  SAMPLE_MARKER_TAG,
  SAMPLE_AUTHOR,
  SAMPLE_CATEGORIES,
  SAMPLE_BLOGS,
  validateSeedSafety,
  seedDatabase,
} = require("../scripts/seed");
const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const app = require("../server");

const oid = () => new mongoose.Types.ObjectId();

async function testMorganConfiguration() {
  // 1. Verify Morgan ('logger') is mounted on server.js BEFORE routes
  const stackNames = app._router.stack.map((layer) => layer.name);
  const loggerIdx = stackNames.indexOf("logger");
  const routerIdx = stackNames.findIndex((n) => n === "bound dispatch" || n === "router");
  assert.ok(loggerIdx !== -1, "Morgan logger middleware must be mounted in server.js");
  assert.ok(
    routerIdx === -1 || loggerIdx < routerIdx,
    "Morgan must be mounted before API routers"
  );

  // 2. Verify sensitive query param redaction
  const cleanUrl = sanitizeRequestUrl(
    "/api/v1/auth/reset-password?token=raw_secret_123&page=1"
  );
  assert(!cleanUrl.includes("raw_secret_123"));
  assert(cleanUrl.includes("page=1"));

  // 3. Capture real Morgan output and verify no headers/tokens/passwords leak
  const loggedLines = [];
  const testApp = express();
  testApp.use(express.json());
  testApp.use(
    createHttpLogger({
      nodeEnv: "development",
      skip: () => false,
      stream: {
        write: (line) => loggedLines.push(line.trim()),
      },
    })
  );
  testApp.get("/api/v1/health", (req, res) =>
    res.status(200).json({ success: true })
  );
  testApp.post("/api/v1/auth/login", (req, res) =>
    res.status(401).json({ success: false })
  );

  const srv = http.createServer(testApp);
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    const r1 = await fetch(`${base}/api/v1/health`);
    assert.strictEqual(r1.status, 200);

    const r2 = await fetch(
      `${base}/api/v1/auth/login?token=leak_query_secret&password=query_pw`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer super_secret_jwt_token_999",
        },
        body: JSON.stringify({
          email: "user@example.com",
          password: "BodySecretPassword123!",
        }),
      }
    );
    assert.strictEqual(r2.status, 401);

    // Wait briefly for response finish listeners
    await new Promise((r) => setTimeout(r, 50));

    const joined = loggedLines.join("\n");
    assert(joined.includes("GET /api/v1/health 200"));
    assert(joined.includes("POST /api/v1/auth/login"));
    assert(joined.includes("401"));
    assert(!joined.includes("super_secret_jwt_token_999"));
    assert(!joined.includes("Bearer"));
    assert(!joined.includes("BodySecretPassword123!"));
    assert(!joined.includes("leak_query_secret"));
    assert(!joined.includes("query_pw"));
    assert(!joined.includes("mongodb+srv"));
  } finally {
    srv.closeAllConnections?.();
    srv.close();
  }
}

function testSeedSafetyGates() {
  // Missing opt-in
  assert.throws(
    () =>
      validateSeedSafety({
        NODE_ENV: "development",
        SEED_MONGODB_URI: "mongodb://127.0.0.1:27017/blogsphere_seed_test",
      }),
    /ALLOW_SAMPLE_SEED=true/
  );

  // Production forbidden
  assert.throws(
    () =>
      validateSeedSafety({
        NODE_ENV: "production",
        ALLOW_SAMPLE_SEED: "true",
        SEED_MONGODB_URI: "mongodb://127.0.0.1:27017/blogsphere_seed_test",
      }),
    /disabled in production/
  );

  // Missing SEED_MONGODB_URI
  assert.throws(
    () =>
      validateSeedSafety({
        NODE_ENV: "development",
        ALLOW_SAMPLE_SEED: "true",
        MONGODB_URI: "mongodb://127.0.0.1:27017/blogsphere",
      }),
    /SEED_MONGODB_URI/
  );

  // Same host + db as MONGODB_URI rejected
  assert.throws(
    () =>
      validateSeedSafety({
        NODE_ENV: "development",
        ALLOW_SAMPLE_SEED: "true",
        MONGODB_URI: "mongodb+srv://user:pass@cluster0.example.net/blogsphere?retryWrites=true",
        SEED_MONGODB_URI: "mongodb+srv://user:pass@cluster0.example.net/blogsphere?w=majority",
      }),
    /separate test database/
  );

  // Valid isolated configuration passes
  const validUri = validateSeedSafety({
    NODE_ENV: "development",
    ALLOW_SAMPLE_SEED: "true",
    MONGODB_URI: "mongodb+srv://user:pass@cluster0.example.net/blogsphere",
    SEED_MONGODB_URI: "mongodb://127.0.0.1:27017/blogsphere_seed_test",
  });
  assert.strictEqual(validUri, "mongodb://127.0.0.1:27017/blogsphere_seed_test");
}

async function testSeedIdempotencyAndPreservation() {
  const db = {
    users: [
      {
        _id: oid(),
        name: "Genuine Admin",
        email: "genuine-admin@example.com",
        password: "$2b$10$hashedadminvalue",
        role: "admin",
        status: "active",
      },
    ],
    categories: [
      {
        _id: oid(),
        name: "Genuine Category",
        slug: "genuine-category",
        description: "Created by admin",
      },
    ],
    blogs: [
      {
        _id: oid(),
        title: "Genuine User Story",
        slug: "genuine-user-story",
        excerpt: "Do not touch this post",
        content: "Genuine content.",
        tags: ["original"],
        status: "published",
      },
    ],
  };

  const makeFindOne = (arr) => (filter = {}) => {
    const found =
      arr.find((doc) =>
        Object.entries(filter).every(([k, v]) => String(doc[k]) === String(v))
      ) || null;
    const chain = {
      select: () => chain,
      then: (r, j) => Promise.resolve(found ? { ...found } : null).then(r, j),
    };
    return chain;
  };

  User.findOne = makeFindOne(db.users);
  User.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date(), updatedAt: new Date() };
    db.users.push(doc);
    return { ...doc };
  };

  Category.findOne = makeFindOne(db.categories);
  Category.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date(), updatedAt: new Date() };
    db.categories.push(doc);
    return { ...doc };
  };

  Blog.findOne = makeFindOne(db.blogs);
  Blog.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date(), updatedAt: new Date() };
    db.blogs.push(doc);
    return { ...doc };
  };

  // Run 1: creates 1 non-admin sample writer + 5 categories + 10 published blogs
  const run1 = await seedDatabase();
  assert.strictEqual(run1.authorCreated, true);
  assert.strictEqual(run1.categoriesCreated, 5);
  assert.strictEqual(run1.categoriesExisting, 0);
  assert.strictEqual(run1.blogsCreated, 10);
  assert.strictEqual(run1.blogsExisting, 0);

  assert.strictEqual(SAMPLE_CATEGORIES.length, 5);
  assert.strictEqual(SAMPLE_BLOGS.length, 10);

  // Genuine records preserved untouched, no extra admins created
  assert.strictEqual(db.users.length, 2);
  assert.strictEqual(db.users.filter((u) => u.role === "admin").length, 1);
  const sampleAuthor = db.users.find((u) => u.email === SAMPLE_AUTHOR.email);
  assert.strictEqual(sampleAuthor.role, "user");
  assert(sampleAuthor.password.startsWith("$2"));

  assert.strictEqual(db.categories.length, 6);
  assert.strictEqual(db.blogs.length, 11);

  const seededBlogs = db.blogs.filter((b) =>
    Array.isArray(b.tags) && b.tags.includes(SAMPLE_MARKER_TAG)
  );
  assert.strictEqual(seededBlogs.length, 10);
  for (const blog of seededBlogs) {
    assert.strictEqual(blog.status, "published");
    assert.strictEqual(String(blog.author), String(sampleAuthor._id));
    assert(db.categories.some((c) => String(c._id) === String(blog.category)));
  }

  // Genuine story remains unchanged
  const genuineBlog = db.blogs.find((b) => b.slug === "genuine-user-story");
  assert.strictEqual(genuineBlog.title, "Genuine User Story");

  // Run 2: idempotent — zero duplicates, zero overwrites
  const run2 = await seedDatabase();
  assert.strictEqual(run2.authorCreated, false);
  assert.strictEqual(run2.categoriesCreated, 0);
  assert.strictEqual(run2.categoriesExisting, 5);
  assert.strictEqual(run2.blogsCreated, 0);
  assert.strictEqual(run2.blogsExisting, 10);

  assert.strictEqual(db.users.length, 2);
  assert.strictEqual(db.categories.length, 6);
  assert.strictEqual(db.blogs.length, 11);
}

async function runSuite() {
  await testMorganConfiguration();
  testSeedSafetyGates();
  await testSeedIdempotencyAndPreservation();
  console.log("ALL PHASE 2 MORGAN LOGGING AND SEED TESTS PASSED.");
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
