const assert = require("assert");
const http = require("http");
const express = require("express");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_for_rate_limit_suite_12345";
process.env.NODE_ENV = "test";

const { parseTrustProxy } = require("../config/env");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");
const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const Like = require("../models/Like");
const Comment = require("../models/Comment");
const Bookmark = require("../models/Bookmark");
const ContactMessage = require("../models/ContactMessage");
const app = require("../server");

const oid = () => new mongoose.Types.ObjectId().toString();

const db = {
  users: [],
  categories: [],
  blogs: [],
  likes: [],
  comments: [],
  bookmarks: [],
  contacts: [],
};

function matchRegex(val, spec) {
  if (spec && spec.$regex !== undefined) {
    return new RegExp(spec.$regex, spec.$options || "").test(val || "");
  }
  return val === spec;
}

function matchFilter(doc, filter = {}) {
  for (const [k, v] of Object.entries(filter)) {
    if (k === "$or") {
      if (!v.some((cond) => matchFilter(doc, cond))) return false;
    } else if (k === "_id" && v && typeof v === "object" && v.$ne) {
      if (String(doc._id) === String(v.$ne)) return false;
    } else if (v && typeof v === "object" && Array.isArray(v.$in)) {
      if (!v.$in.map(String).includes(String(doc[k]))) return false;
    } else if (v && typeof v === "object" && v.$regex !== undefined) {
      if (!matchRegex(doc[k], v)) return false;
    } else if (Array.isArray(doc[k])) {
      if (!doc[k].includes(v)) return false;
    } else if (String(doc[k]) !== String(v)) {
      return false;
    }
  }
  return true;
}

function makeChain(store, resolver) {
  let limitN = Infinity;
  let skipN = 0;

  const chain = {
    select: () => chain,
    populate: () => chain,
    sort: () => chain,
    skip: (n) => {
      skipN = n;
      return chain;
    },
    limit: (n) => {
      limitN = n;
      return chain;
    },
    then: (r, j) =>
      Promise.resolve(resolver())
        .then((res) => {
          if (Array.isArray(res)) {
            return res.slice(skipN, limitN === Infinity ? undefined : skipN + limitN);
          }
          return res;
        })
        .then(r, j),
  };

  // Preserve store reference if unused
  void store;
  return chain;
}

function installStubs() {
  User.find = (f = {}) =>
    makeChain(db.users, () => db.users.filter((u) => matchFilter(u, f)));
  User.countDocuments = async (f = {}) =>
    db.users.filter((u) => matchFilter(u, f)).length;
  User.findOne = (f = {}) =>
    makeChain(db.users, () => db.users.find((u) => matchFilter(u, f)) || null);
  User.findById = (id) =>
    makeChain(db.users, () => db.users.find((u) => String(u._id) === String(id)) || null);
  User.create = async (d) => {
    const doc = {
      _id: oid(),
      avatar: "",
      bio: "",
      website: "",
      socialLinks: { twitter: "", github: "", linkedin: "" },
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.users.push(doc);
    return { ...doc };
  };
  User.findByIdAndUpdate = async (id, upd) => {
    const idx = db.users.findIndex((u) => String(u._id) === String(id));
    if (idx === -1) return null;
    db.users[idx] = { ...db.users[idx], ...(upd.$set || {}), updatedAt: new Date() };
    const safe = { ...db.users[idx] };
    delete safe.password;
    return safe;
  };

  Category.find = (f = {}) =>
    makeChain(db.categories, () => db.categories.filter((c) => matchFilter(c, f)));
  Category.findOne = (f = {}) =>
    makeChain(db.categories, () => db.categories.find((c) => matchFilter(c, f)) || null);
  Category.findById = (id) =>
    makeChain(db.categories, () => db.categories.find((c) => String(c._id) === String(id)) || null);
  Category.create = async (d) => {
    const doc = { _id: oid(), description: "", ...d, createdAt: new Date(), updatedAt: new Date() };
    db.categories.push(doc);
    return { ...doc };
  };

  Blog.find = (f = {}) =>
    makeChain(db.blogs, () => db.blogs.filter((b) => matchFilter(b, f)));
  Blog.countDocuments = async (f = {}) =>
    db.blogs.filter((b) => matchFilter(b, f)).length;
  Blog.findOne = (f = {}) =>
    makeChain(db.blogs, () => db.blogs.find((b) => matchFilter(b, f)) || null);
  Blog.findById = (id) =>
    makeChain(db.blogs, () => db.blogs.find((b) => String(b._id) === String(id)) || null);
  Blog.create = async (d) => {
    const doc = {
      _id: oid(),
      views: 0,
      isFeatured: false,
      readingTime: 1,
      tags: [],
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    doc.save = async () => doc;
    db.blogs.push(doc);
    return doc;
  };
  Blog.findByIdAndDelete = async (id) => {
    const idx = db.blogs.findIndex((b) => String(b._id) === String(id));
    return idx === -1 ? null : db.blogs.splice(idx, 1)[0];
  };
  Blog.aggregate = async () => [];

  Like.findOne = (f = {}) =>
    makeChain(db.likes, () => db.likes.find((l) => matchFilter(l, f)) || null);
  Like.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.likes.push(doc);
    return doc;
  };
  Like.findOneAndDelete = async (f = {}) => {
    const idx = db.likes.findIndex((l) => matchFilter(l, f));
    return idx === -1 ? null : db.likes.splice(idx, 1)[0];
  };
  Like.countDocuments = async (f = {}) =>
    db.likes.filter((l) => matchFilter(l, f)).length;
  Like.aggregate = async () => [];
  Like.deleteMany = async () => ({ deletedCount: 0 });

  Comment.find = (f = {}) =>
    makeChain(db.comments, () => db.comments.filter((c) => matchFilter(c, f)));
  Comment.findById = (id) =>
    makeChain(db.comments, () => {
      const found = db.comments.find((c) => String(c._id) === String(id));
      if (!found) return null;
      found.save = async () => found;
      return found;
    });
  Comment.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date(), updatedAt: new Date() };
    doc.save = async () => doc;
    db.comments.push(doc);
    return doc;
  };
  Comment.findByIdAndDelete = async (id) => {
    const idx = db.comments.findIndex((c) => String(c._id) === String(id));
    return idx === -1 ? null : db.comments.splice(idx, 1)[0];
  };
  Comment.countDocuments = async (f = {}) =>
    db.comments.filter((c) => matchFilter(c, f)).length;
  Comment.deleteMany = async () => ({ deletedCount: 0 });

  Bookmark.findOne = (f = {}) =>
    makeChain(db.bookmarks, () => db.bookmarks.find((b) => matchFilter(b, f)) || null);
  Bookmark.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.bookmarks.push(doc);
    return doc;
  };
  Bookmark.findOneAndDelete = async (f = {}) => {
    const idx = db.bookmarks.findIndex((b) => matchFilter(b, f));
    return idx === -1 ? null : db.bookmarks.splice(idx, 1)[0];
  };
  Bookmark.deleteMany = async () => ({ deletedCount: 0 });

  ContactMessage.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date(), updatedAt: new Date() };
    db.contacts.push(doc);
    return doc;
  };
  ContactMessage.countDocuments = async (f = {}) =>
    db.contacts.filter((c) => matchFilter(c, f)).length;
}

function assertRateLimitedResponse(res, expectedLimit) {
  assert.strictEqual(res.status, 429);
  assert.strictEqual(res.data.success, false);
  assert.ok(typeof res.data.message === "string" && res.data.message.length > 0);
  assert.strictEqual(res.headers.get("ratelimit-limit"), String(expectedLimit));
  assert.strictEqual(res.headers.get("ratelimit-remaining"), "0");
}

async function runRateLimitSuite() {
  installStubs();

  // 1. Proxy trust configuration checks
  assert.strictEqual(parseTrustProxy(undefined, "development"), false);
  assert.strictEqual(parseTrustProxy(undefined, "test"), false);
  assert.strictEqual(parseTrustProxy(undefined, "production"), 1);
  assert.strictEqual(parseTrustProxy("false", "production"), false);
  assert.strictEqual(parseTrustProxy("1", "development"), 1);
  assert.strictEqual(parseTrustProxy("true", "production"), 1);
  assert.strictEqual(parseTrustProxy("loopback", "production"), "loopback");
  assert.strictEqual(app.get("trust proxy"), false);

  // Seed 2 normal users + 1 admin + 1 category + 1 published blog directly in stub DB
  // so login/auth limiters remain completely fresh at 0 requests.
  const passHash = await bcrypt.hash("Pass1234!", 10);
  const user1 = await User.create({
    name: "Rate User One",
    email: "rate1@example.com",
    password: passHash,
    role: "user",
    status: "active",
  });
  const user2 = await User.create({
    name: "Rate User Two",
    email: "rate2@example.com",
    password: passHash,
    role: "user",
    status: "active",
  });
  const admin = await User.create({
    name: "Rate Admin",
    email: "rateadmin@example.com",
    password: passHash,
    role: "admin",
    status: "active",
  });
  const cat = await Category.create({
    name: "Security",
    slug: "security",
    description: "Security articles",
  });
  const pubBlog = await Blog.create({
    title: "Published Security Target",
    slug: "published-security-target",
    excerpt: "Published excerpt for engagement rate limit tests.",
    content: "Body content for engagement and comment rate limit tests.",
    author: user1._id,
    category: cat._id,
    status: "published",
    publishedAt: new Date(),
  });

  const { generateToken } = require("../utils/tokenUtils");
  const token1 = generateToken(user1._id);
  const token2 = generateToken(user2._id);
  const adminToken = generateToken(admin._id);

  const srv = http.createServer(app);
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const { port } = srv.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function reqJson(urlPath, opts = {}) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      signal: AbortSignal.timeout(5000),
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...(opts.headers || {}),
      },
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data, headers: res.headers };
  }

  let getCount = 0;
  async function trackedGet(urlPath, opts = {}) {
    getCount += 1;
    return reqJson(urlPath, opts);
  }

  try {
    console.log("[2/11] Register limiter...");
    // 2. Register limiter (5 / 15m, IP-keyed; spoofed X-Forwarded-For must NOT bypass when trust proxy is false)
    for (let i = 0; i < 5; i++) {
      const r = await reqJson("/api/auth/register", {
        method: "POST",
        headers: { "X-Forwarded-For": `198.51.100.${i + 1}` },
        body: JSON.stringify({
          name: `Reg User ${i}`,
          email: `reg${i}@example.com`,
          password: "Password123!",
        }),
      });
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "5");
    }
    const reg6 = await reqJson("/api/auth/register", {
      method: "POST",
      headers: { "X-Forwarded-For": "198.51.100.99" },
      body: JSON.stringify({
        name: "Reg Blocked",
        email: "reg6@example.com",
        password: "Password123!",
      }),
    });
    assertRateLimitedResponse(reg6, 5);

    console.log("[3/11] Login limiter...");
    // 3. Login limiter (10 / 15m, IP-keyed)
    for (let i = 0; i < 10; i++) {
      const r = await reqJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "rate1@example.com",
          password: "WrongPassword!",
        }),
      });
      assert.strictEqual(r.status, 401);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "10");
    }
    const login11 = await reqJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "rate1@example.com",
        password: "Pass1234!",
      }),
    });
    assertRateLimitedResponse(login11, 10);

    // 4. Separate IP isolation test on trusted proxy app
    const proxyApp = express();
    proxyApp.set("trust proxy", 1);
    const proxyIpLimiter = createRateLimiter({ max: 2, windowMs: 60 * 1000 });
    proxyApp.post("/probe", proxyIpLimiter, (req, res) =>
      res.status(200).json({ ok: true })
    );
    const proxySrv = http.createServer(proxyApp);
    await new Promise((resolve) => proxySrv.listen(0, "127.0.0.1", resolve));
    const proxyUrl = `http://127.0.0.1:${proxySrv.address().port}/probe`;
    try {
      for (let i = 0; i < 2; i++) {
        const okRes = await fetch(proxyUrl, {
          method: "POST",
          headers: { "X-Forwarded-For": "203.0.113.10" },
        });
        assert.strictEqual(okRes.status, 200);
      }
      const blockedIp1 = await fetch(proxyUrl, {
        method: "POST",
        headers: { "X-Forwarded-For": "203.0.113.10" },
      });
      assert.strictEqual(blockedIp1.status, 429);

      const allowedIp2 = await fetch(proxyUrl, {
        method: "POST",
        headers: { "X-Forwarded-For": "203.0.113.11" },
      });
      assert.strictEqual(allowedIp2.status, 200);
    } finally {
      proxySrv.closeAllConnections?.();
      proxySrv.close();
    }

    // 5. Contact limiter (5 / 15m, IP-keyed)
    for (let i = 0; i < 5; i++) {
      const r = await reqJson("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: "Contact User",
          email: "contact@example.com",
          subject: "Rate Test",
          message: "Testing contact rate limiter threshold.",
        }),
      });
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "5");
    }
    const contact6 = await reqJson("/api/contact", {
      method: "POST",
      body: JSON.stringify({
        name: "Contact User",
        email: "contact@example.com",
        subject: "Rate Test",
        message: "Sixth submission should be rejected with 429.",
      }),
    });
    assertRateLimitedResponse(contact6, 5);

    console.log("[6/11] Profile update limiter...");
    // 6. Profile update limiter (20 / 15m, user-keyed; unauth -> 401 before quota)
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          method: "PUT",
          body: JSON.stringify({ name: "No Auth" }),
        })
      ).status,
      401
    );
    for (let i = 0; i < 20; i++) {
      const r = await reqJson("/api/auth/me", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ bio: `Updated bio ${i}` }),
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "20");
    }
    assertRateLimitedResponse(
      await reqJson("/api/auth/me", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ bio: "Should hit 429" }),
      }),
      20
    );
    // Different user on same IP still succeeds
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          method: "PUT",
          headers: { Authorization: `Bearer ${token2}` },
          body: JSON.stringify({ bio: "User 2 allowed" }),
        })
      ).status,
      200
    );

    console.log("[7/11] Blog CRUD limiters...");
    // 7. Blog create (10 / 1h), update (20 / 1h), delete (10 / 1h) — user-keyed
    const user1BlogIds = [];
    for (let i = 0; i < 10; i++) {
      const r = await reqJson("/api/blogs", {
        method: "POST",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({
          title: `Rate Blog ${i} Title`,
          excerpt: "Excerpt long enough for rate limit verification.",
          content: "Body content long enough for blog creation verification.",
          category: String(cat._id),
          status: "draft",
        }),
      });
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "10");
      user1BlogIds.push(r.data.data.blog._id);
    }
    assertRateLimitedResponse(
      await reqJson("/api/blogs", {
        method: "POST",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({
          title: "Rate Blog 11 Blocked",
          excerpt: "Blocked",
          content: "Blocked",
          category: String(cat._id),
        }),
      }),
      10
    );
    const user2BlogRes = await reqJson("/api/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${token2}` },
      body: JSON.stringify({
        title: "User Two Blog Allowed",
        excerpt: "User two has an independent blog creation quota.",
        content: "User two content body.",
        category: String(cat._id),
        status: "draft",
      }),
    });
    assert.strictEqual(user2BlogRes.status, 201);

    // Blog updates (PUT + PATCH /status share 20 / 1h per user)
    for (let i = 0; i < 19; i++) {
      const r = await reqJson(`/api/blogs/${user1BlogIds[0]}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ excerpt: `Updated excerpt ${i}` }),
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "20");
    }
    const statusOk = await reqJson(`/api/blogs/${user1BlogIds[0]}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ status: "published" }),
    });
    assert.strictEqual(statusOk.status, 200);
    assertRateLimitedResponse(
      await reqJson(`/api/blogs/${user1BlogIds[0]}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ excerpt: "21st update blocked" }),
      }),
      20
    );
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${user2BlogRes.data.data.blog._id}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token2}` },
          body: JSON.stringify({ excerpt: "User 2 update allowed" }),
        })
      ).status,
      200
    );

    // Blog deletion (10 / 1h per user)
    for (let i = 0; i < 10; i++) {
      const r = await reqJson(`/api/blogs/${user1BlogIds[i]}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "10");
    }
    assertRateLimitedResponse(
      await reqJson(`/api/blogs/${pubBlog._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token1}` },
      }),
      10
    );
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${user2BlogRes.data.data.blog._id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token2}` },
        })
      ).status,
      200
    );

    console.log("[8/11] Comment limiters...");
    // 8. Comment creation (10 / 15m) & comment updates (20 / 15m)
    const commentIds = [];
    for (let i = 0; i < 10; i++) {
      const r = await reqJson(`/api/blogs/${pubBlog._id}/comments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ content: `Comment ${i}` }),
      });
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "10");
      commentIds.push(r.data.data.comment._id);
    }
    assertRateLimitedResponse(
      await reqJson(`/api/blogs/${pubBlog._id}/comments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ content: "11th comment blocked" }),
      }),
      10
    );
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${pubBlog._id}/comments`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token2}` },
          body: JSON.stringify({ content: "User 2 comment allowed" }),
        })
      ).status,
      201
    );

    for (let i = 0; i < 20; i++) {
      const r = await reqJson(`/api/comments/${commentIds[0]}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ content: `Edited ${i}` }),
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "20");
    }
    assertRateLimitedResponse(
      await reqJson(`/api/comments/${commentIds[0]}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({ content: "21st edit blocked" }),
      }),
      20
    );

    console.log("[9/11] Like & Bookmark limiters...");
    // 9. Like (30 / 15m) & Bookmark (30 / 15m) — separate per-user limiters
    for (let i = 0; i < 30; i++) {
      const method = i % 2 === 0 ? "POST" : "DELETE";
      const r = await reqJson(`/api/blogs/${pubBlog._id}/like`, {
        method,
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.strictEqual(r.status, method === "POST" ? 201 : 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "30");
    }
    assertRateLimitedResponse(
      await reqJson(`/api/blogs/${pubBlog._id}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token1}` },
      }),
      30
    );
    // User 2 can still like
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${pubBlog._id}/like`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token2}` },
        })
      ).status,
      201
    );

    // User 1's Bookmark quota is independent of Like quota (30 / 15m)
    for (let i = 0; i < 30; i++) {
      const method = i % 2 === 0 ? "POST" : "DELETE";
      const r = await reqJson(`/api/blogs/${pubBlog._id}/bookmark`, {
        method,
        headers: { Authorization: `Bearer ${token1}` },
      });
      assert.strictEqual(r.status, method === "POST" ? 201 : 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "30");
    }
    assertRateLimitedResponse(
      await reqJson(`/api/blogs/${pubBlog._id}/bookmark`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token1}` },
      }),
      30
    );
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${pubBlog._id}/bookmark`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token2}` },
        })
      ).status,
      201
    );

    console.log("[10/11] Admin write limiter...");
    // 10. Admin write limiter (30 / 15m) + authorization protection intact
    assert.strictEqual(
      (
        await reqJson("/api/admin/categories", {
          method: "POST",
          headers: { Authorization: `Bearer ${token1}` },
          body: JSON.stringify({ name: "Unauthorized Cat" }),
        })
      ).status,
      403
    );

    for (let i = 0; i < 30; i++) {
      const r = await reqJson(`/api/admin/blogs/${pubBlog._id}/featured`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ isFeatured: i % 2 === 0 }),
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "30");
    }
    assertRateLimitedResponse(
      await reqJson(`/api/admin/blogs/${pubBlog._id}/featured`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ isFeatured: true }),
      }),
      30
    );
    // Admin GET endpoints remain available under generous read limit
    const adminStatsOk = await trackedGet("/api/admin/dashboard/stats", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminStatsOk.status, 200);

    console.log("[11/11] Public GET global limiter...");
    // 11. Public GET global limiter (120 / 1m per IP) + /api/health always exempt
    while (getCount < 120) {
      const r = await trackedGet("/api/blogs");
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.headers.get("ratelimit-limit"), "120");
    }
    const read121 = await reqJson("/api/blogs");
    assertRateLimitedResponse(read121, 120);

    // Health check must never be blocked even after global GET limiter trips
    const healthRes = await reqJson("/api/health");
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.data.success, true);

    console.log("ALL API RATE LIMITING SECURITY SUITE CHECKS PASSED.");
  } finally {
    srv.closeAllConnections?.();
    srv.close();
  }
}

runRateLimitSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
