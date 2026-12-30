const assert = require("assert");
const http = require("http");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_v1_compat_phase_1_12345";
process.env.NODE_ENV = "test";

const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const Like = require("../models/Like");
const app = require("../server");

const oid = () => new mongoose.Types.ObjectId();

const db = {
  users: [],
  categories: [],
  blogs: [],
  likes: [],
};

function matchFilter(doc, filter = {}) {
  for (const [k, v] of Object.entries(filter)) {
    if (k === "$or") {
      if (!v.some((cond) => matchFilter(doc, cond))) return false;
    } else if (k === "_id" && v && typeof v === "object" && v.$ne) {
      if (String(doc._id) === String(v.$ne)) return false;
    } else if (v && typeof v === "object" && Array.isArray(v.$in)) {
      if (!v.$in.map(String).includes(String(doc[k]))) return false;
    } else if (v && typeof v === "object" && v.$regex !== undefined) {
      if (!new RegExp(v.$regex, v.$options || "").test(doc[k] || "")) return false;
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
    if (selectStr === "-password" || !selectStr.includes("+password")) {
      delete out.password;
    }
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
        }
      } else if (p === "category") {
        const c = db.categories.find(
          (x) => String(x._id) === String(out.category)
        );
        if (c) out.category = { _id: c._id, name: c.name, slug: c.slug };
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
      if (idx !== -1) store[idx] = { ...store[idx], ...plain };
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
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.users.push(doc);
    return { ...doc };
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
    const doc = { _id: oid(), description: "", ...d, createdAt: new Date(), updatedAt: new Date() };
    db.categories.push(doc);
    return { ...doc };
  };

  Blog.find = (f = {}) =>
    makeChain(db.blogs, async () => db.blogs.filter((b) => matchFilter(b, f)));
  Blog.countDocuments = async (f = {}) =>
    db.blogs.filter((b) => matchFilter(b, f)).length;
  Blog.findOne = (f = {}) =>
    makeChain(db.blogs, async () => db.blogs.find((b) => matchFilter(b, f)) || null);
  Blog.findById = (id) =>
    makeChain(db.blogs, async () => db.blogs.find((b) => String(b._id) === String(id)) || null);
  Blog.findOneAndUpdate = (f, u) =>
    makeChain(db.blogs, async () => {
      const idx = db.blogs.findIndex((b) => matchFilter(b, f));
      if (idx === -1) return null;
      if (u.$inc?.views) db.blogs[idx].views += u.$inc.views;
      return { ...db.blogs[idx] };
    });
  Blog.distinct = async (field, filter = {}) => {
    const vals = [];
    for (const b of db.blogs.filter((item) => matchFilter(item, filter))) {
      const v = b[field];
      if (Array.isArray(v)) vals.push(...v);
      else if (v !== undefined) vals.push(v);
    }
    return Array.from(new Set(vals));
  };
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
  Blog.aggregate = async () => [];

  Like.countDocuments = async (f = {}) =>
    db.likes.filter((l) => matchFilter(l, f)).length;
  Like.aggregate = async () => [];
  Like.create = async (d) => {
    const doc = { _id: oid(), ...d, createdAt: new Date() };
    db.likes.push(doc);
    return doc;
  };
}

async function runSuite() {
  installStubs();

  const pwHash = await bcrypt.hash("Pass1234!", 10);
  const admin = await User.create({
    name: "Compat Admin",
    email: "compat.admin@example.com",
    password: pwHash,
    role: "admin",
    status: "active",
  });
  const alice = await User.create({
    name: "Alice Compat",
    email: "alice.compat@example.com",
    password: pwHash,
    role: "user",
    status: "active",
  });
  const bob = await User.create({
    name: "Bob Empty",
    email: "bob.compat@example.com",
    password: pwHash,
    role: "user",
    status: "active",
  });

  const techCat = await Category.create({
    name: "Technology",
    slug: "technology",
    description: "Tech systems and APIs",
  });
  const emptyCat = await Category.create({
    name: "Design",
    slug: "design",
    description: "Interface design",
  });

  const alicePub1 = await Blog.create({
    title: "Node Architecture Patterns",
    slug: "node-architecture-patterns",
    excerpt: "Clean Express patterns for APIs.",
    content: "Detailed Node architecture content.",
    author: alice._id,
    category: techCat._id,
    tags: ["nodejs", "api", "Express"],
    status: "published",
    views: 10,
    publishedAt: new Date(),
  });
  const alicePub2 = await Blog.create({
    title: "Mongo Indexing Guide",
    slug: "mongo-indexing-guide",
    excerpt: "Compound indexes explained.",
    content: "Detailed Mongo indexing guide.",
    author: alice._id,
    category: techCat._id,
    tags: ["mongodb", "api"],
    status: "published",
    views: 5,
    publishedAt: new Date(),
  });
  const aliceDraft = await Blog.create({
    title: "Secret Unpublished Draft",
    slug: "secret-unpublished-draft",
    excerpt: "Private draft excerpt.",
    content: "Private draft body.",
    author: alice._id,
    category: emptyCat._id,
    tags: ["secret-draft-tag"],
    status: "draft",
    views: 2,
  });
  await Blog.create({
    title: "Admin Draft Story",
    slug: "admin-draft-story",
    excerpt: "Admin draft excerpt.",
    content: "Admin draft content.",
    author: admin._id,
    category: techCat._id,
    tags: ["admin-secret-tag"],
    status: "draft",
  });

  await Like.create({ blog: alicePub1._id, user: bob._id });
  await Like.create({ blog: alicePub1._id, user: admin._id });
  await Like.create({ blog: alicePub2._id, user: bob._id });

  const { generateToken } = require("../utils/tokenUtils");
  const adminToken = generateToken(admin._id);
  const aliceToken = generateToken(alice._id);
  const bobToken = generateToken(bob._id);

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
    // 1. Both /api/health and /api/v1/health work & are rate-limit exempt
    const h1 = await reqJson("/api/health");
    const h2 = await reqJson("/api/v1/health");
    assert.strictEqual(h1.status, 200);
    assert.strictEqual(h2.status, 200);
    assert.strictEqual(h2.headers.get("ratelimit-limit"), null);

    // 2. Legacy /api and /api/v1 parity on existing endpoints
    const listApi = await reqJson("/api/blogs");
    const listV1 = await reqJson("/api/v1/blogs");
    assert.strictEqual(listApi.status, 200);
    assert.strictEqual(listV1.status, 200);
    assert.strictEqual(listV1.data.data.blogs.length, 2);

    // 3. GET /api/v1/tags (and /api/tags) — published only, distinct, sorted
    const tagsRes = await reqJson("/api/v1/tags");
    assert.strictEqual(tagsRes.status, 200);
    assert.deepStrictEqual(tagsRes.data.data.tags, [
      "api",
      "express",
      "mongodb",
      "nodejs",
    ]);
    assert.strictEqual((await reqJson("/api/tags")).status, 200);

    // 4. GET /api/v1/categories/:slug (and /api/categories/:slug)
    const catOk = await reqJson("/api/v1/categories/technology");
    assert.strictEqual(catOk.status, 200);
    assert.strictEqual(catOk.data.data.category.name, "Technology");
    assert.strictEqual(catOk.data.data.category.blogCount, 2);

    const catDraftExcluded = await reqJson("/api/categories/design");
    assert.strictEqual(catDraftExcluded.status, 200);
    assert.strictEqual(catDraftExcluded.data.data.category.blogCount, 0);

    assert.strictEqual(
      (await reqJson("/api/v1/categories/non-existent-slug")).status,
      404
    );

    // 5. GET /api/v1/blogs/:id & slug fallback
    const byIdOk = await reqJson(`/api/v1/blogs/${alicePub1._id}`);
    assert.strictEqual(byIdOk.status, 200);
    assert.strictEqual(byIdOk.data.data.blog.slug, alicePub1.slug);
    assert.strictEqual(byIdOk.data.data.blog.views, 10);

    // Draft hidden on public GET /:id
    assert.strictEqual(
      (await reqJson(`/api/v1/blogs/${aliceDraft._id}`)).status,
      404
    );
    assert.strictEqual((await reqJson(`/api/v1/blogs/${oid()}`)).status, 404);

    // Existing slug behavior still works and increments views
    const bySlugOk = await reqJson(`/api/blogs/${alicePub1.slug}`);
    assert.strictEqual(bySlugOk.status, 200);
    assert.strictEqual(bySlugOk.data.data.blog.views, 11);

    // 6. POST /api/v1/blogs/:id/view
    assert.strictEqual(
      (await reqJson("/api/v1/blogs/bad-object-id/view", { method: "POST" })).status,
      400
    );
    assert.strictEqual(
      (await reqJson(`/api/v1/blogs/${aliceDraft._id}/view`, { method: "POST" })).status,
      404
    );
    const viewOk = await reqJson(`/api/v1/blogs/${alicePub1._id}/view`, {
      method: "POST",
    });
    assert.strictEqual(viewOk.status, 200);
    assert.strictEqual(viewOk.data.data.views, 12);

    // 7. GET /api/v1/blogs/my/drafts
    assert.strictEqual((await reqJson("/api/v1/blogs/my/drafts")).status, 401);
    const aliceDraftsRes = await reqJson("/api/v1/blogs/my/drafts", {
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.strictEqual(aliceDraftsRes.status, 200);
    assert.strictEqual(aliceDraftsRes.data.data.blogs.length, 1);
    assert.strictEqual(
      String(aliceDraftsRes.data.data.blogs[0]._id),
      String(aliceDraft._id)
    );

    const bobDraftsRes = await reqJson("/api/v1/blogs/my/drafts", {
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    assert.strictEqual(bobDraftsRes.status, 200);
    assert.strictEqual(bobDraftsRes.data.data.blogs.length, 0);

    // 8. GET /api/v1/blogs/my/stats
    assert.strictEqual((await reqJson("/api/v1/blogs/my/stats")).status, 401);
    const aliceStatsRes = await reqJson("/api/v1/blogs/my/stats", {
      headers: { Authorization: `Bearer ${aliceToken}` },
    });
    assert.strictEqual(aliceStatsRes.status, 200);
    assert.deepStrictEqual(aliceStatsRes.data.data.stats, {
      totalBlogs: 3,
      publishedBlogs: 2,
      draftBlogs: 1,
      totalViews: 19,
      totalLikes: 3,
    });

    const bobStatsRes = await reqJson("/api/v1/blogs/my/stats", {
      headers: { Authorization: `Bearer ${bobToken}` },
    });
    assert.strictEqual(bobStatsRes.status, 200);
    assert.deepStrictEqual(bobStatsRes.data.data.stats, {
      totalBlogs: 0,
      publishedBlogs: 0,
      draftBlogs: 0,
      totalViews: 0,
      totalLikes: 0,
    });

    // 9. PUT /api/v1/blogs/:id — owner OR admin allowed, unrelated user gets 403
    assert.strictEqual(
      (
        await reqJson(`/api/v1/blogs/${alicePub2._id}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${bobToken}` },
          body: JSON.stringify({ excerpt: "Unauthorized edit attempt" }),
        })
      ).status,
      403
    );

    const ownerEdit = await reqJson(`/api/v1/blogs/${alicePub2._id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${aliceToken}` },
      body: JSON.stringify({ excerpt: "Owner updated excerpt" }),
    });
    assert.strictEqual(ownerEdit.status, 200);

    const adminEdit = await reqJson(`/api/v1/blogs/${alicePub2._id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        excerpt: "Admin moderated excerpt",
        author: String(bob._id),
        views: 99999,
      }),
    });
    assert.strictEqual(adminEdit.status, 200);
    assert.strictEqual(
      adminEdit.data.data.blog.excerpt,
      "Admin moderated excerpt"
    );
    assert.strictEqual(
      String(adminEdit.data.data.blog.author._id),
      String(alice._id)
    );
    assert.strictEqual(adminEdit.data.data.blog.views, 5);

    // 10. Custom slug creation, conflict deduplication, validation & update persistence
    const customCreate = await reqJson("/api/v1/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${bobToken}` },
      body: JSON.stringify({
        title: "A Standard Title That Differs",
        slug: "Custom Hand Crafted Slug!",
        excerpt: "Testing custom slug creation and sanitization.",
        content: "Body content long enough for validation cleanly.",
        category: String(techCat._id),
        status: "draft",
      }),
    });
    assert.strictEqual(customCreate.status, 201);
    assert.strictEqual(
      customCreate.data.data.blog.slug,
      "custom-hand-crafted-slug"
    );

    const dupCustomCreate = await reqJson("/api/v1/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${bobToken}` },
      body: JSON.stringify({
        title: "Another Different Title",
        slug: "custom-hand-crafted-slug",
        excerpt: "Testing duplicate custom slug suffix protection.",
        content: "Body content long enough for validation cleanly.",
        category: String(techCat._id),
        status: "draft",
      }),
    });
    assert.strictEqual(dupCustomCreate.status, 201);
    assert.strictEqual(
      dupCustomCreate.data.data.blog.slug,
      "custom-hand-crafted-slug-2"
    );

    const badSlugCreate = await reqJson("/api/v1/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${bobToken}` },
      body: JSON.stringify({
        title: "Bad Slug Reject Check",
        slug: "!!!",
        excerpt: "Testing punctuation-only custom slug rejection.",
        content: "Body content long enough for validation cleanly.",
        category: String(techCat._id),
        status: "draft",
      }),
    });
    assert.strictEqual(badSlugCreate.status, 400);

    const blankSlugAuto = await reqJson("/api/v1/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${bobToken}` },
      body: JSON.stringify({
        title: "Auto Slug Fallback Title",
        slug: "   ",
        excerpt: "Blank slug falls back to title-generated unique slug.",
        content: "Body content long enough for validation cleanly.",
        category: String(techCat._id),
        status: "draft",
      }),
    });
    assert.strictEqual(blankSlugAuto.status, 201);
    assert.strictEqual(
      blankSlugAuto.data.data.blog.slug,
      "auto-slug-fallback-title"
    );

    const customUpdate = await reqJson(
      `/api/v1/blogs/${customCreate.data.data.blog._id}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${bobToken}` },
        body: JSON.stringify({
          title: "Updated Standard Title",
          slug: "renamed-custom-slug",
        }),
      }
    );
    assert.strictEqual(customUpdate.status, 200);
    assert.strictEqual(customUpdate.data.data.blog.slug, "renamed-custom-slug");

    // Updating slug to an already taken slug resolves with unique suffix
    const conflictUpdate = await reqJson(
      `/api/v1/blogs/${customCreate.data.data.blog._id}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${bobToken}` },
        body: JSON.stringify({
          slug: "custom-hand-crafted-slug-2",
        }),
      }
    );
    assert.strictEqual(conflictUpdate.status, 200);
    assert.strictEqual(
      conflictUpdate.data.data.blog.slug,
      "custom-hand-crafted-slug-2-2"
    );

    console.log("ALL /API/V1 COMPATIBILITY PHASE 1 TESTS PASSED.");
  } finally {
    srv.closeAllConnections?.();
    srv.close();
  }
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
