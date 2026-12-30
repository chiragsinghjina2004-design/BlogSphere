import { useRef, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Button from "../components/common/Button";
import Icon from "../components/common/Icon";
import LoadingSpinner from "../components/common/LoadingSpinner";
import ThemeToggle from "../components/common/ThemeToggle";
import Sidebar from "../components/dashboard/Sidebar";

const DASHBOARD_NAV_ITEMS = [
  { label: "Overview", to: "/dashboard", end: true, icon: "grid" },
  { label: "Create Blog", to: "/dashboard/blogs/create", icon: "pen" },
  { label: "My Blogs", to: "/dashboard/blogs", end: true, icon: "fileText" },
  { label: "Bookmarks", to: "/dashboard/bookmarks", icon: "bookmark" },
  { label: "My Profile", to: "/dashboard/profile", icon: "user" },
];

function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menuToggleRef = useRef(null);
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const location = useLocation();

  if (isAuthLoading) {
    return (
      <div className="container" style={{ padding: "4rem 1.5rem" }}>
        <LoadingSpinner label="Verifying your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const secondaryLinks =
    !isAuthLoading && isAuthenticated && user?.role === "admin"
      ? [{ label: "Admin Console", to: "/admin" }]
      : [];

  return (
    <div className="workspace-layout">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Sidebar
        id="dashboard-sidebar"
        roleLabel="Writer"
        navItems={DASHBOARD_NAV_ITEMS}
        secondaryLinks={secondaryLinks}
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
              aria-label="Open dashboard menu"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-sidebar"
            >
              <Icon name="menu" size={20} strokeWidth={2} />
            </button>
            <span className="workspace-topbar-title">Creator Dashboard</span>
          </div>

          <div className="workspace-topbar-actions">
            <ThemeToggle />
            <Button variant="primary" size="sm" to="/dashboard/blogs/create">
              + Write Story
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

export default DashboardLayout;
