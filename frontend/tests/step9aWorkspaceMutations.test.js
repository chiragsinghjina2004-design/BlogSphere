import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build } from "esbuild";
import {
  addPendingKey,
  hasAnyRecordAction,
  hasRecordAction,
  makePendingKey,
  releaseRecordLock,
  removePendingKey,
  tryAcquireRecordLock,
} from "../src/utils/pendingActions.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadModalComponent() {
  const { createPortal } = await import("react-dom");
  const result = await build({
    entryPoints: [path.resolve(__dirname, "../src/components/common/Modal.jsx")],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });
  const mod = { exports: {} };
  const fakeRequire = (specifier) => {
    if (specifier === "react") return React;
    if (specifier === "react-dom") return { createPortal };
    throw new Error(`Unexpected require: ${specifier}`);
  };
  new Function("React", "module", "exports", "require", result.outputFiles[0].text)(
    React,
    mod,
    mod.exports,
    fakeRequire
  );
  return mod.exports.default;
}

async function runTests() {
  console.log("Running Frontend Step 9A Workspace Mutation Safety & Loading Parity Tests...");

  // 1. Immutable Set helpers never mutate previous Set instances
  const set0 = new Set();
  const keyA = makePendingKey("status", "blog-a");
  const keyB = makePendingKey("delete", "blog-b");
  const set1 = addPendingKey(set0, keyA);
  const set2 = addPendingKey(set1, keyB);
  assert.equal(set0.size, 0, "Initial Set must remain untouched");
  assert.equal(set1.size, 1);
  assert.equal(set2.size, 2);
  assert.notEqual(set1, set0);
  assert.notEqual(set2, set1);
  assert.equal(hasRecordAction(set2, "status", "blog-a"), true);
  assert.equal(hasRecordAction(set2, "delete", "blog-b"), true);
  assert.equal(hasRecordAction(set2, "delete", "blog-a"), false);

  const set3 = removePendingKey(set2, keyA);
  assert.equal(set2.size, 2, "Removing key must not mutate prior Set");
  assert.equal(set3.size, 1);
  assert.equal(hasRecordAction(set3, "status", "blog-a"), false);
  assert.equal(hasRecordAction(set3, "delete", "blog-b"), true);

  // Removing a non-existent key returns same Set without allocating unnecessarily
  assert.equal(removePendingKey(set3, "nonexistent:1"), set3);

  // 2. Synchronous ref-lock acquisition, cross-action conflict blocking & independent records
  const lockSet = new Set();
  const acquiredBlog1Status = tryAcquireRecordLock(lockSet, "status", "blog-1", ["status", "delete"]);
  assert.equal(acquiredBlog1Status, "status:blog-1");

  // Duplicate same-action click on same blog blocked synchronously before API call
  assert.equal(
    tryAcquireRecordLock(lockSet, "status", "blog-1", ["status", "delete"]),
    null,
    "Duplicate status click on same blog must be blocked synchronously"
  );

  // Conflicting delete on same blog blocked while status is active
  assert.equal(
    tryAcquireRecordLock(lockSet, "delete", "blog-1", ["status", "featured", "delete"]),
    null,
    "Cannot delete blog while its status mutation is pending"
  );

  // Concurrent mutation on a DIFFERENT blog succeeds independently
  const acquiredBlog2Delete = tryAcquireRecordLock(lockSet, "delete", "blog-2", ["status", "featured", "delete"]);
  assert.equal(acquiredBlog2Delete, "delete:blog-2");
  assert.equal(hasAnyRecordAction(lockSet, ["status", "featured", "delete"], "blog-2"), true);

  // Reverse conflict: status & featured on blog-2 are blocked while blog-2 deletion is pending
  assert.equal(
    tryAcquireRecordLock(lockSet, "status", "blog-2", ["status", "delete"]),
    null,
    "Cannot publish/unpublish blog while its deletion is pending"
  );
  assert.equal(
    tryAcquireRecordLock(lockSet, "featured", "blog-2", ["featured", "delete"]),
    null,
    "Cannot feature/unfeature blog while its deletion is pending"
  );

  releaseRecordLock(lockSet, acquiredBlog1Status);
  assert.equal(hasAnyRecordAction(lockSet, ["status", "delete"], "blog-1"), false);
  // blog-2 lock remains intact when blog-1 releases
  assert.equal(hasRecordAction(lockSet, "delete", "blog-2"), true);
  releaseRecordLock(lockSet, acquiredBlog2Delete);
  assert.equal(lockSet.size, 0);

  // 3. Simulated async pipeline: rejected API promise releases locks in finally, allowing retry,
  //    keeps confirmation context open on failure, and closes only on success.
  let apiAttempts = 0;
  let modalOpen = true;
  let modalError = "";
  let uiPending = new Set();
  const asyncLock = new Set();

  async function runSimulatedDelete(id, shouldFail) {
    const key = tryAcquireRecordLock(asyncLock, "delete", id, ["status", "delete"]);
    if (!key) return { skipped: true };
    uiPending = addPendingKey(uiPending, key);
    try {
      apiAttempts += 1;
      await Promise.resolve();
      if (shouldFail) {
        throw new Error("Simulated delete failure");
      }
      modalOpen = false;
      modalError = "";
      return { skipped: false, ok: true };
    } catch (err) {
      modalError = err.message;
      // Keep modalOpen = true on failure
      return { skipped: false, ok: false };
    } finally {
      releaseRecordLock(asyncLock, key);
      uiPending = removePendingKey(uiPending, key);
    }
  }

  // Trigger rapid duplicate calls while first fails
  const [firstAttempt, duplicateAttempt] = await Promise.all([
    runSimulatedDelete("blog-99", true),
    runSimulatedDelete("blog-99", true),
  ]);
  assert.equal(firstAttempt.ok, false);
  assert.equal(duplicateAttempt.skipped, true);
  assert.equal(apiAttempts, 1, "Duplicate call must not hit API");
  assert.equal(modalOpen, true, "Failed delete must keep confirmation modal open");
  assert.equal(modalError, "Simulated delete failure");
  assert.equal(asyncLock.size, 0, "Lock must release in finally after rejection");
  assert.equal(uiPending.size, 0, "Pending state must clear in finally after rejection");

  // Retry succeeds and closes modal
  const retryAttempt = await runSimulatedDelete("blog-99", false);
  assert.equal(retryAttempt.ok, true);
  assert.equal(apiAttempts, 2);
  assert.equal(modalOpen, false, "Successful delete must close confirmation modal");
  assert.equal(modalError, "");
  assert.equal(asyncLock.size, 0);

  // 4. Backward-compatible Modal SSR markup check (Note: interactive Escape/backdrop requires real DOM/browser)
  const Modal = await loadModalComponent();
  const modalEnabledHtml = renderToStaticMarkup(
    React.createElement(
      Modal,
      { isOpen: true, title: "Confirm", onClose: () => {} },
      React.createElement("p", null, "Body")
    )
  );
  assert.match(modalEnabledHtml, /role="dialog"/);
  assert.match(modalEnabledHtml, /aria-modal="true"/);
  assert.doesNotMatch(modalEnabledHtml, /modal-close"[^>]*disabled/);

  const modalLockedHtml = renderToStaticMarkup(
    React.createElement(
      Modal,
      { isOpen: true, title: "Confirm", disableClose: true, onClose: () => {} },
      React.createElement("p", null, "Body")
    )
  );
  assert.match(modalLockedHtml, /class="modal-close"\s+disabled=""/);

  // 5. Modal source guard assertions for Escape, backdrop, and close button
  const modalSrc = readSrc("../src/components/common/Modal.jsx");
  assert.match(modalSrc, /disableClose = false/);
  assert.match(modalSrc, /disableCloseRef\.current = disableClose/);
  assert.match(modalSrc, /if\s*\(!disableCloseRef\.current && onCloseRef\.current\)/);
  assert.match(modalSrc, /onClick=\{\(\) => \{\s*if \(!disableClose && onClose\) onClose\(\);\s*\}\}/s);

  // 6. Workspace page contract assertions (pending locks, same-record conflict checks,
  //    modal retention on failure, Step 6 Button loading, and untouched Admin search / Button.jsx)
  const expectedPageContracts = [
    [
      "../src/pages/dashboard/MyBlogsPage.jsx",
      ["usePendingRecordLocks", 'runWithLock("status", blog.id, ["status", "delete"]', 'runWithLock("delete", targetId, ["status", "delete"]', "deleteModalError", "disableClose={isDeletingTarget}", 'loadingText="Deleting..."'],
    ],
    [
      "../src/pages/dashboard/BookmarksPage.jsx",
      ["usePendingRecordLocks", 'runWithLock("remove", blogId, ["remove"]', "loading={isRemoving}", 'loadingText="Removing..."'],
    ],
    [
      "../src/pages/admin/ManageUsersPage.jsx",
      ["usePendingRecordLocks", '["status", "role", "delete"]', "confirmModalError", "disableClose={isActionPending}", "loading={isActionPending}"],
    ],
    [
      "../src/pages/admin/ManageBlogsPage.jsx",
      ["usePendingRecordLocks", 'runWithLock("status", blog._id, ["status", "delete"]', '"featured"', '["status", "featured", "delete"]', "deleteModalError", "disableClose={isDeletingTarget}", 'loadingText="Deleting..."'],
    ],
    [
      "../src/pages/admin/ManageCategoriesPage.jsx",
      ["creatingRef", "usePendingRecordLocks", '["update", "delete"]', "disableClose={isUpdating}", "disableClose={isDeleting}", "deleteModalError", "loading={isCreating}", "loading={isUpdating}", "loading={isDeleting}"],
    ],
    [
      "../src/pages/admin/ManageCommentsPage.jsx",
      ["usePendingRecordLocks", '"visibility"', '["visibility", "delete"]', "viewModalError", "deleteModalError", "disableClose={isTogglingViewed}", "disableClose={isDeletingTarget}"],
    ],
    [
      "../src/pages/admin/ManageContactsPage.jsx",
      ["usePendingRecordLocks", 'runWithLock(\n        "status"', '["status", "delete"]', "deleteModalError", "disableClose={isDeletingTarget}", 'loadingText="Deleting..."'],
    ],
  ];

  for (const [relPath, snippets] of expectedPageContracts) {
    const src = readSrc(relPath);
    for (const snippet of snippets) {
      assert.ok(src.includes(snippet), `${relPath} missing expected snippet: ${snippet}`);
    }
    // Verify confirmation modals do NOT unconditionally close inside catch/finally
    assert.doesNotMatch(
      src,
      /catch\s*\([^)]*\)\s*\{[^}]*(?:setDeleteTarget|setConfirmAction)\(null\)/s,
      `${relPath} must not close confirmation modal in catch`
    );
    assert.doesNotMatch(
      src,
      /finally\s*\{[^}]*(?:setDeleteTarget|setConfirmAction)\(null\)/s,
      `${relPath} must not close confirmation modal in finally`
    );
  }

  // 7. Strict boundaries: Button.jsx & Step 9B Admin search fetch handlers remain untouched
  const buttonSrc = readSrc("../src/components/common/Button.jsx");
  assert.match(buttonSrc, /loading = false,/);
  for (const adminFile of [
    "../src/pages/admin/ManageUsersPage.jsx",
    "../src/pages/admin/ManageBlogsPage.jsx",
    "../src/pages/admin/ManageCommentsPage.jsx",
    "../src/pages/admin/ManageContactsPage.jsx",
  ]) {
    assert.doesNotMatch(
      readSrc(adminFile),
      /AbortController/,
      `${adminFile} must not implement Step 9B AbortController yet`
    );
  }

  console.log("ALL FRONTEND STEP 9A WORKSPACE MUTATION SAFETY TESTS PASSED.");
}

runTests().catch((err) => {
  console.error("FRONTEND STEP 9A WORKSPACE MUTATION TEST FAILED:", err);
  process.exit(1);
});
