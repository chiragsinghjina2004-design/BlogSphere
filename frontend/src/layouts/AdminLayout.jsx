import { useRef, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Button from "../components/common/Button";
import EmptyState from "../components/common/EmptyState";
import Icon from "../components/common/Icon";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ThemeToggle from "../components/common/ThemeToggle";
import Sidebar from "../components/dashboard/Sidebar";

const ADMIN_NAV_ITEMS = [
  { label: "Admin Overview", to: "/admin", end: true, icon: "shield" },
  { label: "Manage Users", to: "/admin/users", icon: "users" },
  { label: "Manage Blogs", to: "/admin/blogs", icon: "fileText" },
  { label: "Manage Categories", to: "/admin/categories", icon: "tag" },
  { label: "Manage Comments", to: "/admin/comments", icon: "messageSquare" },
  { label: "Contact Messages", to: "/admin/contacts", icon: "mail" },
];

const SECONDARY_LINKS = [
  { label: "Writer Dashboard", to: "/dashboard", icon: "grid" },
];

function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuToggleRef = useRef(null);
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return (
      <div className="container" style={{ padding: "4rem 1.5rem" }}>
        <LoadingSpinner label="Checking administrator access..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (user?.role !== "admin") {
    return (
      <div className="container" style={{ padding: "4rem 1.5rem" }}>
        <EmptyState
          title="Access Denied (403)"
          message="Administrator privileges are required to access the Admin Console."
          action={
            <div className="table-actions" style={{ justifyContent: "center" }}>
              <Button variant="primary" to="/dashboard">
                Go to Dashboard
              </Button>
              <Button variant="secondary" to="/blogs">
                Browse Blogs
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="workspace-layout">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Sidebar
        id="admin-sidebar"
        roleLabel="Admin"
        navItems={ADMIN_NAV_ITEMS}
        secondaryLinks={SECONDARY_LINKS}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        openerRef={menuToggleRef}
      />

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="workspace-topbar-left">
            <button
              ref={menuToggleRef}
              type="button"
              className="mobile-menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              aria-expanded={sidebarOpen}
              aria-controls="admin-sidebar"
            >
              <Icon name="menu" size={20} strokeWidth={2} />
            </button>
            <span className="workspace-topbar-title">Admin Console</span>
          </div>

          <div className="workspace-topbar-actions">
            <ThemeToggle />
            <Button variant="secondary" size="sm" to="/blogs">
              View Live Site
            </Button>
          </div>
        </header>

        <main id="main-content" className="workspace-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
