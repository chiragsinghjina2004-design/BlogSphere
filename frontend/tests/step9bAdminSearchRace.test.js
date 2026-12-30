import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Simulates the exact requestCounterRef + isMountedRef + cleanup lifecycle
 * implemented in ManageUsersPage, ManageBlogsPage, ManageCommentsPage, and ManageContactsPage.
 * (Simulated async harness; does not mount React components or perform network cancellation.)
 */
function createSequencedLoaderController() {
  const requestCounterRef = { current: 0 };
  const isMountedRef = { current: true };

  const state = {
    items: [],
    pagination: { currentPage: 1, totalPages: 1 },
    errorMessage: "",
    isLoading: true,
    stateWriteCount: 0,
  };

  function mount() {
    isMountedRef.current = true;
  }

  function unmount() {
    isMountedRef.current = false;
    requestCounterRef.current += 1;
  }

  function invalidateEffect() {
    requestCounterRef.current += 1;
  }

  async function load(fetcher) {
    const requestId = ++requestCounterRef.current;
    state.isLoading = true;
    state.errorMessage = "";
    try {
      const data = await fetcher();
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return { applied: false, requestId };
      }
      state.items = data.items || [];
      state.pagination = data.pagination || { currentPage: 1, totalPages: 1 };
      state.stateWriteCount += 1;
      return { applied: true, requestId };
    } catch (error) {
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return { applied: false, requestId };
      }
      state.errorMessage = error.message || "Failed to load";
      state.stateWriteCount += 1;
      return { applied: false, errorRecorded: true, requestId };
    } finally {
      if (isMountedRef.current && requestId === requestCounterRef.current) {
        state.isLoading = false;
      }
    }
  }

  return { state, mount, unmount, invalidateEffect, load };
}

async function runTests() {
  console.log("Running Frontend Step 9B Admin Search Race Protection Tests...");

  // =========================================================================
  // 1. Simulated async tests: out-of-order resolution, late errors, loading,
  //    unmount safety, StrictMode remount, and Retry superseding
  // =========================================================================
  {
    const ctrl = createSequencedLoaderController();
    const req1 = deferred();
    const req2 = deferred();

    const p1 = ctrl.load(() => req1.promise);
    const p2 = ctrl.load(() => req2.promise);

    // Request #2 (newer search) resolves quickly
    req2.resolve({
      items: ["newer-user"],
      pagination: { currentPage: 1, totalPages: 1 },
    });
    const res2 = await p2;
    assert.equal(res2.applied, true);
    assert.deepEqual(ctrl.state.items, ["newer-user"]);
    assert.equal(ctrl.state.isLoading, false);

    // Slow old Request #1 resolves later — must NOT overwrite newer data
    req1.resolve({
      items: ["stale-user"],
      pagination: { currentPage: 2, totalPages: 5 },
    });
    const res1 = await p1;
    assert.equal(res1.applied, false);
    assert.deepEqual(ctrl.state.items, ["newer-user"]);
    assert.deepEqual(ctrl.state.pagination, { currentPage: 1, totalPages: 1 });
  }

  // Old request rejecting AFTER newer request succeeds must not clobber success state
  {
    const ctrl = createSequencedLoaderController();
    const req1 = deferred();
    const req2 = deferred();

    const p1 = ctrl.load(() => req1.promise);
    const p2 = ctrl.load(() => req2.promise);

    req2.resolve({
      items: ["fresh-blog"],
      pagination: { currentPage: 1, totalPages: 2 },
    });
    await p2;

    req1.reject(new Error("Stale timeout error"));
    const res1 = await p1;
    assert.equal(res1.applied, false);
    assert.equal(ctrl.state.errorMessage, "");
    assert.deepEqual(ctrl.state.items, ["fresh-blog"]);
    assert.equal(ctrl.state.isLoading, false);
  }

  // Old request finally block must NOT reset isLoading while newer request is active
  {
    const ctrl = createSequencedLoaderController();
    const req1 = deferred();
    const req2 = deferred();

    const p1 = ctrl.load(() => req1.promise);
    const p2 = ctrl.load(() => req2.promise);

    req1.resolve({ items: ["stale-comment"], pagination: { currentPage: 1, totalPages: 1 } });
    await p1;
    assert.equal(ctrl.state.isLoading, true, "Stale request must not clear isLoading while #2 is active");
    assert.deepEqual(ctrl.state.items, []);

    req2.resolve({ items: ["latest-comment"], pagination: { currentPage: 1, totalPages: 1 } });
    await p2;
    assert.equal(ctrl.state.isLoading, false);
    assert.deepEqual(ctrl.state.items, ["latest-comment"]);
  }

  // Requests resolving or rejecting after unmount must not write state
  {
    const ctrl = createSequencedLoaderController();
    const req = deferred();
    const reqErr = deferred();

    const pSuccess = ctrl.load(() => req.promise);
    ctrl.unmount();
    req.resolve({ items: ["ghost"], pagination: { currentPage: 1, totalPages: 1 } });
    await pSuccess;

    const pFail = ctrl.load(() => reqErr.promise);
    ctrl.unmount();
    reqErr.reject(new Error("Post-unmount error"));
    await pFail;

    assert.equal(ctrl.state.stateWriteCount, 0);
    assert.deepEqual(ctrl.state.items, []);
    assert.equal(ctrl.state.errorMessage, "");
  }

  // React 18 StrictMode setup -> cleanup -> remount behavior
  {
    const ctrl = createSequencedLoaderController();
    const firstMountReq = deferred();
    const secondMountReq = deferred();

    ctrl.mount();
    const pFirst = ctrl.load(() => firstMountReq.promise);
    // StrictMode cleanup
    ctrl.unmount();
    ctrl.invalidateEffect();
    // StrictMode remount restores isMountedRef = true
    ctrl.mount();
    const pSecond = ctrl.load(() => secondMountReq.promise);

    firstMountReq.resolve({ items: ["mount-1"], pagination: { currentPage: 1, totalPages: 1 } });
    await pFirst;
    assert.deepEqual(ctrl.state.items, []);
    assert.equal(ctrl.state.isLoading, true);

    secondMountReq.resolve({ items: ["mount-2"], pagination: { currentPage: 1, totalPages: 1 } });
    await pSecond;
    assert.deepEqual(ctrl.state.items, ["mount-2"]);
    assert.equal(ctrl.state.isLoading, false);
  }

  // Retry supersedes older in-flight request
  {
    const ctrl = createSequencedLoaderController();
    const stuckReq = deferred();
    const retryReq = deferred();

    const pStuck = ctrl.load(() => stuckReq.promise);
    const pRetry = ctrl.load(() => retryReq.promise);

    retryReq.resolve({ items: ["retried-contact"], pagination: { currentPage: 1, totalPages: 1 } });
    await pRetry;
    stuckReq.resolve({ items: ["old-contact"], pagination: { currentPage: 3, totalPages: 3 } });
    await pStuck;

    assert.deepEqual(ctrl.state.items, ["retried-contact"]);
    assert.deepEqual(ctrl.state.pagination, { currentPage: 1, totalPages: 1 });
  }

  // Independent controllers across multiple Admin pages do not interfere
  {
    const usersCtrl = createSequencedLoaderController();
    const blogsCtrl = createSequencedLoaderController();
    const uReq = deferred();
    const bReq = deferred();

    const pu = usersCtrl.load(() => uReq.promise);
    const pb = blogsCtrl.load(() => bReq.promise);

    usersCtrl.unmount();
    bReq.resolve({ items: ["blog-1"], pagination: { currentPage: 1, totalPages: 1 } });
    uReq.resolve({ items: ["user-1"], pagination: { currentPage: 1, totalPages: 1 } });
    await Promise.all([pu, pb]);

    assert.deepEqual(usersCtrl.state.items, []);
    assert.deepEqual(blogsCtrl.state.items, ["blog-1"]);
  }

  // =========================================================================
  // 2. Source assertions across all 4 Admin pages & untouched exclusions
  //    (Source assertions confirm implementation patterns, not live React runtime)
  // =========================================================================
  const adminTargets = [
    ["../src/pages/admin/ManageUsersPage.jsx", "loadUsers", "setUsers"],
    ["../src/pages/admin/ManageBlogsPage.jsx", "loadBlogs", "setBlogs"],
    ["../src/pages/admin/ManageCommentsPage.jsx", "loadComments", "setComments"],
    ["../src/pages/admin/ManageContactsPage.jsx", "loadContacts", "setMessages"],
  ];

  for (const [relPath, loaderName, listSetter] of adminTargets) {
    const src = readSrc(relPath);

    assert.match(src, /const requestCounterRef = useRef\(0\);/, `${relPath} must declare requestCounterRef`);
    assert.match(src, /const isMountedRef = useRef\(true\);/, `${relPath} must declare isMountedRef`);
    assert.match(
      src,
      /useEffect\(\(\) => \{\s*isMountedRef\.current = true;\s*return \(\) => \{\s*isMountedRef\.current = false;\s*requestCounterRef\.current \+= 1;\s*\};\s*\}, \[\]\);/s,
      `${relPath} must manage isMountedRef and invalidate counter on unmount`
    );
    assert.match(
      src,
      new RegExp(`const ${loaderName} = useCallback\\(async \\(\\) => \\{\\s*const requestId = \\+\\+requestCounterRef\\.current;`),
      `${relPath} ${loaderName} must increment requestCounterRef synchronously`
    );
    assert.match(
      src,
      new RegExp(`if \\(!isMountedRef\\.current \\|\\| requestId !== requestCounterRef\\.current\\) \\{\\s*return;\\s*\\}\\s*${listSetter}\\(`, "s"),
      `${relPath} must guard ${listSetter} against stale/unmounted updates`
    );
    assert.match(
      src,
      /\} catch \(error\) \{\s*if \(!isMountedRef\.current \|\| requestId !== requestCounterRef\.current\) \{\s*return;\s*\}\s*setErrorMessage\(/s,
      `${relPath} must guard setErrorMessage against stale/unmounted errors`
    );
    assert.match(
      src,
      /\} finally \{\s*if \(isMountedRef\.current && requestId === requestCounterRef\.current\) \{\s*setIsLoading\(false\);\s*\}\s*\}/s,
      `${relPath} must guard setIsLoading(false) in finally`
    );
    assert.match(
      src,
      new RegExp(`useEffect\\(\\(\\) => \\{\\s*${loaderName}\\(\\);\\s*return \\(\\) => \\{\\s*requestCounterRef\\.current \\+= 1;\\s*\\};\\s*\\}, \\[${loaderName}\\]\\);`, "s"),
      `${relPath} effect cleanup must invalidate superseded ${loaderName}`
    );
    assert.doesNotMatch(
      src,
      /AbortController/,
      `${relPath} must use response invalidation, not AbortController`
    );
    assert.match(src, /usePendingRecordLocks/, `${relPath} must preserve Step 9A mutation locks`);
  }

  // Verify functional viewTarget updaters from Step 9A micro-fixes remain intact
  const commentsSrc = readSrc("../src/pages/admin/ManageCommentsPage.jsx");
  const contactsSrc = readSrc("../src/pages/admin/ManageContactsPage.jsx");
  assert.match(commentsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === comment\._id \? updated : prev/s);
  assert.match(contactsSrc, /setViewTarget\(\(prev\) =>\s*prev\?\._id === messageId \? updated : prev/s);

  // Verify exclusions: adminService & apiClient unchanged (no signal added)
  const adminSvc = readSrc("../src/services/adminService.js");
  const apiClient = readSrc("../src/services/apiClient.js");
  assert.doesNotMatch(adminSvc, /\bsignal\b/);
  assert.match(apiClient, /export async function apiRequest/);

  console.log("ALL FRONTEND STEP 9B ADMIN SEARCH RACE PROTECTION TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 9B ADMIN SEARCH RACE TEST FAILED:", err);
  process.exit(1);
});
