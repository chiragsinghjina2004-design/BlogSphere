import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import Avatar from "../common/Avatar";
import Button from "../common/Button";
import Icon from "../common/Icon";

function Sidebar({
  id,
  roleLabel,
  navItems,
  isOpen,
  onClose,
  openerRef,
  secondaryLinks = [],
}) {
  const navigate = useNavigate();
  const { user, isAuthenticated, isAuthLoading, logout } = useAuth();
  const sidebarRef = useRef(null);
  const closeBtnRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 960px)").matches
      : false
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const mq = window.matchMedia("(max-width: 960px)");
    const updateMatch = () => setIsMobileViewport(mq.matches);
    updateMatch();
    mq.addEventListener("change", updateMatch);
    return () => mq.removeEventListener("change", updateMatch);
  }, []);

  useEffect(() => {
    const shouldBeInert = isMobileViewport && !isOpen;
    if (sidebarRef.current) {
      sidebarRef.current.inert = shouldBeInert;
    }
  }, [isMobileViewport, isOpen]);

  useEffect(() => {
    if (!isMobileViewport || !isOpen) return undefined;

    closeBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        if (onCloseRef.current) onCloseRef.current();
        openerRef?.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMobileViewport, isOpen, openerRef]);

  function handleLogout() {
    logout();
    if (onClose) onClose();
    navigate("/login");
  }

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={sidebarRef}
        id={id}
        className={`sidebar ${isOpen ? "open" : ""}`}
        aria-label={`${roleLabel} navigation`}
        aria-hidden={isMobileViewport && !isOpen ? "true" : undefined}
      >
        <div className="sidebar-header">
          <Link to="/" className="brand-logo" onClick={onClose}>
            <span className="brand-mark" aria-hidden="true">
              B
            </span>
            <span>BlogSphere</span>
          </Link>
          <span className="sidebar-role-tag">{roleLabel}</span>
          <button
            ref={closeBtnRef}
            type="button"
            className="sidebar-close-btn"
            onClick={() => {
              if (onClose) onClose();
              openerRef?.current?.focus();
            }}
            aria-label="Close sidebar"
          >
            <Icon name="close" size={18} strokeWidth={2} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <p className="sidebar-section-label">Workspace</p>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
              onClick={onClose}
            >
              {item.icon && <Icon name={item.icon} size={17} strokeWidth={1.9} />}
              <span>{item.label}</span>
            </NavLink>
          ))}

          {secondaryLinks.length > 0 && (
            <>
              <p className="sidebar-section-label">Quick Switch</p>
              {secondaryLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="sidebar-link"
                  onClick={onClose}
                >
                  {item.icon && <Icon name={item.icon} size={17} strokeWidth={1.9} />}
                  <span>{item.label}</span>
                </Link>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          {isAuthenticated && user && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.65rem",
                paddingBottom: "0.5rem",
                marginBottom: "0.2rem",
                borderBottom: "1px solid var(--color-border)",
                fontSize: "0.84rem",
              }}
            >
              <Avatar src={user.avatar} name={user.name} size="sm" />
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    fontWeight: 600,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {user.name}
                </p>
                <p
                  style={{
                    color: "var(--color-text-secondary)",
                    fontSize: "0.78rem",
                  }}
                >
                  Signed in ({user.role})
                </p>
              </div>
            </div>
          )}

          {isAuthLoading ? (
            <p
              style={{
                color: "var(--color-text-secondary)",
                fontSize: "0.82rem",
              }}
            >
              Checking session...
            </p>
          ) : isAuthenticated ? (
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              onClick={handleLogout}
            >
              <Icon name="logout" size={16} strokeWidth={1.9} />
              <span>Log out</span>
            </Button>
          ) : (
            <Button variant="primary" size="sm" fullWidth to="/login" onClick={onClose}>
              <Icon name="user" size={16} strokeWidth={1.9} />
              <span>Log in</span>
            </Button>
          )}

          <Button variant="secondary" size="sm" fullWidth to="/blogs">
            <Icon name="compass" size={16} strokeWidth={1.9} />
            <span>Browse Public Blogs</span>
          </Button>
          <Button variant="ghost" size="sm" fullWidth to="/">
            <Icon name="home" size={16} strokeWidth={1.9} />
            <span>Back to Homepage</span>
          </Button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
