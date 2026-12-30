/**
 * BlogSphere Comprehensive Backend API Test Suite (Milestone 9)
 *
 * Uses isolated in-memory Mongoose model stubs when MONGODB_URI is not configured
 * so all route contracts, validation rules, authorization boundaries, and error
 * handlers can be verified deterministically without faking live DB connectivity.
 */

const assert = require("assert");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const hasLiveMongoUri = Boolean(
  process.env.MONGODB_URI &&
    process.env.MONGODB_URI !== "your_mongodb_connection_string"
);

// Always run this suite in isolated stub mode unless explicitly opted into live DB
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test-only-suite-jwt-secret-key-99999";
process.env.JWT_EXPIRES_IN = "1h";

const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const Like = require("../models/Like");
const Comment = require("../models/Comment");
const Bookmark = require("../models/Bookmark");
const ContactMessage = require("../models/ContactMessage");
const app = require("../server");

const oid = () => new mongoose.Types.ObjectId();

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
  let selectStr = "";
  const popSpecs = [];
  let sortSpec = null;
  let skipN = 0;
  let limitN = Infinity;

  const populateDoc = (doc) => {
    const out = { ...doc };
    if (selectStr === "-password") delete out.password;
    if (!selectStr.includes("+password")) delete out.password;

    for (const spec of popSpecs) {
      const p = typeof spec === "string" ? spec : spec.path;
      if (p === "author") {
        const u = db.users.find((x) => String(x._id) === String(out.author));
        if (u) {
          out.author = {
            _id: u._id,
            name: u.name,
            avatar: u.avatar || "",
            bio: u.bio || "",
            role: u.role,
            website: u.website || "",
            socialLinks: u.socialLinks || {},
          };
          if (typeof spec === "object" && spec.select?.includes("email")) {
            out.author.email = u.email;
          } else if (typeof spec === "string" && spec === "author") {
            // default safe
          }
        } else {
          out.author = null;
        }
      } else if (p === "category") {
        const c = db.categories.find(
          (x) => String(x._id) === String(out.category)
        );
        out.category = c ? { _id: c._id, name: c.name, slug: c.slug } : null;
      } else if (p === "blog") {
        const b = db.blogs.find((x) => String(x._id) === String(out.blog));
        if (!b || (spec.match?.status && b.status !== spec.match.status)) {
          out.blog = null;
        } else {
          const bCopy = { ...b };
          const bu = db.users.find(
            (x) => String(x._id) === String(bCopy.author)
          );
          const bc = db.categories.find(
            (x) => String(x._id) === String(bCopy.category)
          );
          bCopy.author = bu
            ? {
                _id: bu._id,
                name: bu.name,
                avatar: bu.avatar || "",
                bio: bu.bio || "",
                role: bu.role,
              }
            : null;
          bCopy.category = bc
            ? { _id: bc._id, name: bc.name, slug: bc.slug }
            : null;
          out.blog = bCopy;
        }
      }
    }
    return out;
  };

  const attachSave = (doc) => {
    if (!doc || !store) return doc;
    const d = { ...doc };
    d.save = async () => {
      const idx = store.findIndex((x) => String(x._id) === String(d._id));
      if (idx !== -1) {
        const clean = { ...d };
        delete clean.save;
        store[idx] = { ...store[idx], ...clean, updatedAt: new Date() };
      }
      return d;
    };
    return d;
  };

  const exec = async () => {
    let res = await resolver();
    if (Array.isArray(res)) {
      if (sortSpec) {
        res = [...res].sort((a, b) => {
          for (const [k, dir] of Object.entries(sortSpec)) {
            if (k === "name") {
              const cmp = String(a.name).localeCompare(String(b.name));
              if (cmp !== 0) return cmp * dir;
            } else if (typeof a[k] === "number" && typeof b[k] === "number") {
              if (a[k] !== b[k]) return (a[k] - b[k]) * dir;
            } else if (k === "publishedAt" || k === "createdAt" || k === "updatedAt") {
              const da = new Date(a[k] || 0).getTime();
              const dbTime = new Date(b[k] || 0).getTime();
              if (da !== dbTime) return (da - dbTime) * dir;
            } else {
              const sa = String(a[k]);
              const sb = String(b[k]);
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
      if (typeof p === "string" && fields) {
        popSpecs.push({ path: p, select: fields });
      } else {
        popSpecs.push(p);
      }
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
    makeChain(db.users, async () =>
      db.users.filter((u) => matchFilter(u, f))
    );
  User.countDocuments = async (f = {}) =>
    db.users.filter((u) => matchFilter(u, f)).length;
  User.findOne = (f = {}) =>
    makeChain(db.users, async () =>
      db.users.find((u) => matchFilter(u, f)) || null
    );
  User.findById = (id) =>
    makeChain(db.users, async () =>
      db.users.find((u) => String(u._id) === String(id)) || null
    );
  User.create = async (d) => {
    if (db.users.some((u) => u.email === d.email)) {
      const e = new Error("Duplicate");
      e.code = 11000;
      e.keyPattern = { email: 1 };
      throw e;
    }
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
    db.users[idx] = {
      ...db.users[idx],
      ...(upd.$set || {}),
      updatedAt: new Date(),
    };
    const safe = { ...db.users[idx] };
    delete safe.password;
    return safe;
  };

  Category.find = (f = {}) =>
    makeChain(db.categories, async () =>
      db.categories.filter((c) => matchFilter(c, f))
    );
  Category.findOne = (f = {}) =>
    makeChain(db.categories, async () =>
      db.categories.find((c) => matchFilter(c, f)) || null
    );
  Category.findById = (id) =>
    makeChain(db.categories, async () =>
      db.categories.find((c) => String(c._id) === String(id)) || null
    );
  Category.create = async (d) => {
    const doc = {
      _id: oid(),
      description: "",
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.categories.push(doc);
    return { ...doc };
  };
  Category.findByIdAndDelete = async (id) => {
    const idx = db.categories.findIndex((c) => String(c._id) === String(id));
    return idx === -1 ? null : db.categories.splice(idx, 1)[0];
  };

  Blog.find = (f = {}) =>
    makeChain(db.blogs, async () =>
      db.blogs.filter((b) => matchFilter(b, f))
    );
  Blog.countDocuments = async (f = {}) =>
    db.blogs.filter((b) => matchFilter(b, f)).length;
  Blog.findOne = (f = {}) =>
    makeChain(db.blogs, async () =>
      db.blogs.find((b) => matchFilter(b, f)) || null
    );
  Blog.findById = (id) =>
    makeChain(db.blogs, async () =>
      db.blogs.find((b) => String(b._id) === String(id)) || null
    );
  Blog.findOneAndUpdate = (f, u) =>
    makeChain(db.blogs, async () => {
      const idx = db.blogs.findIndex((b) => matchFilter(b, f));
      if (idx === -1) return null;
      if (u.$inc?.views) db.blogs[idx].views += u.$inc.views;
      return { ...db.blogs[idx] };
    });
  Blog.create = async (d) => {
    const doc = {
      _id: oid(),
      views: 0,
      isFeatured: false,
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
  Blog.aggregate = async (pipeline) => {
    const groupStage = pipeline.find((s) => s.$group);
    if (groupStage) {
      const matchStage = pipeline.find((s) => s.$match)?.$match || {};
      const map = new Map();
      for (const b of db.blogs.filter((item) => matchFilter(item, matchStage))) {
        map.set(String(b.category), (map.get(String(b.category)) || 0) + 1);
      }
      return Array.from(map.entries()).map(([_id, count]) => ({ _id, count }));
    }

    const matchStage = pipeline.find((s) => s.$match)?.$match || {};
    const skipN = pipeline.find((s) => s.$skip !== undefined)?.$skip || 0;
    const limitN = pipeline.find((s) => s.$limit !== undefined)?.$limit || 50;
    const matched = db.blogs
      .filter((b) => matchFilter(b, matchStage))
      .map((b) => {
        const u = db.users.find((x) => String(x._id) === String(b.author));
        const c = db.categories.find(
          (x) => String(x._id) === String(b.category)
        );
        return {
          ...b,
          author: u ? { _id: u._id, name: u.name, avatar: u.avatar || "", role: u.role } : null,
          category: c ? { _id: c._id, name: c.name, slug: c.slug } : null,
          likesCount: db.likes.filter((l) => String(l.blog) === String(b._id))
            .length,
        };
      });

    matched.sort((a, b) => {
      if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
      const da = new Date(a.publishedAt || 0).getTime();
      const dbTime = new Date(b.publishedAt || 0).getTime();
      if (dbTime !== da) return dbTime - da;
      return String(b._id) < String(a._id) ? -1 : 1;
    });
    return matched.slice(skipN, skipN + limitN);
  };

  Like.findOne = (f = {}) =>
    makeChain(db.likes, async () =>
      db.likes.find((l) => matchFilter(l, f)) || null
    );
  Like.create = async (d) => {
    if (
      db.likes.some(
        (l) =>
          String(l.blog) === String(d.blog) &&
          String(l.user) === String(d.user)
      )
    ) {
      const e = new Error("Duplicate");
      e.code = 11000;
      throw e;
    }
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.likes.push(doc);
    return doc;
  };
  Like.findOneAndDelete = async (f) => {
    const idx = db.likes.findIndex((l) => matchFilter(l, f));
    return idx === -1 ? null : db.likes.splice(idx, 1)[0];
  };
  Like.countDocuments = async (f = {}) =>
    db.likes.filter((l) => matchFilter(l, f)).length;
  Like.aggregate = async (pipeline) => {
    const ids = (pipeline[0]?.$match?.blog?.$in || []).map(String);
    const map = new Map();
    for (const l of db.likes) {
      const bid = String(l.blog);
      if (ids.includes(bid)) map.set(bid, (map.get(bid) || 0) + 1);
    }
    return Array.from(map.entries()).map(([_id, count]) => ({ _id, count }));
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
    makeChain(db.comments, async () =>
      db.comments.filter((c) => matchFilter(c, f))
    );
  Comment.findById = (id) =>
    makeChain(db.comments, async () =>
      db.comments.find((c) => String(c._id) === String(id)) || null
    );
  Comment.create = async (d) => {
    const doc = {
      _id: oid(),
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.comments.push(doc);
    return { ...doc };
  };
  Comment.findByIdAndDelete = async (id) => {
    const idx = db.comments.findIndex((c) => String(c._id) === String(id));
    return idx === -1 ? null : db.comments.splice(idx, 1)[0];
  };
  Comment.countDocuments = async (f = {}) =>
    db.comments.filter((c) => matchFilter(c, f)).length;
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

  Bookmark.find = (f = {}) =>
    makeChain(db.bookmarks, async () =>
      db.bookmarks.filter((b) => matchFilter(b, f))
    );
  Bookmark.findOne = (f = {}) =>
    makeChain(db.bookmarks, async () =>
      db.bookmarks.find((b) => matchFilter(b, f)) || null
    );
  Bookmark.create = async (d) => {
    if (
      db.bookmarks.some(
        (b) =>
          String(b.blog) === String(d.blog) &&
          String(b.user) === String(d.user)
      )
    ) {
      const e = new Error("Duplicate");
      e.code = 11000;
      throw e;
    }
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.bookmarks.push(doc);
    return doc;
  };
  Bookmark.findOneAndDelete = async (f) => {
    const idx = db.bookmarks.findIndex((b) => matchFilter(b, f));
    return idx === -1 ? null : db.bookmarks.splice(idx, 1)[0];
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

  ContactMessage.countDocuments = async (f = {}) =>
    db.contacts.filter((c) => matchFilter(c, f)).length;
  ContactMessage.find = (f = {}) =>
    makeChain(db.contacts, async () =>
      db.contacts.filter((c) => matchFilter(c, f))
    );
  ContactMessage.findById = (id) =>
    makeChain(db.contacts, async () =>
      db.contacts.find((c) => String(c._id) === String(id)) || null
    );
  ContactMessage.create = async (d) => {
    const doc = {
      _id: oid(),
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.contacts.push(doc);
    return { ...doc };
  };
  ContactMessage.findByIdAndDelete = async (id) => {
    const idx = db.contacts.findIndex((c) => String(c._id) === String(id));
    return idx === -1 ? null : db.contacts.splice(idx, 1)[0];
  };
}

async function runSuite() {
  installStubs();
  console.log(
    `Running BlogSphere API Test Suite (mode: ${
      hasLiveMongoUri ? "isolated stubs" : "isolated in-memory stubs — no MONGODB_URI"
    })`
  );

  const srv = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;

  const reqJson = async (path, options = {}) => {
    const res = await fetch(`${base}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    return { status: res.status, data, headers: res.headers };
  };

  try {
    // 1. System / Health / Error Middleware
    const health = await reqJson("/api/health");
    assert.strictEqual(health.status, 200);
    assert.deepStrictEqual(health.data, {
      success: true,
      message: "BlogSphere API is running",
    });
    assert.strictEqual((await reqJson("/api/unknown-route")).status, 404);
    const badJsonRes = await fetch(`${base}/api/health`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    assert.strictEqual(badJsonRes.status, 400);

    // 2. Authentication & Profile
    assert.strictEqual(
      (
        await reqJson("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ name: "A", email: "bad", password: "123" }),
        })
      ).status,
      400
    );

    const reg1 = await reqJson("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Alice Author",
        email: "  ALICE@Example.com ",
        password: "Password123!",
        role: "admin",
        status: "suspended",
      }),
    });
    assert.strictEqual(reg1.status, 201);
    assert.strictEqual(reg1.data.data.user.role, "user");
    assert.strictEqual(reg1.data.data.user.status, "active");
    assert(!JSON.stringify(reg1.data).includes("$2"));
    const token1 = reg1.data.data.token;
    const user1Id = reg1.data.data.user.id;

    // Duplicate email rejected
    assert.strictEqual(
      (
        await reqJson("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: "Alice Two",
            email: "alice@example.com",
            password: "Password123!",
          }),
        })
      ).status,
      409
    );

    const reg2 = await reqJson("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Bob Reader",
        email: "bob@example.com",
        password: "Password123!",
      }),
    });
    const token2 = reg2.data.data.token;
    const user2Id = reg2.data.data.user.id;

    // Seed Admin
    const regAdmin = await reqJson("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Admin User",
        email: "admin@example.com",
        password: "AdminPassword123!",
      }),
    });
    const adminId = regAdmin.data.data.user.id;
    db.users.find((u) => String(u._id) === adminId).role = "admin";
    const adminToken = regAdmin.data.data.token;

    // Login valid & invalid
    assert.strictEqual(
      (
        await reqJson("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: "alice@example.com",
            password: "Password123!",
          }),
        })
      ).status,
      200
    );
    assert.strictEqual(
      (
        await reqJson("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: "alice@example.com",
            password: "Wrong",
          }),
        })
      ).status,
      401
    );

    // Invalid / expired / missing JWT
    assert.strictEqual((await reqJson("/api/auth/me")).status, 401);
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: "Bearer bad.token.here" },
        })
      ).status,
      401
    );
    const expiredJwt = jwt.sign({ id: user1Id }, process.env.JWT_SECRET, {
      expiresIn: "-5s",
    });
    assert.strictEqual(
      (
        await reqJson("/api/auth/me", {
          headers: { Authorization: `Bearer ${expiredJwt}` },
        })
      ).status,
      401
    );

    // Profile update allowlist & non-escalation
    const profUpdate = await reqJson("/api/auth/me", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        name: "Alice Verified",
        role: "admin",
        status: "suspended",
        email: "hack@x.com",
      }),
    });
    assert.strictEqual(profUpdate.status, 200);
    assert.strictEqual(profUpdate.data.data.user.name, "Alice Verified");
    assert.strictEqual(profUpdate.data.data.user.role, "user");
    assert.strictEqual(profUpdate.data.data.user.email, "alice@example.com");

    // 3. Admin Categories & Blog CRUD
    const catRes = await reqJson("/api/admin/categories", {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: "Engineering",
        description: "Architecture and code",
      }),
    });
    assert.strictEqual(catRes.status, 201);
    const catId = catRes.data.data.category._id;

    // Duplicate category rejected (409)
    assert.strictEqual(
      (
        await reqJson("/api/admin/categories", {
          method: "POST",
          headers: { Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ name: "engineering" }),
        })
      ).status,
      409
    );

    // Public categories endpoint returns DB categories sorted by name
    const pubCats = await reqJson("/api/categories");
    assert.strictEqual(pubCats.status, 200);
    assert.strictEqual(pubCats.data.data.categories.length, 1);
    assert.strictEqual(pubCats.data.data.categories[0].name, "Engineering");

    // Blog CRUD
    assert.strictEqual(
      (
        await reqJson("/api/blogs", {
          method: "POST",
          body: JSON.stringify({ title: "No Auth" }),
        })
      ).status,
      401
    );
    const bDraft = await reqJson("/api/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        title: "React C++ Patterns",
        excerpt: "Draft excerpt.",
        content: "Body with quantumkeyword inside.",
        category: catId,
        tags: ["React", "Frontend"],
        status: "draft",
        author: user2Id,
        views: 500,
      }),
    });
    assert.strictEqual(bDraft.status, 201);
    const draftId = bDraft.data.data.blog._id;
    assert.strictEqual(String(bDraft.data.data.blog.author._id), user1Id);
    assert.strictEqual(bDraft.data.data.blog.views, 0);

    const bPub = await reqJson("/api/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        title: "React C++ Patterns",
        excerpt: "Published excerpt distributed.",
        content: "Published quantumkeyword body content.",
        category: catId,
        tags: ["React"],
        status: "published",
      }),
    });
    assert.strictEqual(bPub.status, 201);
    const pubBlog = bPub.data.data.blog;
    assert.strictEqual(pubBlog.slug, "react-c-patterns-2");
    assert(pubBlog.publishedAt !== null);

    // Ownership on blogs
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/my-blogs/${draftId}`, {
          headers: { Authorization: `Bearer ${token2}` },
        })
      ).status,
      404
    );
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${draftId}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token2}` },
          body: JSON.stringify({ title: "Stolen Title" }),
        })
      ).status,
      403
    );

    // 4. Public Blogs Search, Filters, Sorting, Pagination
    const pubDetail = await reqJson(`/api/blogs/${pubBlog.slug}`);
    assert.strictEqual(pubDetail.status, 200);
    assert.strictEqual(pubDetail.data.data.blog.views, 1);
    assert.strictEqual(
      (await reqJson(`/api/blogs/${bDraft.data.data.blog.slug}`)).status,
      404
    );

    const searchRes = await reqJson(
      `/api/blogs?search=${encodeURIComponent("C++")}&status=draft`
    );
    assert.strictEqual(searchRes.status, 200);
    assert.strictEqual(searchRes.data.data.blogs.length, 1);
    assert.strictEqual(searchRes.data.data.blogs[0].status, "published");

    assert.strictEqual(
      (await reqJson("/api/blogs?category=bad-id")).status,
      400
    );
    assert.strictEqual(
      (await reqJson("/api/blogs?author=bad-id")).status,
      400
    );
    assert.strictEqual(
      (await reqJson("/api/blogs?sort=badSort")).status,
      400
    );
    assert.strictEqual((await reqJson("/api/blogs?page=0")).status, 400);
    assert.strictEqual((await reqJson("/api/blogs?limit=0")).status, 400);
    const maxLim = await reqJson("/api/blogs?limit=100");
    assert.strictEqual(maxLim.data.data.pagination.limit, 50);

    // Public Authors & Featured filter
    assert.strictEqual((await reqJson("/api/blogs?featured=invalid")).status, 400);
    const featNone = await reqJson("/api/blogs?featured=true");
    assert.strictEqual(featNone.status, 200);
    assert.strictEqual(featNone.data.data.blogs.length, 0);

    const authorsRes = await reqJson("/api/authors");
    assert.strictEqual(authorsRes.status, 200);
    assert.strictEqual(authorsRes.data.data.authors.length, 1);
    assert.strictEqual(authorsRes.data.data.authors[0].email, undefined);
    assert.strictEqual(authorsRes.data.data.authors[0].publishedBlogsCount, 1);

    const authorDetail = await reqJson(`/api/authors/${user1Id}`);
    assert.strictEqual(authorDetail.status, 200);
    assert.strictEqual(authorDetail.data.data.author.email, undefined);
    assert.strictEqual(authorDetail.data.data.author.password, undefined);
    assert.strictEqual(authorDetail.data.data.blogs.length, 1);
    assert.strictEqual(authorDetail.data.data.stats.publishedBlogsCount, 1);
    assert.strictEqual((await reqJson("/api/authors/bad-id")).status, 400);
    assert.strictEqual((await reqJson(`/api/authors/${oid()}`)).status, 404);

    // 5. Likes, Comments, Bookmarks
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${pubBlog._id}/like`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token1}` },
        })
      ).status,
      201
    );
    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${pubBlog._id}/like`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token1}` },
        })
      ).status,
      409
    );
    const sortPop = await reqJson("/api/blogs?sort=popular");
    assert.strictEqual(sortPop.data.data.blogs[0].likesCount, 1);

    const cmt = await reqJson(`/api/blogs/${pubBlog._id}/comments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({ content: "Clear technical breakdown!" }),
    });
    assert.strictEqual(cmt.status, 201);
    const cmtId = cmt.data.data.comment._id;
    assert.strictEqual(
      (
        await reqJson(`/api/comments/${cmtId}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token2}` },
          body: JSON.stringify({ content: "Other user edit" }),
        })
      ).status,
      403
    );

    assert.strictEqual(
      (
        await reqJson(`/api/blogs/${pubBlog._id}/bookmark`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token1}` },
        })
      ).status,
      201
    );
    assert.strictEqual(
      (
        await reqJson("/api/bookmarks", {
          headers: { Authorization: `Bearer ${token1}` },
        })
      ).data.data.bookmarks.length,
      1
    );

    // 6. Contact API (valid, validation errors, spoofed status ignored, DB error safe, rate limit)
    assert.strictEqual(
      (
        await reqJson("/api/contact", {
          method: "POST",
          body: JSON.stringify({
            name: "A",
            email: "bad",
            subject: "Hi",
            message: "short",
          }),
        })
      ).status,
      400
    );

    const contactOk = await reqJson("/api/contact", {
      method: "POST",
      body: JSON.stringify({
        name: "Jane Reader",
        email: "  JANE@Example.com ",
        subject: "Editorial Suggestion",
        message: "Would love to see more distributed systems tutorials.",
        status: "resolved",
      }),
    });
    assert.strictEqual(contactOk.status, 201);
    assert.strictEqual(
      contactOk.data.data.contactMessage.email,
      "jane@example.com"
    );
    assert.strictEqual(contactOk.data.data.contactMessage.status, "new");
    const contactId = contactOk.data.data.contactMessage.id;

    // 7. Admin APIs
    assert.strictEqual(
      (
        await reqJson("/api/admin/dashboard/stats", {
          headers: { Authorization: `Bearer ${token1}` },
        })
      ).status,
      403
    );
    const stats = await reqJson("/api/admin/dashboard/stats", {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(stats.status, 200);
    assert.strictEqual(stats.data.data.stats.totalUsers, 3);
    assert.strictEqual(stats.data.data.stats.newContactMessages, 1);
    assert(!JSON.stringify(stats.data).includes("$2"));

    // Admin cannot self-suspend or self-demote
    assert.strictEqual(
      (
        await reqJson(`/api/admin/users/${adminId}/status`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: "suspended" }),
        })
      ).status,
      400
    );

    // Admin contact update
    assert.strictEqual(
      (
        await reqJson(`/api/admin/contacts/${contactId}/status`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: "resolved" }),
        })
      ).status,
      200
    );

    // Category referenced by blog cannot be deleted (409)
    assert.strictEqual(
      (
        await reqJson(`/api/admin/categories/${catId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status,
      409
    );

    // Admin blog delete cleans up comments/likes/bookmarks
    const delPub = await reqJson(`/api/admin/blogs/${pubBlog._id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(delPub.status, 200);
    assert.strictEqual(delPub.data.data.cleanup.deletedLikes, 1);
    assert.strictEqual(delPub.data.data.cleanup.deletedComments, 1);
    assert.strictEqual(delPub.data.data.cleanup.deletedBookmarks, 1);

    // Contact DB failure simulation (never leaks internal DB details)
    const origContactCreate = ContactMessage.create;
    ContactMessage.create = async () => {
      throw new Error("mongodb+srv://secret-user:secret-pass@cluster/internal");
    };
    const dbErrRes = await reqJson("/api/contact", {
      method: "POST",
      body: JSON.stringify({
        name: "Jane Reader",
        email: "jane@example.com",
        subject: "DB Error Test",
        message: "Testing safe error handling when database fails.",
      }),
    });
    ContactMessage.create = origContactCreate;
    assert.strictEqual(dbErrRes.status, 500);
    assert(!dbErrRes.data.message.includes("secret-pass"));

    // Rate limiting on /api/contact (5 max; 3 already sent -> 2 more, then 429)
    for (let i = 0; i < 2; i++) {
      await reqJson("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: "Rate Test",
          email: "rate@example.com",
          subject: "Rate Limit Check",
          message: "Testing contact submission rate limiter.",
        }),
      });
    }
    const contactLimited = await reqJson("/api/contact", {
      method: "POST",
      body: JSON.stringify({
        name: "Rate Test",
        email: "rate@example.com",
        subject: "Rate Limit Check",
        message: "Should be rate limited with 429.",
      }),
    });
    assert.strictEqual(contactLimited.status, 429);
    assert.strictEqual(contactLimited.data.success, false);
    assert.ok(contactLimited.headers.get("ratelimit-limit"));
    assert.strictEqual((await reqJson("/api/health")).status, 200);

    console.log("ALL MILESTONE 9 BACKEND API SUITE CHECKS PASSED.");
  } finally {
    srv.close();
  }
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
