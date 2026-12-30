/**
 * Safe, idempotent sample data seed script (5 categories, 10 published blogs).
 *
 * Safety guards:
 * - Requires explicit ALLOW_SAMPLE_SEED=true
 * - Requires dedicated SEED_MONGODB_URI (never falls back to MONGODB_URI)
 * - Refuses to run if NODE_ENV=production or if SEED_MONGODB_URI matches MONGODB_URI
 * - Never creates admin accounts, never modifies existing user credentials, and
 *   never overwrites or deletes genuine user-created categories or blogs.
 */

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const User = require("../models/User");
const Category = require("../models/Category");
const Blog = require("../models/Blog");
const { calculateReadingTime } = require("../utils/slugUtils");

const SAMPLE_MARKER_TAG = "sample-seed";

const SAMPLE_AUTHOR = {
  name: "BlogSphere Sample Writer",
  email: "sample-author@blogsphere.seed.local",
  role: "user",
  status: "active",
  bio: "[Sample Seed] Sample contributor profile for isolated test environments.",
};

const SAMPLE_CATEGORIES = [
  {
    name: "Web Development (Sample)",
    slug: "sample-web-development",
    description: "[Sample Seed] Modern frontend architecture, React patterns, and CSS craft.",
  },
  {
    name: "Backend Systems (Sample)",
    slug: "sample-backend-systems",
    description: "[Sample Seed] Express APIs, authentication, database modeling, and reliability.",
  },
  {
    name: "Cloud & DevOps (Sample)",
    slug: "sample-cloud-devops",
    description: "[Sample Seed] Deployment pipelines, observability, and resilient hosting.",
  },
  {
    name: "AI Engineering (Sample)",
    slug: "sample-ai-engineering",
    description: "[Sample Seed] Applied machine learning, evaluation, and developer tooling.",
  },
  {
    name: "UI & Editorial Design (Sample)",
    slug: "sample-ui-design",
    description: "[Sample Seed] Typography, readability, and accessible design systems.",
  },
];

const SAMPLE_BLOGS = [
  {
    title: "Structuring Clean Express Routes and Controllers",
    slug: "sample-seed-clean-express-routes-01",
    categorySlug: "sample-backend-systems",
    excerpt: "How separating route validation, controllers, and error middleware keeps REST APIs maintainable.",
    content: "Modular Express applications stay predictable when routes focus solely on middleware wiring and controllers delegate persistence and domain formatting cleanly. Centralizing error handling ensures clients receive consistent JSON responses without leaking internal stack traces.",
    tags: [SAMPLE_MARKER_TAG, "nodejs", "express"],
    isFeatured: true,
    daysAgo: 10,
  },
  {
    title: "Designing Compound Indexes for Blogging Queries",
    slug: "sample-seed-compound-indexes-mongodb-02",
    categorySlug: "sample-backend-systems",
    excerpt: "Matching Mongoose indexes to filter and sort orders improves public feed latency under load.",
    content: "Query patterns in publishing platforms repeatedly filter by status and category while sorting by publication date. Aligning compound indexes with these predicates avoids full collection scans and stabilizes pagination performance.",
    tags: [SAMPLE_MARKER_TAG, "mongodb", "performance"],
    isFeatured: false,
    daysAgo: 9,
  },
  {
    title: "Accessible React Forms Without Heavy Dependencies",
    slug: "sample-seed-accessible-react-forms-03",
    categorySlug: "sample-web-development",
    excerpt: "Building clear labels, validation messages, and keyboard navigation using semantic HTML and React 18.",
    content: "Reusable form controls rely on explicit label associations, aria-invalid attributes, and clear inline validation messages. Avoiding unnecessary runtime abstractions keeps bundle sizes small and behavior deterministic.",
    tags: [SAMPLE_MARKER_TAG, "react", "accessibility"],
    isFeatured: true,
    daysAgo: 8,
  },
  {
    title: "Managing URL-Synchronized Filters in React Router",
    slug: "sample-seed-url-sync-filters-react-04",
    categorySlug: "sample-web-development",
    excerpt: "Preserving search, category, sort, and page parameters in the URL makes list views shareable.",
    content: "Treating URL search parameters as the source of truth allows browser back and forward buttons to restore prior search and pagination states seamlessly while debouncing network requests cleanly.",
    tags: [SAMPLE_MARKER_TAG, "react", "routing"],
    isFeatured: false,
    daysAgo: 7,
  },
  {
    title: "Safe Reverse-Proxy Configuration for Rate Limiting",
    slug: "sample-seed-reverse-proxy-rate-limits-05",
    categorySlug: "sample-cloud-devops",
    excerpt: "Why blindly setting trust proxy to true exposes IP-based rate limits to header spoofing.",
    content: "Rate limiters depend on accurate client IP resolution. Configuring explicit proxy hop counts rather than trusting arbitrary X-Forwarded-For headers prevents attackers from rotating spoofed headers on localhost or single-proxy setups.",
    tags: [SAMPLE_MARKER_TAG, "security", "devops"],
    isFeatured: true,
    daysAgo: 6,
  },
  {
    title: "Zero-Downtime Environment Configuration Checklists",
    slug: "sample-seed-env-config-checklists-06",
    categorySlug: "sample-cloud-devops",
    excerpt: "Separating secrets from templates keeps deployments reproducible across development and staging.",
    content: "Every service should validate required environment keys on boot, provide an accurate .env.example template without secrets, and fail safely when critical signing keys are missing.",
    tags: [SAMPLE_MARKER_TAG, "devops", "configuration"],
    isFeatured: false,
    daysAgo: 5,
  },
  {
    title: "Deterministic Evaluation for LLM Developer Tools",
    slug: "sample-seed-deterministic-llm-evals-07",
    categorySlug: "sample-ai-engineering",
    excerpt: "Structuring repeatable assertions around automated workflows catches regressions early.",
    content: "Testing AI-assisted applications requires pairing deterministic schema assertions with isolated unit fixtures so changes to prompts or orchestration scripts remain verifiable.",
    tags: [SAMPLE_MARKER_TAG, "ai", "testing"],
    isFeatured: false,
    daysAgo: 4,
  },
  {
    title: "Practical Context Window Budgeting in Production",
    slug: "sample-seed-context-window-budgeting-08",
    categorySlug: "sample-ai-engineering",
    excerpt: "Why targeted file inspection outperforms dumping entire codebases into a single prompt.",
    content: "Locating exact symbols before reading file slices minimizes noise and reduces latency when maintaining large multi-module repositories.",
    tags: [SAMPLE_MARKER_TAG, "ai", "architecture"],
    isFeatured: false,
    daysAgo: 3,
  },
  {
    title: "Editorial Typography Scales with Plain CSS Variables",
    slug: "sample-seed-editorial-typography-css-09",
    categorySlug: "sample-ui-design",
    excerpt: "Using CSS custom properties for rhythm, contrast, and line length makes long-form reading effortless.",
    content: "Long-form publishing interfaces benefit from constrained measure widths, generous line heights, and consistent token scales declared once in variables.css.",
    tags: [SAMPLE_MARKER_TAG, "css", "typography"],
    isFeatured: false,
    daysAgo: 2,
  },
  {
    title: "Designing Calm Empty and Error States in Dashboards",
    slug: "sample-seed-calm-empty-error-states-10",
    categorySlug: "sample-ui-design",
    excerpt: "Actionable empty states guide new writers without relying on fabricated placeholder records.",
    content: "Replacing dummy fallback data with authentic empty states and clear retry controls builds user trust and surfaces genuine database status immediately.",
    tags: [SAMPLE_MARKER_TAG, "ux", "design"],
    isFeatured: false,
    daysAgo: 1,
  },
];

function extractUriTarget(uri) {
  try {
    const parsed = new URL(uri);
    const dbName = (parsed.pathname || "").replace(/^\/+/, "");
    return `${parsed.host.toLowerCase()}/${dbName.toLowerCase()}`;
  } catch {
    return uri.trim();
  }
}

/**
 * Validates that explicit opt-in and an isolated test database URI are configured.
 */
function validateSeedSafety(processEnv = process.env) {
  const nodeEnv = String(processEnv.NODE_ENV || "development").trim().toLowerCase();
  if (nodeEnv === "production") {
    throw new Error("Seed aborted: Sample seeding is disabled in production environments.");
  }

  const optIn = String(processEnv.ALLOW_SAMPLE_SEED || "").trim().toLowerCase();
  if (optIn !== "true") {
    throw new Error(
      "Seed aborted: Set ALLOW_SAMPLE_SEED=true to explicitly opt into sample data seeding."
    );
  }

  const seedUri = String(processEnv.SEED_MONGODB_URI || "").trim();
  if (!seedUri || seedUri === "your_mongodb_connection_string") {
    throw new Error(
      "Seed aborted: SEED_MONGODB_URI must be set to a dedicated isolated test database URI."
    );
  }

  const mainUri = String(processEnv.MONGODB_URI || "").trim();
  if (mainUri && (seedUri === mainUri || extractUriTarget(seedUri) === extractUriTarget(mainUri))) {
    throw new Error(
      "Seed aborted: SEED_MONGODB_URI must target a separate test database, not MONGODB_URI."
    );
  }

  return seedUri;
}

/**
 * Idempotently seeds 1 non-admin sample author (only if missing), 5 sample categories,
 * and 10 sample published blogs without touching any existing genuine records.
 */
async function seedDatabase() {
  // 1. Resolve or create a single non-privileged sample author (role always 'user')
  let author = await User.findOne({ email: SAMPLE_AUTHOR.email }).select("_id name role");
  let authorCreated = false;

  if (!author) {
    const randomSecret = crypto.randomBytes(24).toString("hex");
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(randomSecret, salt);

    author = await User.create({
      name: SAMPLE_AUTHOR.name,
      email: SAMPLE_AUTHOR.email,
      password: hashedPassword,
      role: "user",
      status: "active",
      bio: SAMPLE_AUTHOR.bio,
    });
    authorCreated = true;
  }

  // 2. Seed 5 categories idempotently by unique slug
  const categoryMap = new Map();
  let categoriesCreated = 0;
  let categoriesExisting = 0;

  for (const spec of SAMPLE_CATEGORIES) {
    let category = await Category.findOne({ slug: spec.slug });
    if (!category) {
      category = await Category.create({
        name: spec.name,
        slug: spec.slug,
        description: spec.description,
      });
      categoriesCreated += 1;
    } else {
      categoriesExisting += 1;
    }
    categoryMap.set(spec.slug, category._id);
  }

  // 3. Seed 10 published sample blogs idempotently by unique slug
  let blogsCreated = 0;
  let blogsExisting = 0;

  for (const spec of SAMPLE_BLOGS) {
    const existing = await Blog.findOne({ slug: spec.slug }).select("_id");
    if (existing) {
      blogsExisting += 1;
      continue;
    }

    const categoryId = categoryMap.get(spec.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category mapping for ${spec.categorySlug}`);
    }

    const publishedAt = new Date(
      Date.now() - spec.daysAgo * 24 * 60 * 60 * 1000
    );

    await Blog.create({
      title: spec.title,
      slug: spec.slug,
      excerpt: spec.excerpt,
      content: spec.content,
      coverImage: "",
      author: author._id,
      category: categoryId,
      tags: spec.tags,
      status: "published",
      isFeatured: spec.isFeatured,
      views: 0,
      readingTime: calculateReadingTime(spec.content),
      publishedAt,
    });
    blogsCreated += 1;
  }

  return {
    authorCreated,
    authorId: String(author._id),
    categoriesCreated,
    categoriesExisting,
    blogsCreated,
    blogsExisting,
  };
}

async function runCli() {
  let seedUri;
  try {
    seedUri = validateSeedSafety(process.env);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(seedUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `Connected to isolated seed database: ${conn.connection.host} (db: ${conn.connection.name})`
    );
    const summary = await seedDatabase();
    console.log("Sample seed completed cleanly:", JSON.stringify(summary));
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error("Seed script failed:", err.message);
    process.exit(1);
  });
}

module.exports = {
  SAMPLE_MARKER_TAG,
  SAMPLE_AUTHOR,
  SAMPLE_CATEGORIES,
  SAMPLE_BLOGS,
  validateSeedSafety,
  seedDatabase,
};
