const assert = require("assert");
const http = require("http");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_url_validation_12345";
process.env.NODE_ENV = "test";

const {
  isValidHttpUrl,
  validateOptionalHttpUrl,
} = require("../utils/urlValidation");
const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const { generateToken } = require("../utils/tokenUtils");
const app = require("../server");

const oid = () => new mongoose.Types.ObjectId();

async function runSuite() {
  console.log("Running Avatar & Cover Image URL Validation Suite...");

  // 1. Unit tests for URL validator helper
  assert.strictEqual(isValidHttpUrl("https://cdn.example.com/avatar.png?v=1"), true);
  assert.strictEqual(isValidHttpUrl("http://images.example.org/cover.jpg"), true);
  assert.strictEqual(isValidHttpUrl("  https://example.com/pic.webp  "), true);
  assert.strictEqual(isValidHttpUrl("javascript:alert(1)"), false);
  assert.strictEqual(isValidHttpUrl("JAVASCRIPT:alert(1)"), false);
  assert.strictEqual(isValidHttpUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.strictEqual(isValidHttpUrl("data:image/png;base64,iVBOR"), false);
  assert.strictEqual(isValidHttpUrl("vbscript:msgbox(1)"), false);
  assert.strictEqual(isValidHttpUrl("file:///etc/passwd"), false);
  assert.strictEqual(isValidHttpUrl("not-a-valid-url"), false);
  assert.strictEqual(isValidHttpUrl("https://"), false);
  assert.strictEqual(isValidHttpUrl("https://example.com/bad\nurl"), false);
  assert.strictEqual(isValidHttpUrl(""), false);

  assert.deepStrictEqual(
    validateOptionalHttpUrl("   ", { label: "Avatar URL", maxLength: 500 }),
    { value: "", error: "" }
  );
  assert.deepStrictEqual(
    validateOptionalHttpUrl("  https://example.com/a.jpg  ", {
      label: "Avatar URL",
      maxLength: 500,
    }),
    { value: "https://example.com/a.jpg", error: "" }
  );
  assert.ok(
    validateOptionalHttpUrl("javascript:alert(1)", {
      label: "Avatar URL",
      maxLength: 500,
    }).error
  );

  // 2. Mongoose schema validation checks
  const catId = oid();
  const userId = oid();
  const badUserDoc = new User({
    name: "Bad Avatar",
    email: "badavatar@example.com",
    password: "hashedpassword",
    avatar: "javascript:alert(1)",
  });
  assert.ok(badUserDoc.validateSync().errors.avatar);

  const okUserDoc = new User({
    name: "Good Avatar",
    email: "goodavatar@example.com",
    password: "hashedpassword",
    avatar: "https://example.com/avatar.png",
  });
  assert.strictEqual(okUserDoc.validateSync(), undefined);

  const badBlogDoc = new Blog({
    title: "Bad Cover Image Test",
    slug: "bad-cover-image-test",
    excerpt: "Checking schema URL guard on coverImage field.",
    content: "Valid body content for blog validation check.",
    author: userId,
    category: catId,
    coverImage: "data:text/html,<h1>xss</h1>",
  });
  assert.ok(badBlogDoc.validateSync().errors.coverImage);

  // 3. Express HTTP endpoint checks with isolated in-memory stubs
  const db = { users: [], categories: [], blogs: [] };

  const attachSave = (store, doc) => {
    const out = { ...doc };
    out.save = async () => {
      const idx = store.findIndex((x) => String(x._id) === String(out._id));
      const { save: _ignored, ...plain } = out;
      if (idx !== -1) store[idx] = { ...store[idx], ...plain };
      return out;
    };
    return out;
  };

  const makeFindOneChain = (store, resolver) => ({
    select() {
      return this;
    },
    populate() {
      return this;
    },
    then(r, j) {
      return Promise.resolve(resolver()).then((res) =>
        res && store ? attachSave(store, res) : res
      ).then(r, j);
    },
  });

  User.findOne = (f = {}) =>
    makeFindOneChain(db.users, () =>
      db.users.find((u) => (!f.email || u.email === f.email)) || null
    );
  User.findById = (id) =>
    makeFindOneChain(db.users, () =>
      db.users.find((u) => String(u._id) === String(id)) || null
    );
  User.findByIdAndUpdate = async (id, upd) => {
    const idx = db.users.findIndex((u) => String(u._id) === String(id));
    if (idx === -1) return null;
    db.users[idx] = { ...db.users[idx], ...(upd.$set || {}) };
    return { ...db.users[idx] };
  };
  User.create = async (d) => {
    const doc = {
      _id: oid(),
      avatar: "",
      bio: "",
      website: "",
      socialLinks: { twitter: "", github: "", linkedin: "" },
      tokenVersion: 0,
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.users.push(doc);
    return { ...doc };
  };

  Category.findById = (id) =>
    makeFindOneChain(db.categories, () =>
      db.categories.find((c) => String(c._id) === String(id)) || null
    );
  Category.create = async (d) => {
    const doc = { _id: oid(), ...d };
    db.categories.push(doc);
    return { ...doc };
  };

  Blog.findOne = (f = {}) =>
    makeFindOneChain(db.blogs, () =>
      db.blogs.find(
        (b) =>
          (!f.slug || b.slug === f.slug) &&
          (!f._id || !f._id.$ne || String(b._id) !== String(f._id.$ne))
      ) || null
    );
  Blog.findById = (id) =>
    makeFindOneChain(db.blogs, () =>
      db.blogs.find((b) => String(b._id) === String(id)) || null
    );
  Blog.create = async (d) => {
    const doc = {
      _id: oid(),
      views: 0,
      tags: [],
      ...d,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.blogs.push(doc);
    return { ...doc };
  };

  const hash = await bcrypt.hash("StartPass123", 10);
  const category = await Category.create({ name: "Security", slug: "security" });
  const writer = await User.create({
    name: "URL Tester",
    email: "urltester@example.com",
    password: hash,
    role: "user",
    status: "active",
    tokenVersion: 0,
  });
  const token = generateToken(writer._id, 0);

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
    return { status: res.status, data };
  }

  try {
    // Registration with unsafe avatar rejected (400)
    for (const unsafe of [
      "javascript:alert(1)",
      "data:text/html,<script>1</script>",
      "vbscript:msgbox(1)",
      "not-a-url",
    ]) {
      const regBad = await reqJson("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: "Bad Reg",
          email: `bad_${Math.random()}@example.com`,
          password: "Password123",
          avatar: unsafe,
        }),
      });
      assert.strictEqual(regBad.status, 400);
    }

    // Profile avatar update: reject unsafe schemes (400)
    for (const unsafe of [
      "javascript:alert(1)",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "vbscript:execute(1)",
      "invalid-url-value",
    ]) {
      const putBad = await reqJson("/api/v1/auth/me", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ avatar: unsafe }),
      });
      assert.strictEqual(putBad.status, 400);
    }

    // Profile avatar update: accept trimmed HTTPS, HTTP, and empty optional string
    const putHttps = await reqJson("/api/v1/auth/me", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ avatar: "  https://cdn.example.com/a.png  " }),
    });
    assert.strictEqual(putHttps.status, 200);
    assert.strictEqual(
      putHttps.data.data.user.avatar,
      "https://cdn.example.com/a.png"
    );

    const putHttp = await reqJson("/api/v1/auth/me", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ avatar: "http://cdn.example.com/a.png" }),
    });
    assert.strictEqual(putHttp.status, 200);
    assert.strictEqual(
      putHttp.data.data.user.avatar,
      "http://cdn.example.com/a.png"
    );

    const putEmpty = await reqJson("/api/v1/auth/me", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ avatar: "   " }),
    });
    assert.strictEqual(putEmpty.status, 200);
    assert.strictEqual(putEmpty.data.data.user.avatar, "");

    // Blog create & update coverImage validation
    for (const unsafe of [
      "javascript:alert(1)",
      "data:text/html,xss",
      "vbscript:msgbox(1)",
      "bad-cover-url",
    ]) {
      const createBad = await reqJson("/api/v1/blogs", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: "Unsafe Cover Image Check",
          excerpt: "Testing coverImage URL scheme validation.",
          content: "Valid story body content for blog test.",
          category: String(category._id),
          coverImage: unsafe,
          status: "draft",
        }),
      });
      assert.strictEqual(createBad.status, 400);
    }

    const createHttps = await reqJson("/api/v1/blogs", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: "Safe Cover Image Check",
        excerpt: "Testing valid HTTPS coverImage trimming and persistence.",
        content: "Valid story body content for blog test.",
        category: String(category._id),
        coverImage: "  https://cdn.example.com/cover.jpg  ",
        status: "draft",
      }),
    });
    assert.strictEqual(createHttps.status, 201);
    assert.strictEqual(
      createHttps.data.data.blog.coverImage,
      "https://cdn.example.com/cover.jpg"
    );

    const blogId = createHttps.data.data.blog._id;
    const updateBad = await reqJson(`/api/v1/blogs/${blogId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ coverImage: "javascript:void(0)" }),
    });
    assert.strictEqual(updateBad.status, 400);

    const updateHttp = await reqJson(`/api/v1/blogs/${blogId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ coverImage: "http://cdn.example.com/cover2.jpg" }),
    });
    assert.strictEqual(updateHttp.status, 200);
    assert.strictEqual(
      updateHttp.data.data.blog.coverImage,
      "http://cdn.example.com/cover2.jpg"
    );

    const updateEmpty = await reqJson(`/api/v1/blogs/${blogId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ coverImage: "  " }),
    });
    assert.strictEqual(updateEmpty.status, 200);
    assert.strictEqual(updateEmpty.data.data.blog.coverImage, "");

    console.log("ALL AVATAR & COVER IMAGE URL VALIDATION TESTS PASSED.");
  } finally {
    srv.closeAllConnections?.();
    srv.close();
  }
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
