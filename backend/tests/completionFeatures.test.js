const assert = require("assert");
const crypto = require("crypto");
const http = require("http");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_completion_milestone_1_12345";
process.env.NODE_ENV = "test";

const { runWithTransactionFallback } = require("../utils/transactionUtils");
const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const Like = require("../models/Like");
const Comment = require("../models/Comment");
const Bookmark = require("../models/Bookmark");
const app = require("../server");

const oid = () => new mongoose.Types.ObjectId();

const db = {
  users: [],
  categories: [],
  blogs: [],
  likes: [],
  comments: [],
  bookmarks: [],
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
    } else if (v && typeof v === "object" && v.$gt !== undefined) {
      const val = doc[k] ? new Date(doc[k]).getTime() : 0;
      const cmp = new Date(v.$gt).getTime();
      if (!(val > cmp)) return false;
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
  let selectStr = "";
  const popSpecs = [];
  let sortSpec = null;
  let skipN = 0;
  let limitN = Infinity;

  const populateDoc = (doc) => {
    const out = { ...doc };
    if (selectStr === "-password") delete out.password;
    if (!selectStr.includes("+password")) delete out.password;
    if (!selectStr.includes("+passwordResetTokenHash")) {
      delete out.passwordResetTokenHash;
    }
    if (!selectStr.includes("+passwordResetExpiresAt")) {
      delete out.passwordResetExpiresAt;
    }
    if (!selectStr.includes("+tokenVersion")) {
      delete out.tokenVersion;
    }

    for (const spec of popSpecs) {
      const p = typeof spec === "string" ? spec : spec.path;
      if (p === "author") {
        const u = db.users.find((x) => String(x._id) === String(out.author));
        if (u) {
          out.author = {
            _id: u._id,
            name: u.name,
            email: u.email,
            avatar: u.avatar || "",
            role: u.role,
          };
        }
      } else if (p === "category") {
        const c = db.categories.find(
          (x) => String(x._id) === String(out.category)
        );
        if (c) out.category = { _id: c._id, name: c.name, slug: c.slug };
      } else if (p === "blog") {
        const b = db.blogs.find((x) => String(x._id) === String(out.blog));
        if (b) {
          out.blog = {
            _id: b._id,
            title: b.title,
            slug: b.slug,
            status: b.status,
          };
        }
      }
    }
    return out;
  };

  const attachSave = (doc) => {
    const wrapped = { ...doc };
    wrapped.save = async () => {
      const idx = store.findIndex((x) => String(x._id) === String(wrapped._id));
      const { save: _ignored, ...plain } = wrapped;
      plain.updatedAt = new Date();
      if (idx !== -1) {
        store[idx] = { ...store[idx], ...plain };
      }
      return wrapped;
    };
    return wrapped;
  };

  const exec = async () => {
    let res = await resolver();
    if (Array.isArray(res)) {
      if (sortSpec) {
        res = [...res].sort((a, b) => {
          for (const [k, dir] of Object.entries(sortSpec)) {
            if (a[k] instanceof Date || b[k] instanceof Date) {
              const diff = new Date(a[k] || 0) - new Date(b[k] || 0);
              if (diff !== 0) return diff * dir;
            } else {
              const sa = String(a[k] || "");
              const sb = String(b[k] || "");
              if (sa !== sb) return sa < sb ? -dir : dir;
            }
          }
          return 0;
        });
      }
      if (skipN) res = res.slice(skipN);
      if (limitN < Infinity) res = res.slice(0, limitN);
      res = res.map((x) => populateDoc(x));
    } else if (res) {
      res = populateDoc(res);
      if (store) res = attachSave(res);
    }
    return res;
  };

  const chain = {
    select: (s) => {
      selectStr = s || "";
      return chain;
    },
    populate: (p, fields) => {
      popSpecs.push(typeof p === "string" && fields ? { path: p, select: fields } : p);
      return chain;
    },
    sort: (s) => {
      sortSpec = s;
      return chain;
    },
    skip: (n) => {
      skipN = n;
      return chain;
    },
    limit: (n) => {
      limitN = n;
      return chain;
    },
    then: (r, j) => exec().then(r, j),
  };

  return chain;
}

function installStubs() {
  User.find = (f = {}) =>
    makeChain(db.users, async () => db.users.filter((u) => matchFilter(u, f)));
  User.findOne = (f = {}) =>
    makeChain(db.users, async () => db.users.find((u) => matchFilter(u, f)) || null);
  User.findById = (id) =>
    makeChain(db.users, async () => db.users.find((u) => String(u._id) === String(id)) || null);
  User.create = async (d) => {
    const doc = {
      _id: oid(),
      avatar: "",
      bio: "",
      website: "",
      socialLinks: { twitter: "", github: "", linkedin: "" },
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.users.push(doc);
    return { ...doc };
  };
  User.findByIdAndDelete = async (id) => {
    const idx = db.users.findIndex((u) => String(u._id) === String(id));
    return idx === -1 ? null : db.users.splice(idx, 1)[0];
  };

  Category.findOne = (f = {}) =>
    makeChain(db.categories, async () =>
      db.categories.find((c) => matchFilter(c, f)) || null
    );
  Category.findById = (id) =>
    makeChain(db.categories, async () =>
      db.categories.find((c) => String(c._id) === String(id)) || null
    );
  Category.create = async (d) => {
    const doc = { _id: oid(), description: "", ...d, createdAt: new Date(), updatedAt: new Date() };
    db.categories.push(doc);
    return { ...doc };
  };

  Blog.find = (f = {}) =>
    makeChain(db.blogs, async () => db.blogs.filter((b) => matchFilter(b, f)));
  Blog.findOne = (f = {}) =>
    makeChain(db.blogs, async () => db.blogs.find((b) => matchFilter(b, f)) || null);
  Blog.findById = (id) =>
    makeChain(db.blogs, async () => db.blogs.find((b) => String(b._id) === String(id)) || null);
  Blog.create = async (d) => {
    const doc = {
      _id: oid(),
      views: 0,
      isFeatured: false,
      readingTime: 1,
      tags: [],
      coverImage: "",
      publishedAt: null,
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.blogs.push(doc);
    return { ...doc };
  };
  Blog.findByIdAndDelete = async (id) => {
    const idx = db.blogs.findIndex((b) => String(b._id) === String(id));
    return idx === -1 ? null : db.blogs.splice(idx, 1)[0];
  };
  Blog.deleteMany = async (f = {}) => {
    let deletedCount = 0;
    for (let i = db.blogs.length - 1; i >= 0; i--) {
      if (matchFilter(db.blogs[i], f)) {
        db.blogs.splice(i, 1);
        deletedCount++;
      }
    }
    return { deletedCount };
  };

  Like.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.likes.push(doc);
    return doc;
  };
  Like.deleteMany = async (f = {}) => {
    let deletedCount = 0;
    for (let i = db.likes.length - 1; i >= 0; i--) {
      if (matchFilter(db.likes[i], f)) {
        db.likes.splice(i, 1);
        deletedCount++;
      }
    }
    return { deletedCount };
  };

  Comment.find = (f = {}) =>
    makeChain(db.comments, async () => db.comments.filter((c) => matchFilter(c, f)));
  Comment.countDocuments = async (f = {}) =>
    db.comments.filter((c) => matchFilter(c, f)).length;
  Comment.findById = (id) =>
    makeChain(db.comments, async () =>
      db.comments.find((c) => String(c._id) === String(id)) || null
    );
  Comment.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date(), updatedAt: new Date() };
    db.comments.push(doc);
    return { ...doc };
  };
  Comment.findByIdAndDelete = async (id) => {
    const idx = db.comments.findIndex((c) => String(c._id) === String(id));
    return idx === -1 ? null : db.comments.splice(idx, 1)[0];
  };
  Comment.deleteMany = async (f = {}) => {
    let deletedCount = 0;
    for (let i = db.comments.length - 1; i >= 0; i--) {
      if (matchFilter(db.comments[i], f)) {
        db.comments.splice(i, 1);
        deletedCount++;
      }
    }
    return { deletedCount };
  };

  Bookmark.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.bookmarks.push(doc);
    return doc;
  };
  Bookmark.deleteMany = async (f = {}) => {
    let deletedCount = 0;
    for (let i = db.bookmarks.length - 1; i >= 0; i--) {
      if (matchFilter(db.bookmarks[i], f)) {
        db.bookmarks.splice(i, 1);
        deletedCount++;
      }
    }
    return { deletedCount };
  };
}

async function testTransactionHelper() {
  // 1. Disconnected fallback
  const fallback = await runWithTransactionFallback(async (session) => {
    assert.strictEqual(session, null);
    return "ok";
  });
  assert.deepStrictEqual(fallback, { result: "ok", transactional: false });

  // 2. Unsupported transaction error fallback when readyState === 1
  const origReady = mongoose.connection.readyState;
  const origStartSession = mongoose.startSession;
  Object.defineProperty(mongoose.connection, "readyState", {
    value: 1,
    configurable: true,
  });
  mongoose.startSession = async () => ({
    withTransaction: async () => {
      const err = new Error("Transaction numbers are only allowed on a replica set member");
      err.code = 20;
      throw err;
    },
    endSession: async () => {},
  });

  try {
    const res = await runWithTransactionFallback(async (session) => {
      assert.strictEqual(session, null);
      return 42;
    });
    assert.deepStrictEqual(res, { result: 42, transactional: false });
  } finally {
    Object.defineProperty(mongoose.connection, "readyState", {
      value: origReady,
      configurable: true,
    });
    mongoose.startSession = origStartSession;
  }
}

async function runSuite() {
  await testTransactionHelper();
  installStubs();

  const initialHash = await bcrypt.hash("StartPass123", 10);
  const admin = await User.create({
    name: "Completion Admin",
    email: "compadmin@example.com",
    password: initialHash,
    role: "admin",
    status: "active",
  });
  const alice = await User.create({
    name: "Alice Author",
    email: "alice.comp@example.com",
    password: initialHash,
    role: "user",
    status: "active",
  });
  const bob = await User.create({
    name: "Bob Reader",
    email: "bob.comp@example.com",
    password: initialHash,
    role: "user",
    status: "active",
  });
  const suspended = await User.create({
    name: "Suspended User",
    email: "suspended.comp@example.com",
    password: initialHash,
    role: "user",
    status: "suspended",
  });
  const category = await Category.create({
    name: "Backend",
    slug: "backend",
    description: "Backend systems",
  });

  const { generateToken } = require("../utils/tokenUtils");
  const adminToken = generateToken(admin._id);
  let aliceToken = generateToken(alice._id);
  let bobToken = generateToken(bob._id);

  const srv = http.createServer(app);
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${srv.address().port}`;

  async function reqJson(urlPath, opts = {}) {
    const res = await fetch(`${base}${urlPath}`, {
      signal: AbortSignal.timeout(5000),
      ...opts,
      headers: {
        "Content-Type": "application/json",
        ...(opts.headers || {}),
      },
    });
    const data = await res.json();
    return { status: res.status, data, headers: res.headers };
  }

  try {
    // 1. Logout endpoint (unauthenticated backward compat + authenticated token revocation + legacy user/token)
    const logoutAnonRes = await reqJson("/api/auth/logout", { method: "POST" });
    assert.strictEqual(logoutAnonRes.status, 200);
    assert.strictEqual(logoutAnonRes.data.success, true);
    assert.strictEqual(logoutAnonRes.data.data.serverSideRevocation, false);

    // Legacy user without tokenVersion field & legacy JWT without tv claim works until revoked
    const legacyUser = await User.create({
      name: "Legacy User",
      email: "legacy.comp@example.com",
      password: initialHash,
      role: "user",
      status: "active",
    });
    delete db.users.find((u) => String(u._id) === String(legacyUser._id)).tokenVersion;
    const jwt = require("jsonwebtoken");
    const legacyJwt = jwt.sign(
      { id: String(legacyUser._id) },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${legacyJwt}` },
        })
      ).status,
      200
    );

    const legacyLogout = await reqJson("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${legacyJwt}` },
    });
    assert.strictEqual(legacyLogout.status, 200);
    assert.strictEqual(legacyLogout.data.data.serverSideRevocation, true);
    assert.strictEqual(legacyLogout.data.data.revoked, true);

    // Old legacy JWT is rejected after logout, and re-logout is safely idempotent
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${legacyJwt}` },
        })
      ).status,
      401
    );
    const repeatLogout = await reqJson("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${legacyJwt}` },
    });
    assert.strictEqual(repeatLogout.status, 200);
    assert.strictEqual(repeatLogout.data.data.serverSideRevocation, false);

    // New login after logout issues working token; expired/malformed tv/suspended rejected
    const legacyRelogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "legacy.comp@example.com",
        password: "StartPass123",
      }),
    });
    assert.strictEqual(legacyRelogin.status, 200);
    const freshLegacyToken = legacyRelogin.data.data.token;
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${freshLegacyToken}` },
        })
      ).status,
      200
    );

    const badTvJwt = jwt.sign(
      { id: String(legacyUser._id), tv: -1 },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${badTvJwt}` },
        })
      ).status,
      401
    );
    const expiredJwt = jwt.sign(
      { id: String(legacyUser._id), tv: 1 },
      process.env.JWT_SECRET,
      { expiresIn: "-1s" }
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${expiredJwt}` },
        })
      ).status,
      401
    );
    const suspendedJwt = generateToken(suspended._id, 0);
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${suspendedJwt}` },
        })
      ).status,
      403
    );

    // 2. Password Change
    assert.strictEqual(
      (
        await reqJson("/api/auth/change-password", {
          method: "PUT",
          body: JSON.stringify({
            currentPassword: "StartPass123",
            newPassword: "NewStrongPass9",
          }),
        })
      ).status,
      401
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/change-password", {
          method: "PUT",
          headers: { Authorization: `Bearer ${aliceToken}` },
          body: JSON.stringify({
            currentPassword: "StartPass123",
            newPassword: "weak",
          }),
        })
      ).status,
      400
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/change-password", {
          method: "PUT",
          headers: { Authorization: `Bearer ${aliceToken}` },
          body: JSON.stringify({
            currentPassword: "WrongPassword1",
            newPassword: "NewStrongPass9",
          }),
        })
      ).status,
      401
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/change-password", {
          method: "PUT",
          headers: { Authorization: `Bearer ${aliceToken}` },
          body: JSON.stringify({
            currentPassword: "StartPass123",
            newPassword: "StartPass123",
          }),
        })
      ).status,
      400
    );

    const pwChangeOk = await reqJson("/api/auth/change-password", {
      method: "PUT",
      headers: { Authorization: `Bearer ${aliceToken}` },
      body: JSON.stringify({
        currentPassword: "StartPass123",
        newPassword: "NewStrongPass9",
      }),
    });
    assert.strictEqual(pwChangeOk.status, 200);
    assert.strictEqual(pwChangeOk.headers.get("ratelimit-limit"), "10");
    assert(!JSON.stringify(pwChangeOk.data).includes("$2"));

    // Verify old password rejected & new password accepted
    assert.strictEqual(
      (
        await reqJson("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: "alice.comp@example.com",
            password: "StartPass123",
          }),
        })
      ).status,
      401
    );
    const aliceNewLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "alice.comp@example.com",
        password: "NewStrongPass9",
      }),
    });
    assert.strictEqual(aliceNewLogin.status, 200);

    // Old token rejected after password change; newly logged-in token works
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${aliceToken}` },
        })
      ).status,
      401
    );
    aliceToken = aliceNewLogin.data.data.token;
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${aliceToken}` },
        })
      ).status,
      200
    );

    // 3. Password Reset (forgot-password + reset-password)
    const missingAccountReset = await reqJson("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: "nobody.exists@example.com" }),
    });
    assert.strictEqual(missingAccountReset.status, 200);
    assert.strictEqual(missingAccountReset.data.data.emailConfigured, false);

    // Capture deterministic raw token generated inside forgot-password
    const rawResetToken = "a".repeat(64);
    const origRandomBytes = crypto.randomBytes;
    crypto.randomBytes = () => Buffer.from(rawResetToken, "hex");
    let forgotOk;
    try {
      forgotOk = await reqJson("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: "bob.comp@example.com" }),
      });
    } finally {
      crypto.randomBytes = origRandomBytes;
    }

    assert.strictEqual(forgotOk.status, 200);
    assert.strictEqual(forgotOk.headers.get("ratelimit-limit"), "5");
    assert.strictEqual(forgotOk.data.data.emailConfigured, false);
    assert(!JSON.stringify(forgotOk.data).includes(rawResetToken));

    const bobInDb = db.users.find((u) => String(u._id) === String(bob._id));
    assert.ok(bobInDb.passwordResetTokenHash);
    assert.notStrictEqual(bobInDb.passwordResetTokenHash, rawResetToken);
    assert.ok(new Date(bobInDb.passwordResetExpiresAt).getTime() > Date.now());

    // Invalid & weak checks
    assert.strictEqual(
      (
        await reqJson("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            token: "wrong-token",
            newPassword: "ResetPassword9",
          }),
        })
      ).status,
      400
    );

    // Valid single-use reset
    const resetOk = await reqJson("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({
        token: rawResetToken,
        newPassword: "ResetPassword9",
      }),
    });
    assert.strictEqual(resetOk.status, 200);
    const bobAfterReset = db.users.find((u) => String(u._id) === String(bob._id));
    assert.strictEqual(bobAfterReset.passwordResetTokenHash, null);
    assert.strictEqual(bobAfterReset.passwordResetExpiresAt, null);

    // Reuse of consumed token fails
    assert.strictEqual(
      (
        await reqJson("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            token: rawResetToken,
            newPassword: "AnotherPassword9",
          }),
        })
      ).status,
      400
    );

    // Expired token rejected
    const expiredRaw = "b".repeat(64);
    bobAfterReset.passwordResetTokenHash = crypto
      .createHash("sha256")
      .update(expiredRaw)
      .digest("hex");
    bobAfterReset.passwordResetExpiresAt = new Date(Date.now() - 1000);
    assert.strictEqual(
      (
        await reqJson("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            token: expiredRaw,
            newPassword: "ExpiredPassword9",
          }),
        })
      ).status,
      400
    );
    bobAfterReset.passwordResetTokenHash = null;
    bobAfterReset.passwordResetExpiresAt = null;

    // Suspended user token rejected with 403
    const suspRaw = "c".repeat(64);
    const suspInDb = db.users.find((u) => String(u._id) === String(suspended._id));
    suspInDb.passwordResetTokenHash = crypto
      .createHash("sha256")
      .update(suspRaw)
      .digest("hex");
    suspInDb.passwordResetExpiresAt = new Date(Date.now() + 60000);
    assert.strictEqual(
      (
        await reqJson("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            token: suspRaw,
            newPassword: "ValidPassword9",
          }),
        })
      ).status,
      403
    );

    // Forgot-password rate limit (5 / 15m IP limiter -> 2 already sent, 3 more allowed, 6th triggers 429)
    for (let i = 0; i < 3; i++) {
      const ok = await reqJson("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: "nobody2@example.com" }),
      });
      assert.strictEqual(ok.status, 200);
    }
    const resetLimited = await reqJson("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: "alice.comp@example.com" }),
    });
    assert.strictEqual(resetLimited.status, 429);

    // Old token rejected after password reset; new login with ResetPassword9 works
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${bobToken}` },
        })
      ).status,
      401
    );
    const bobNewLogin = await reqJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "bob.comp@example.com",
        password: "ResetPassword9",
      }),
    });
    assert.strictEqual(bobNewLogin.status, 200);
    bobToken = bobNewLogin.data.data.token;
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${bobToken}` },
        })
      ).status,
      200
    );

    // 4. Author Blog Deletion Cascade
    const aliceBlog = await Blog.create({
      title: "Alice Cascade Article",
      slug: "alice-cascade-article",
      excerpt: "Excerpt for cascade deletion verification.",
      content: "Full article content for cascade deletion test.",
      author: alice._id,
      category: category._id,
      status: "published",
      publishedAt: new Date(),
    });
    await Comment.create({
      blog: aliceBlog._id,
      author: bob._id,
      content: "Bob comment on Alice blog",
      status: "active",
    });
    await Like.create({ blog: aliceBlog._id, user: bob._id });
    await Bookmark.create({ blog: aliceBlog._id, user: bob._id });

    // Non-owner cannot delete
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${aliceBlog._id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${bobToken}` },
        })
      ).status,
      403
    );
    assert.strictEqual(db.blogs.length, 1);

    // Owner deletes -> blog + comments + likes + bookmarks all cleaned up
    const authorDel = await reqJson(`/api/blogs/${aliceBlog._id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.strictEqual(authorDel.status, 200);
    assert.strictEqual(authorDel.data.data.cleanup.deletedComments, 1);
    assert.strictEqual(authorDel.data.data.cleanup.deletedLikes, 1);
    assert.strictEqual(authorDel.data.data.cleanup.deletedBookmarks, 1);
    assert.strictEqual(db.blogs.length, 0);
    assert.strictEqual(db.comments.length, 0);
    assert.strictEqual(db.likes.length, 0);
    assert.strictEqual(db.bookmarks.length, 0);

    // 5. Admin Comment Moderation
    const targetBlog = await Blog.create({
      title: "Moderation Target Blog",
      slug: "moderation-target-blog",
      excerpt: "Excerpt for comment moderation tests.",
      content: "Content for comment moderation.",
      author: bob._id,
      category: category._id,
      status: "published",
      publishedAt: new Date(),
    });
    const c1 = await Comment.create({
      blog: targetBlog._id,
      author: alice._id,
      content: "Insightful post about architecture!",
      status: "active",
    });
    const c2 = await Comment.create({
      blog: targetBlog._id,
      author: bob._id,
      content: "Spam link check comment",
      status: "active",
    });

    // Normal user denied access to admin comment moderation
    assert.strictEqual(
      (
        await reqJson("/api/admin/comments", {
          headers: { Authorization: `Bearer ${aliceToken}` },
        })
      ).status,
      403
    );
    assert.strictEqual(
      (
        await reqJson(`/api/admin/comments/${c1._id}/hide`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${aliceToken}` },
        })
      ).status,
      403
    );

    // Admin list, search, view
    const adminCommentsList = await reqJson("/api/admin/comments?search=Spam", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminCommentsList.status, 200);
    assert.strictEqual(adminCommentsList.data.data.comments.length, 1);
    assert(!JSON.stringify(adminCommentsList.data).includes("$2"));

    assert.strictEqual(
      (
        await reqJson(`/api/admin/comments/${c2._id}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status,
      200
    );

    // Hide c2 -> hidden from public GET /api/blogs/:blogId/comments
    const hideRes = await reqJson(`/api/admin/comments/${c2._id}/hide`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(hideRes.status, 200);
    assert.strictEqual(hideRes.data.data.comment.status, "hidden");

    const publicAfterHide = await reqJson(`/api/blogs/${targetBlog._id}/comments`);
    assert.strictEqual(publicAfterHide.status, 200);
    assert.strictEqual(publicAfterHide.data.data.comments.length, 1);

    // Restore c2 -> visible again publicly
    const restoreRes = await reqJson(`/api/admin/comments/${c2._id}/restore`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(restoreRes.status, 200);
    assert.strictEqual(restoreRes.data.data.comment.status, "active");
    assert.strictEqual(
      (await reqJson(`/api/blogs/${targetBlog._id}/comments`)).data.data.comments.length,
      2
    );

    // PATCH /status & DELETE
    assert.strictEqual(
      (
        await reqJson(`/api/admin/comments/${c2._id}/status`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: "hidden" }),
        })
      ).status,
      200
    );
    assert.strictEqual(
      (
        await reqJson(`/api/admin/comments/${c2._id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status,
      200
    );
    assert.strictEqual(db.comments.length, 1);

    // Existing user comment ownership preserved
    assert.strictEqual(
      (
        await reqJson(`/api/comments/${c1._id}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${bobToken}` },
          body: JSON.stringify({ content: "Bob tries to hijack" }),
        })
      ).status,
      403
    );
    assert.strictEqual(
      (
        await reqJson(`/api/comments/${c1._id}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${aliceToken}` },
          body: JSON.stringify({ content: "Alice edited own comment" }),
        })
      ).status,
      200
    );

    // 6. Admin User Deletion (self-delete guard + cascade cleanup)
    assert.strictEqual(
      (
        await reqJson(`/api/admin/users/${bob._id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${aliceToken}` },
        })
      ).status,
      403
    );
    assert.strictEqual(
      (
        await reqJson(`/api/admin/users/${admin._id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status,
      400
    );

    // Give Alice an authored blog + Bob engagement + Alice comment on Bob's blog
    const aliceSecondBlog = await Blog.create({
      title: "Alice Second Blog",
      slug: "alice-second-blog",
      excerpt: "Another post by Alice.",
      content: "Content.",
      author: alice._id,
      category: category._id,
      status: "published",
      publishedAt: new Date(),
    });
    await Like.create({ blog: aliceSecondBlog._id, user: bob._id });
    await Like.create({ blog: targetBlog._id, user: alice._id });
    await Bookmark.create({ blog: targetBlog._id, user: alice._id });
    await Comment.create({
      blog: aliceSecondBlog._id,
      author: bob._id,
      content: "Comment on Alice blog",
      status: "active",
    });

    const delAlice = await reqJson(`/api/admin/users/${alice._id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(delAlice.status, 200);
    assert(!JSON.stringify(delAlice.data).includes("$2"));
    assert.strictEqual(delAlice.data.data.cleanup.deletedBlogs, 1);
    assert.strictEqual(delAlice.data.data.cleanup.deletedComments, 2);
    assert.strictEqual(delAlice.data.data.cleanup.deletedLikes, 2);
    assert.strictEqual(delAlice.data.data.cleanup.deletedBookmarks, 1);

    // Bob's own blog & admin user remain untouched
    assert.strictEqual(db.users.some((u) => String(u._id) === String(alice._id)), false);
    assert.strictEqual(db.users.some((u) => String(u._id) === String(bob._id)), true);
    assert.strictEqual(db.blogs.length, 1);
    assert.strictEqual(String(db.blogs[0]._id), String(targetBlog._id));

    // 7. Phase 4A: Unified Password Policy on Registration + Backward-Compatible Login
    const { register: registerHandler } = require("../controllers/authController");

    async function invokeRegister(passwordValue, suffix) {
      let forwardedError = null;
      let statusCode = 0;
      let body = null;
      const req = {
        body: {
          name: `Policy User ${suffix}`,
          email: `policy-${suffix}@example.com`,
          ...(passwordValue === Symbol.for("omit") ? {} : { password: passwordValue }),
        },
      };
      const res = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(payload) {
          body = payload;
          return this;
        },
      };
      await registerHandler(req, res, (err) => {
        forwardedError = err;
      });
      return { forwardedError, statusCode, body };
    }

    // Missing password rejected
    const missingPw = await invokeRegister(Symbol.for("omit"), "missing");
    assert.strictEqual(missingPw.forwardedError?.statusCode, 400);
    assert.match(missingPw.forwardedError?.message || "", /between 8 and 128 characters/i);

    // 7-character password rejected
    const shortPw = await invokeRegister("Abcdef1", "7chars");
    assert.strictEqual(shortPw.forwardedError?.statusCode, 400);
    assert.match(shortPw.forwardedError?.message || "", /between 8 and 128 characters/i);

    // Letters without numbers rejected
    const lettersOnlyPw = await invokeRegister("Abcdefgh", "letters");
    assert.strictEqual(lettersOnlyPw.forwardedError?.statusCode, 400);
    assert.match(lettersOnlyPw.forwardedError?.message || "", /letter and one number/i);

    // Numbers without letters rejected
    const numbersOnlyPw = await invokeRegister("12345678", "numbers");
    assert.strictEqual(numbersOnlyPw.forwardedError?.statusCode, 400);
    assert.match(numbersOnlyPw.forwardedError?.message || "", /letter and one number/i);

    // Non-English letters + digits without ASCII A-Z/a-z rejected
    const nonAsciiPw = await invokeRegister("αβγδεζη1", "nonascii");
    assert.strictEqual(nonAsciiPw.forwardedError?.statusCode, 400);
    assert.match(nonAsciiPw.forwardedError?.message || "", /letter and one number/i);

    // 129-character password rejected
    const overlongPw = await invokeRegister(`A1${"a".repeat(127)}`, "129chars");
    assert.strictEqual(overlongPw.forwardedError?.statusCode, 400);
    assert.match(overlongPw.forwardedError?.message || "", /between 8 and 128 characters/i);

    // 8-character valid password accepted (real HTTP endpoint)
    const reg8Res = await reqJson("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Valid Eight",
        email: "valid8.policy@example.com",
        password: "Abcdef12",
      }),
    });
    assert.strictEqual(reg8Res.status, 201);
    assert.strictEqual(reg8Res.data.success, true);

    // 128-character valid password accepted (real HTTP endpoint)
    const reg128Res = await reqJson("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Valid Max",
        email: "valid128.policy@example.com",
        password: `A1${"a".repeat(126)}`,
      }),
    });
    assert.strictEqual(reg128Res.status, 201);
    assert.strictEqual(reg128Res.data.success, true);

    // HTTP rejection check on /api/v1/auth/register with weak 7-char password
    const reg7Http = await reqJson("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Too Short",
        email: "short7.policy@example.com",
        password: "Abcdef1",
      }),
    });
    assert.strictEqual(reg7Http.status, 400);

    // Backward-compatible login for pre-existing account with legacy 6-character letters-only password
    const legacyWeakHash = await bcrypt.hash("legacy", 10);
    await User.create({
      name: "Preexisting Legacy",
      email: "preexisting.legacy@example.com",
      password: legacyWeakHash,
      role: "user",
      status: "active",
    });
    const legacyLoginRes = await reqJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "preexisting.legacy@example.com",
        password: "legacy",
      }),
    });
    assert.strictEqual(legacyLoginRes.status, 200);
    assert.strictEqual(legacyLoginRes.data.success, true);
    assert(legacyLoginRes.data.data.token);

    console.log("ALL FINAL COMPLETION MILESTONE 1 BACKEND TESTS PASSED.");
  } finally {
    srv.closeAllConnections?.();
    srv.close();
  }
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
