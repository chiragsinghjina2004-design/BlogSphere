import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import Avatar from "./Avatar";
import Button from "./Button";
import Icon from "./Icon";
import ThemeToggle from "./ThemeToggle";

const PUBLIC_NAV_ITEMS = [
  { label: "Home", to: "/" },
  { label: "Blogs", to: "/blogs" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

export function getFirstDrawerFocusable(container) {
  if (!container) return null;
  const candidates = container.querySelectorAll(
    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  for (const el of candidates) {
    if (el.disabled || el.getAttribute("aria-hidden") === "true") continue;
    if (typeof window.getComputedStyle === "function") {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
    }
    const hasRects =
      typeof el.getClientRects === "function" && el.getClientRects().length > 0;
    if (el.offsetParent === null && !hasRects) continue;
    return el;
  }
  return null;
}

function Navbar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, isAuthenticated, isAuthLoading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef(null);
  const toggleBtnRef = useRef(null);
  const drawerRef = useRef(null);
  const enterPressedRef = useRef(false);
  const pendingFocusCleanupRef = useRef(null);

  const closeMenu = () => setMobileOpen(false);

  const scheduleToggleFocus = () => {
    if (pendingFocusCleanupRef.current) {
      pendingFocusCleanupRef.current();
      pendingFocusCleanupRef.current = null;
    }

    const focusToggleNextFrame = () => {
      const rafId = window.requestAnimationFrame(() => {
        toggleBtnRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(rafId);
    };

    if (!enterPressedRef.current) {
      pendingFocusCleanupRef.current = focusToggleNextFrame();
      return;
    }

    let cancelRaf = null;
    function handleKeyUp(event) {
      if (event.key !== "Enter") return;
      document.removeEventListener("keyup", handleKeyUp, true);
      cancelRaf = focusToggleNextFrame();
    }

    document.addEventListener("keyup", handleKeyUp, true);
    pendingFocusCleanupRef.current = () => {
      document.removeEventListener("keyup", handleKeyUp, true);
      if (cancelRaf) cancelRaf();
    };
  };

  function handleDrawerLinkClick(targetPath) {
    setMobileOpen(false);
    if (targetPath === pathname) {
      scheduleToggleFocus();
    }
  }

  useEffect(() => {
    function trackKeyDown(event) {
      if (event.key === "Enter") enterPressedRef.current = true;
    }
    function trackKeyUp(event) {
      if (event.key === "Enter") enterPressedRef.current = false;
    }
    function resetKeyTrack() {
      enterPressedRef.current = false;
    }

    document.addEventListener("keydown", trackKeyDown, true);
    document.addEventListener("keyup", trackKeyUp, true);
    window.addEventListener("blur", resetKeyTrack);

    return () => {
      document.removeEventListener("keydown", trackKeyDown, true);
      document.removeEventListener("keyup", trackKeyUp, true);
      window.removeEventListener("blur", resetKeyTrack);
      if (pendingFocusCleanupRef.current) {
        pendingFocusCleanupRef.current();
        pendingFocusCleanupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (drawerRef.current) {
      drawerRef.current.inert = !mobileOpen;
    }

    if (!mobileOpen) return undefined;

    const rafId = window.requestAnimationFrame(() => {
      const firstFocusable = getFirstDrawerFocusable(drawerRef.current);
      if (firstFocusable && typeof firstFocusable.focus === "function") {
        firstFocusable.focus();
      }
    });

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        toggleBtnRef.current?.focus();
      }
    }

    function handlePointerDown(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMobileOpen(false);
      }
    }

    function handleFocusIn(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMobileOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("focusin", handleFocusIn);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [mobileOpen]);

  const isConfirmedUser = !isAuthLoading && isAuthenticated && Boolean(user);
  const isConfirmedAdmin = isConfirmedUser && user.role === "admin";
  const workspacePath = isConfirmedAdmin ? "/admin" : "/dashboard";

  const navItems = useMemo(() => {
    const items = [...PUBLIC_NAV_ITEMS];
    if (isConfirmedUser) {
      items.push({ label: "Dashboard", to: "/dashboard" });
    }
    if (isConfirmedAdmin) {
      items.push({ label: "Admin", to: "/admin" });
    }
    return items;
  }, [isConfirmedUser, isConfirmedAdmin]);

  function handleLogout() {
    logout();
    closeMenu();
    navigate("/login");
  }

  return (
    <header ref={headerRef} className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">
            B
          </span>
          <span>BlogSphere</span>
        </Link>

        <nav className="navbar-links" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="navbar-end">
          <div className="navbar-actions">
            {isAuthLoading ? null : isConfirmedUser ? (
              <>
                <Button variant="ghost" size="sm" to={workspacePath}>
                  <Avatar src={user.avatar} name={user.name} size="xs" />
                  <span className="navbar-user-name">{user.name}</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" to="/login">
                  Log in
                </Button>
                <Button variant="primary" size="sm" to="/register">
                  Get started
                </Button>
              </>
            )}
          </div>

          <ThemeToggle />

          <button
            ref={toggleBtnRef}
            type="button"
            className="mobile-menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            <Icon
              name={mobileOpen ? "close" : "menu"}
              size={20}
              strokeWidth={2}
            />
          </button>
        </div>
      </div>

      <nav
        ref={drawerRef}
        id="mobile-navigation-drawer"
        className={`mobile-nav-drawer ${mobileOpen ? "open" : ""}`}
        aria-label="Mobile navigation"
        aria-hidden={!mobileOpen}
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
            onClick={() => handleDrawerLinkClick(item.to)}
          >
            {item.label}
          </NavLink>
        ))}
        <div className="mobile-nav-actions">
          {isAuthLoading ? null : isConfirmedUser ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                to={workspacePath}
                onClick={() => handleDrawerLinkClick(workspacePath)}
              >
                <Avatar src={user.avatar} name={user.name} size="xs" />
                <span className="navbar-user-name">{user.name}</span>
              </Button>
              <Button variant="primary" size="sm" onClick={handleLogout}>
                Log out
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                to="/login"
                onClick={() => handleDrawerLinkClick("/login")}
              >
                Log in
              </Button>
              <Button
                variant="primary"
                size="sm"
                to="/register"
                onClick={() => handleDrawerLinkClick("/register")}
              >
                Get started
              </Button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
