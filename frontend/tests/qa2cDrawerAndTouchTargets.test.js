import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, rel), "utf8");

async function loadNavbarModule(customReact, routePath = "/") {
  const result = await build({
    entryPoints: [path.resolve(__dirname, "../src/components/common/Navbar.jsx")],
    bundle: false,
    write: false,
    format: "cjs",
    jsx: "transform",
    jsxFactory: "React.createElement",
    jsxFragment: "React.Fragment",
    platform: "node",
  });

  const routerDom = await import("react-router-dom");
  const mod = { exports: {} };
  const fakeRequire = (specifier) => {
    if (specifier === "react") return customReact;
    if (specifier === "react-router-dom") {
      return {
        ...routerDom,
        useNavigate: () => () => {},
        useLocation: () => ({ pathname: routePath }),
      };
    }
    if (specifier === "../../hooks/useAuth") {
      return {
        useAuth: () => ({
          user: null,
          isAuthenticated: false,
          isAuthLoading: false,
          logout: () => {},
        }),
      };
    }
    if (specifier === "./Avatar") return () => null;
    if (specifier === "./ThemeToggle") return () => customReact.createElement("button", { type: "button", className: "theme-toggle-btn" });
    if (specifier === "./Icon") return ({ name }) => customReact.createElement("span", { "data-icon": name });
    if (specifier === "./Button") {
      return ({ children, to, onClick, className = "" }) =>
        to
          ? customReact.createElement("a", { href: to, onClick, className }, children)
          : customReact.createElement("button", { type: "button", onClick, className }, children);
    }
    throw new Error(`Unexpected require: ${specifier}`);
  };

  new Function("React", "module", "exports", "require", result.outputFiles[0].text)(
    customReact,
    mod,
    mod.exports,
    fakeRequire
  );
  return mod.exports;
}

function collectElements(vnode, predicate, acc = []) {
  if (!vnode || typeof vnode !== "object") return acc;
  if (Array.isArray(vnode)) {
    for (const child of vnode) collectElements(child, predicate, acc);
    return acc;
  }
  if (predicate(vnode)) acc.push(vnode);
  if (vnode.props?.children) collectElements(vnode.props.children, predicate, acc);
  return acc;
}

async function runTests() {
  console.log("Running QA-2C Mobile Drawer Focus & Touch Targets Tests...");

  // 1. Rendered static markup verifies initial closed ARIA attributes & structure
  const navbarMod = await loadNavbarModule(React, "/");
  const Navbar = navbarMod.default;
  const closedHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      React.createElement(Navbar, null)
    )
  );
  assert.match(
    closedHtml,
    /<button[^>]*class="mobile-menu-toggle"[^>]*aria-label="Toggle navigation menu"[^>]*aria-expanded="false"[^>]*aria-controls="mobile-navigation-drawer"/
  );
  assert.match(
    closedHtml,
    /<nav[^>]*id="mobile-navigation-drawer"[^>]*class="mobile-nav-drawer "[^>]*aria-label="Mobile navigation"[^>]*aria-hidden="true"/
  );

  // 2. getFirstDrawerFocusable skips disabled, aria-hidden, and invisible nodes to pick first visible enabled link
  const focusedItems = [];
  const hiddenLink = {
    disabled: false,
    getAttribute: () => null,
    offsetParent: null,
    getClientRects: () => [],
    focus: () => focusedItems.push("hidden"),
  };
  const disabledBtn = {
    disabled: true,
    getAttribute: () => null,
    offsetParent: {},
    getClientRects: () => [{ width: 80, height: 44 }],
    focus: () => focusedItems.push("disabled"),
  };
  const firstVisibleLink = {
    disabled: false,
    getAttribute: () => null,
    offsetParent: {},
    getClientRects: () => [{ width: 320, height: 44 }],
    focus: () => focusedItems.push("Home"),
  };
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  try {
    globalThis.window = {
      getComputedStyle: (el) =>
        el === hiddenLink ? { display: "none", visibility: "visible" } : { display: "flex", visibility: "visible" },
    };
    const picked = navbarMod.getFirstDrawerFocusable({
      querySelectorAll: () => [hiddenLink, disabledBtn, firstVisibleLink],
    });
    assert.equal(picked, firstVisibleLink);
  } finally {
    globalThis.window = origWindow;
  }

  // 3. Real Navbar hook lifecycle simulation: open -> focus Home, Escape -> toggle focus, outside click/focusin -> close, same-route -> toggle focus, cross-route -> no toggle focus override
  const listeners = {};
  const toggleFocusLog = [];
  let stateMobileOpen = false;
  let effectCleanups = [];
  const drawerNode = {
    inert: false,
    querySelectorAll: () => [firstVisibleLink],
  };
  const headerNode = {
    contains: (node) => node === headerNode || node === drawerNode || node === firstVisibleLink,
  };
  const toggleBtnNode = { focus: () => toggleFocusLog.push("toggle") };
  const refSlots = [
    { current: headerNode },
    { current: toggleBtnNode },
    { current: drawerNode },
    { current: false },
    { current: null },
  ];
  let refIdx = 0;

  const hookReact = {
    ...React,
    useState: (init) => [
      stateMobileOpen ?? init,
      (updater) => {
        stateMobileOpen =
          typeof updater === "function" ? updater(stateMobileOpen) : updater;
      },
    ],
    useRef: (init) => {
      const slot = refSlots[refIdx] || { current: init };
      refIdx += 1;
      return slot;
    },
    useMemo: (fn) => fn(),
    useEffect: (fn) => {
      const cleanup = fn();
      if (typeof cleanup === "function") effectCleanups.push(cleanup);
    },
  };

  try {
    globalThis.document = {
      addEventListener: (type, fn) => {
        listeners[type] = listeners[type] || [];
        listeners[type].push(fn);
      },
      removeEventListener: (type, fn) => {
        listeners[type] = (listeners[type] || []).filter((f) => f !== fn);
      },
    };
    let nextRafId = 1;
    const rafQueue = new Map();
    globalThis.window = {
      addEventListener: () => {},
      removeEventListener: () => {},
      getComputedStyle: () => ({ display: "flex", visibility: "visible" }),
      requestAnimationFrame: (cb) => {
        const id = nextRafId++;
        rafQueue.set(id, cb);
        return id;
      },
      cancelAnimationFrame: (id) => {
        rafQueue.delete(id);
      },
    };

    const flushRaf = () => {
      for (const [id, cb] of [...rafQueue.entries()]) {
        rafQueue.delete(id);
        cb();
      }
    };

    const { default: HookNavbar } = await loadNavbarModule(hookReact, "/");
    const renderNavbar = () => {
      refIdx = 0;
      for (const c of effectCleanups) c();
      effectCleanups = [];
      return HookNavbar();
    };

    // Closed render: drawer is inert
    let tree = renderNavbar();
    assert.equal(drawerNode.inert, true);
    const toggleBtnEl = collectElements(
      tree,
      (n) => n.type === "button" && n.props?.className === "mobile-menu-toggle"
    )[0];

    // Open drawer -> inert removed, focus moves into drawer's first visible link
    toggleBtnEl.props.onClick();
    assert.equal(stateMobileOpen, true);
    tree = renderNavbar();
    assert.equal(drawerNode.inert, false);
    flushRaf();
    assert.deepEqual(focusedItems, ["Home"]);
    assert.equal(listeners.keydown.length, 2);
    assert.equal(listeners.pointerdown.length, 1);
    assert.equal(listeners.focusin.length, 1);

    // Clicking inside drawer/header does NOT close it
    listeners.pointerdown[0]({ target: firstVisibleLink });
    assert.equal(stateMobileOpen, true);

    // Outside pointerdown closes drawer
    listeners.pointerdown[0]({ target: { id: "outside-main" } });
    assert.equal(stateMobileOpen, false);

    // Re-open -> focusin outside navbar (Tab beyond final item) closes non-modal drawer cleanly
    stateMobileOpen = true;
    tree = renderNavbar();
    listeners.focusin[0]({ target: { id: "main-search-input" } });
    assert.equal(stateMobileOpen, false);

    // Re-open -> Escape closes drawer and restores focus to toggle button
    stateMobileOpen = true;
    toggleFocusLog.length = 0;
    tree = renderNavbar();
    for (const fn of listeners.keydown) fn({ key: "Escape", preventDefault: () => {} });
    assert.equal(stateMobileOpen, false);
    assert.deepEqual(toggleFocusLog, ["toggle"]);

    // Same-route drawer link pointer click ("/") closes drawer and restores focus to toggle button
    stateMobileOpen = true;
    toggleFocusLog.length = 0;
    tree = renderNavbar();
    const drawerEl = collectElements(
      tree,
      (n) => n.props?.id === "mobile-navigation-drawer"
    )[0];
    const drawerLinks = collectElements(
      drawerEl,
      (n) => n.props?.onClick && (n.props?.to === "/" || n.props?.to === "/blogs")
    );
    const homeDrawerLink = drawerLinks.find((n) => n.props.to === "/");
    const blogsDrawerLink = drawerLinks.find((n) => n.props.to === "/blogs");
    assert.ok(homeDrawerLink && blogsDrawerLink);

    homeDrawerLink.props.onClick();
    assert.equal(stateMobileOpen, false);
    flushRaf();
    assert.deepEqual(toggleFocusLog, ["toggle"]);

    // Same-route keyboard Enter ("/") defers toggle focus until Enter keyup so toggle cannot re-open
    stateMobileOpen = true;
    toggleFocusLog.length = 0;
    tree = renderNavbar();
    for (const fn of listeners.keydown) fn({ key: "Enter", preventDefault: () => {} });
    homeDrawerLink.props.onClick();
    assert.equal(stateMobileOpen, false);
    flushRaf();
    assert.deepEqual(toggleFocusLog, []);
    for (const fn of [...listeners.keyup]) fn({ key: "Enter" });
    flushRaf();
    assert.deepEqual(toggleFocusLog, ["toggle"]);

    // Cross-route drawer link click ("/blogs") closes drawer and does NOT steal focus from RouteAccessibilityManager
    stateMobileOpen = true;
    toggleFocusLog.length = 0;
    blogsDrawerLink.props.onClick();
    assert.equal(stateMobileOpen, false);
    flushRaf();
    assert.deepEqual(toggleFocusLog, []);

    // Cleanup removes drawer-open listeners cleanly (StrictMode safety)
    renderNavbar();
    assert.equal(listeners.keydown.length, 1);
    assert.equal(listeners.pointerdown.length, 0);
    assert.equal(listeners.focusin.length, 0);
  } finally {
    globalThis.document = origDocument;
    globalThis.window = origWindow;
  }

  // 4. RouteAccessibilityManager keeps main-content focus behavior on pathname change
  const appSrc = readSrc("../src/App.jsx");
  assert.match(appSrc, /prevPathnameRef\.current === pathname/);
  assert.match(appSrc, /document\.getElementById\("main-content"\)/);
  assert.match(appSrc, /focus\(\{\s*preventScroll:\s*true\s*\}\)/);

  // 5. Touch target CSS rules & preserved layout/badge boundaries
  const variablesCss = readSrc("../src/styles/variables.css");
  const layoutsCss = readSrc("../src/styles/layouts.css");
  const componentsCss = readSrc("../src/styles/components.css");
  const pagesCss = readSrc("../src/styles/pages.css");
  const globalCss = readSrc("../src/styles/global.css");

  assert.match(variablesCss, /--navbar-height:\s*68px;/);
  assert.match(layoutsCss, /\.navbar\s*\{[^}]*height:\s*var\(--navbar-height\);/s);
  assert.match(layoutsCss, /\.brand-logo\s*\{[^}]*min-height:\s*44px;/s);

  assert.match(componentsCss, /\.form-input\s*\{\s*min-height:\s*44px;\s*\}/s);
  assert.match(componentsCss, /\.search-bar\s*\{[^}]*min-height:\s*48px;[^}]*padding:\s*1px 0\.45rem 1px 0\.9rem;/s);
  assert.match(componentsCss, /\.search-bar-input\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.blog-card-author\s*\{[^}]*min-height:\s*44px;/s);
  assert.match(componentsCss, /\.author-card-name\s*\{[^}]*display:\s*block;[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/s);

  assert.match(pagesCss, /\.section-link\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;/s);
  assert.match(pagesCss, /\.trending-title a\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;/s);
  assert.match(pagesCss, /\.trending-meta a\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/s);
  assert.match(
    pagesCss,
    /\.blog-card-meta-top a\.badge,\s*\.trending-item a\.badge,\s*\.article-tags a\.badge\s*\{[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;[^}]*background-clip:\s*padding-box;/s
  );

  // Static .badge remains compact (no 44px rule on base .badge)
  const baseBadgeMatch = globalCss.match(/\.badge\s*\{([^}]*)\}/s);
  assert.ok(baseBadgeMatch);
  assert.doesNotMatch(baseBadgeMatch[1], /min-height:\s*44px/);

  // Focus-visible outlines preserved in global.css
  assert.match(globalCss, /a:focus-visible,[\s\S]*outline:\s*2px solid var\(--color-focus-outline\)/);

  console.log("All QA-2C Mobile Drawer Focus & Touch Targets tests PASSED.");
}

runTests().catch((error) => {
  console.error(error);
  process.exit(1);
});
