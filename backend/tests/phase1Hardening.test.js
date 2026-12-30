const assert = require("assert");
const http = require("http");
const { spawnSync } = require("child_process");
const path = require("path");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_phase1_hardening_123456";
process.env.CLIENT_URL =
  "https://app.example.com, https://admin.example.com , http://localhost:5173/";

const {
  MIN_PRODUCTION_JWT_SECRET_LENGTH,
  parseAllowedOrigins,
  isOriginAllowed,
  validateEnv,
} = require("../config/env");
const app = require("../server");

function request(server, method, urlPath, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: addr.port,
        path: urlPath,
        method,
        headers,
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = null;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            raw,
            json,
          });
        });
      }
    );

    req.on("error", reject);
    if (body !== null) {
      req.write(body);
    }
    req.end();
  });
}

async function runTests() {
  // 1. Origin parsing and exact matching helpers
  assert.deepStrictEqual(parseAllowedOrigins("http://localhost:5173", "development"), [
    "http://localhost:5173",
  ]);
  assert.deepStrictEqual(
    parseAllowedOrigins(
      "https://app.example.com, , https://admin.example.com/ , https://app.example.com/",
      "production"
    ),
    ["https://app.example.com", "https://admin.example.com"]
  );
  assert.deepStrictEqual(parseAllowedOrigins("", "production"), []);
  assert.deepStrictEqual(parseAllowedOrigins("", "development"), [
    "http://localhost:5173",
  ]);

  assert.strictEqual(
    isOriginAllowed("https://app.example.com", ["https://app.example.com"]),
    true
  );
  assert.strictEqual(
    isOriginAllowed("https://app.example.com.evil.com", ["https://app.example.com"]),
    false
  );
  assert.strictEqual(isOriginAllowed("*", ["*"]), false);

  // 2. Production env fail-fast validation (never leaks secrets)
  const sampleSecret = "super-secret-value-that-must-not-leak";
  assert.throws(
    () =>
      validateEnv({
        nodeEnv: "production",
        mongoUri: "",
        jwtSecret: sampleSecret,
        clientUrl: "https://app.example.com",
      }),
    (err) =>
      err instanceof Error &&
      err.message.includes("MONGODB_URI") &&
      !err.message.includes(sampleSecret)
  );

  assert.throws(
    () =>
      validateEnv({
        nodeEnv: "production",
        mongoUri: "mongodb+srv://cluster.example.com/blogsphere",
        jwtSecret: "short-secret",
        clientUrl: "https://app.example.com",
      }),
    (err) =>
      err instanceof Error &&
      err.message.includes("JWT_SECRET") &&
      err.message.includes(String(MIN_PRODUCTION_JWT_SECRET_LENGTH)) &&
      !err.message.includes("short-secret")
  );

  assert.throws(
    () =>
      validateEnv({
        nodeEnv: "production",
        mongoUri: "mongodb+srv://cluster.example.com/blogsphere",
        jwtSecret: "your_secret_key",
        clientUrl: "https://app.example.com",
      }),
    (err) => err instanceof Error && err.message.includes("JWT_SECRET")
  );

  assert.throws(
    () =>
      validateEnv({
        nodeEnv: "production",
        mongoUri: "mongodb+srv://cluster.example.com/blogsphere",
        jwtSecret: "a".repeat(32),
        clientUrl: "",
      }),
    (err) => err instanceof Error && err.message.includes("CLIENT_URL")
  );

  assert.throws(
    () =>
      validateEnv({
        nodeEnv: "production",
        mongoUri: "mongodb+srv://cluster.example.com/blogsphere",
        jwtSecret: "a".repeat(32),
        clientUrl: "*",
      }),
    (err) => err instanceof Error && err.message.includes("wildcard")
  );

  const validProd = validateEnv({
    nodeEnv: "production",
    mongoUri: "mongodb+srv://cluster.example.com/blogsphere",
    jwtSecret: "p".repeat(32),
    clientUrl: "https://app.example.com, https://admin.example.com",
  });
  assert.strictEqual(validProd.isValid, true);
  assert.deepStrictEqual(validProd.allowedOrigins, [
    "https://app.example.com",
    "https://admin.example.com",
  ]);

  // Verify dev/test mode stays non-fatal on missing creds
  const devNotice = validateEnv({
    nodeEnv: "development",
    mongoUri: "",
    jwtSecret: "",
    clientUrl: "",
  });
  assert.strictEqual(devNotice.isValid, false);
  assert.deepStrictEqual(devNotice.missing, ["MONGODB_URI", "JWT_SECRET"]);

  // Verify server startup fails fast in production before listening when invalid
  const startupProbe = spawnSync(process.execPath, ["server.js"], {
    cwd: path.resolve(__dirname, ".."),
    env: {
      ...process.env,
      NODE_ENV: "production",
      MONGODB_URI: "your_mongodb_connection_string",
      JWT_SECRET: "weak",
      CLIENT_URL: "",
      PORT: "0",
    },
    encoding: "utf8",
  });
  assert.notStrictEqual(startupProbe.status, 0);
  const combinedStartupOutput = `${startupProbe.stdout}\n${startupProbe.stderr}`;
  assert(
    combinedStartupOutput.includes("Production environment configuration error"),
    "Production startup failure should print env validation summary"
  );
  assert(
    !combinedStartupOutput.includes("weak"),
    "Production startup failure must never leak JWT secret value"
  );

  const server = app.listen(0);
  try {
    // 3. Helmet security headers (non-production: HSTS disabled, CSP disabled, X-Powered-By hidden)
    const healthRes = await request(server, "GET", "/api/v1/health");
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.headers["x-content-type-options"], "nosniff");
    assert.strictEqual(healthRes.headers["x-frame-options"], "SAMEORIGIN");
    assert.strictEqual(healthRes.headers["x-powered-by"], undefined);
    assert.strictEqual(healthRes.headers["content-security-policy"], undefined);
    assert.strictEqual(healthRes.headers["strict-transport-security"], undefined);

    // 4. Multi-origin CORS (comma-separated, trimmed, exact match, non-browser allowed)
    const allowedOrigin1 = await request(server, "GET", "/api/v1/health", {
      headers: { Origin: "https://app.example.com" },
    });
    assert.strictEqual(allowedOrigin1.status, 200);
    assert.strictEqual(
      allowedOrigin1.headers["access-control-allow-origin"],
      "https://app.example.com"
    );
    assert.strictEqual(allowedOrigin1.headers["access-control-allow-credentials"], "true");

    const allowedOrigin2 = await request(server, "GET", "/api/v1/health", {
      headers: { Origin: "https://admin.example.com" },
    });
    assert.strictEqual(allowedOrigin2.status, 200);
    assert.strictEqual(
      allowedOrigin2.headers["access-control-allow-origin"],
      "https://admin.example.com"
    );

    const allowedLocalhost = await request(server, "GET", "/api/v1/health", {
      headers: { Origin: "http://localhost:5173" },
    });
    assert.strictEqual(allowedLocalhost.status, 200);
    assert.strictEqual(
      allowedLocalhost.headers["access-control-allow-origin"],
      "http://localhost:5173"
    );

    const preflightAllowed = await request(server, "OPTIONS", "/api/v1/blogs", {
      headers: {
        Origin: "https://app.example.com",
        "Access-Control-Request-Method": "GET",
      },
    });
    assert.strictEqual(preflightAllowed.status, 204);
    assert.strictEqual(
      preflightAllowed.headers["access-control-allow-origin"],
      "https://app.example.com"
    );

    const disallowedOrigin = await request(server, "GET", "/api/v1/health", {
      headers: { Origin: "https://evil.example.com" },
    });
    assert.strictEqual(disallowedOrigin.status, 403);
    assert.strictEqual(disallowedOrigin.headers["access-control-allow-origin"], undefined);
    assert.strictEqual(disallowedOrigin.json.success, false);

    const lookalikeOrigin = await request(server, "GET", "/api/v1/health", {
      headers: { Origin: "https://app.example.com.evil.com" },
    });
    assert.strictEqual(lookalikeOrigin.status, 403);
    assert.strictEqual(lookalikeOrigin.headers["access-control-allow-origin"], undefined);

    // 5. Explicit JSON body limit (1mb)
    const normalPayload = JSON.stringify({ data: "a".repeat(64 * 1024) });
    const normalPost = await request(server, "POST", "/api/v1/nonexistent-size-probe", {
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(normalPayload),
      },
      body: normalPayload,
    });
    assert.strictEqual(normalPost.status, 404);

    const oversizedPayload = JSON.stringify({
      data: "a".repeat(1100 * 1024),
    });
    const oversizedPost = await request(server, "POST", "/api/v1/nonexistent-size-probe", {
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(oversizedPayload),
      },
      body: oversizedPayload,
    });
    assert.strictEqual(oversizedPost.status, 413);
    assert.strictEqual(oversizedPost.json.success, false);
    assert.strictEqual(oversizedPost.json.message, "Request payload is too large.");

    // 6. Database-aware readiness endpoint (/api/v1/ready and /api/ready) vs liveness (/health)
    try {
      Object.defineProperty(mongoose.connection, "readyState", {
        value: 0,
        configurable: true,
        writable: true,
      });

      const notReadyV1 = await request(server, "GET", "/api/v1/ready");
      assert.strictEqual(notReadyV1.status, 503);
      assert.strictEqual(notReadyV1.json.success, false);
      assert.strictEqual(notReadyV1.json.status, "not_ready");
      assert.strictEqual(notReadyV1.json.database, "disconnected");
      assert(!notReadyV1.raw.includes("mongodb"));

      const notReadyLegacy = await request(server, "GET", "/api/ready");
      assert.strictEqual(notReadyLegacy.status, 503);
      assert.strictEqual(notReadyLegacy.json.status, "not_ready");

      // Liveness remains 200 even while DB is disconnected
      const livenessWhileDisconnected = await request(server, "GET", "/api/v1/health");
      assert.strictEqual(livenessWhileDisconnected.status, 200);

      mongoose.connection.readyState = 2;
      const connectingRes = await request(server, "GET", "/api/v1/ready");
      assert.strictEqual(connectingRes.status, 503);
      assert.strictEqual(connectingRes.json.database, "connecting");

      mongoose.connection.readyState = 1;
      const readyV1 = await request(server, "GET", "/api/v1/ready");
      assert.strictEqual(readyV1.status, 200);
      assert.strictEqual(readyV1.json.success, true);
      assert.strictEqual(readyV1.json.status, "ready");
      assert.strictEqual(readyV1.json.database, "connected");

      const readyLegacy = await request(server, "GET", "/api/ready");
      assert.strictEqual(readyLegacy.status, 200);
      assert.strictEqual(readyLegacy.json.status, "ready");

      // Readiness endpoint must stay rate-limit exempt beyond 120 GETs/min
      for (let i = 0; i < 125; i += 1) {
        const res = await request(server, "GET", "/api/v1/ready");
        assert.strictEqual(res.status, 200);
      }
    } finally {
      delete mongoose.connection.readyState;
    }

    console.log("All Phase 1 production hardening tests passed.");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((error) => {
  console.error("Phase 1 hardening tests failed:", error);
  process.exit(1);
});
