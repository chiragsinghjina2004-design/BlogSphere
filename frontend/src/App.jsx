import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Route, Routes, matchPath, useLocation } from "react-router-dom";

import AdminLayout from "./layouts/AdminLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import MainLayout from "./layouts/MainLayout";

import RouteErrorBoundary from "./components/common/RouteErrorBoundary";
import {
  ActivityListSkeleton,
  ArticleSkeleton,
  AuthorProfileSkeleton,
  BlogGridSkeleton,
  FormPanelSkeleton,
  StatGridSkeleton,
  TableSkeleton,
} from "./components/common/Skeleton";
import HomePage from "./pages/public/HomePage";

const AboutPage = lazy(() => import("./pages/public/AboutPage"));
const AuthorProfilePage = lazy(() => import("./pages/public/AuthorProfilePage"));
const BlogDetailsPage = lazy(() => import("./pages/public/BlogDetailsPage"));
const BlogsPage = lazy(() => import("./pages/public/BlogsPage"));
const ContactPage = lazy(() => import("./pages/public/ContactPage"));
const NotFoundPage = lazy(() => import("./pages/public/NotFoundPage"));

const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));

const BookmarksPage = lazy(() => import("./pages/dashboard/BookmarksPage"));
const CreateBlogPage = lazy(() => import("./pages/dashboard/CreateBlogPage"));
const DashboardPage = lazy(() => import("./pages/dashboard/DashboardPage"));
const EditBlogPage = lazy(() => import("./pages/dashboard/EditBlogPage"));
const MyBlogsPage = lazy(() => import("./pages/dashboard/MyBlogsPage"));
const ProfilePage = lazy(() => import("./pages/dashboard/ProfilePage"));

const AdminDashboardPage = lazy(() => import("./pages/admin/AdminDashboardPage"));
const ManageBlogsPage = lazy(() => import("./pages/admin/ManageBlogsPage"));
const ManageCategoriesPage = lazy(() => import("./pages/admin/ManageCategoriesPage"));
const ManageCommentsPage = lazy(() => import("./pages/admin/ManageCommentsPage"));
const ManageContactsPage = lazy(() => import("./pages/admin/ManageContactsPage"));
const ManageUsersPage = lazy(() => import("./pages/admin/ManageUsersPage"));

const ROUTE_TITLES = [
  { pattern: "/", title: "Home" },
  { pattern: "/blogs", title: "All Published Blogs" },
  { pattern: "/blogs/:slug", title: "Article" },
  { pattern: "/author/:id", title: "Author Profile" },
  { pattern: "/about", title: "About BlogSphere" },
  { pattern: "/contact", title: "Contact BlogSphere" },
  { pattern: "/login", title: "Log In" },
  { pattern: "/register", title: "Create Account" },
  { pattern: "/forgot-password", title: "Forgot Password" },
  { pattern: "/reset-password", title: "Reset Password" },
  { pattern: "/dashboard", title: "Writer Dashboard" },
  { pattern: "/dashboard/blogs", title: "My Blogs" },
  { pattern: "/dashboard/blogs/create", title: "Create Blog" },
  { pattern: "/dashboard/blogs/edit/:id", title: "Edit Blog" },
  { pattern: "/dashboard/bookmarks", title: "Saved Bookmarks" },
  { pattern: "/dashboard/profile", title: "My Profile" },
  { pattern: "/admin", title: "Admin Overview" },
  { pattern: "/admin/users", title: "Manage Users" },
  { pattern: "/admin/blogs", title: "Manage Blogs" },
  { pattern: "/admin/categories", title: "Manage Categories" },
  { pattern: "/admin/comments", title: "Manage Comments" },
  { pattern: "/admin/contacts", title: "Contact Messages" },
];

function getRoutePageTitle(pathname) {
  const matched = ROUTE_TITLES.find((item) =>
    Boolean(matchPath({ path: item.pattern, end: true }, pathname))
  );
  return matched ? matched.title : "Page Not Found";
}

function PublicRouteFallback({ children }) {
  return (
    <div className="editorial-section-page">
      <div className="container">{children}</div>
    </div>
  );
}

function WorkspaceOverviewFallback() {
  return (
    <div className="skeleton-stack" style={{ gap: "1.5rem" }} aria-busy="true">
      <StatGridSkeleton count={4} />
      <ActivityListSkeleton rows={4} />
    </div>
  );
}

function LazyRoute({ element, fallback, resetKey }) {
  return (
    <RouteErrorBoundary resetKey={resetKey}>
      <Suspense fallback={fallback}>{element}</Suspense>
    </RouteErrorBoundary>
  );
}

function RouteAccessibilityManager() {
  const { pathname } = useLocation();
  const prevPathnameRef = useRef(pathname);
  const [routeAnnouncement, setRouteAnnouncement] = useState("");

  useEffect(() => {
    const pageTitle = getRoutePageTitle(pathname);
    document.title =
      pathname === "/"
        ? "BlogSphere — Read, Write and Share Stories"
        : `${pageTitle} | BlogSphere`;

    window.scrollTo(0, 0);

    if (prevPathnameRef.current === pathname) {
      return undefined;
    }

    prevPathnameRef.current = pathname;
    setRouteAnnouncement(pageTitle);

    const focusMain = () => {
      const mainEl = document.getElementById("main-content");
      if (mainEl && typeof mainEl.focus === "function") {
        mainEl.focus({ preventScroll: true });
      }
    };

    const rafId = window.requestAnimationFrame(focusMain);
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {routeAnnouncement}
    </div>
  );
}

function App() {
  const { pathname } = useLocation();

  return (
    <>
      <RouteAccessibilityManager />
      <Routes>
        {/* Public & Auth Routes */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/blogs"
            element={
              <LazyRoute
                element={<BlogsPage />}
                fallback={
                  <PublicRouteFallback>
                    <BlogGridSkeleton count={6} label="Loading published blogs..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/blogs/:slug"
            element={
              <LazyRoute
                element={<BlogDetailsPage />}
                fallback={
                  <div className="editorial-section-page">
                    <ArticleSkeleton label="Loading story..." />
                  </div>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/author/:id"
            element={
              <LazyRoute
                element={<AuthorProfilePage />}
                fallback={
                  <PublicRouteFallback>
                    <AuthorProfileSkeleton label="Loading author profile..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/about"
            element={
              <LazyRoute
                element={<AboutPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={4} label="Loading page..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/contact"
            element={
              <LazyRoute
                element={<ContactPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={4} label="Loading contact form..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/login"
            element={
              <LazyRoute
                element={<LoginPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={3} label="Loading login..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/register"
            element={
              <LazyRoute
                element={<RegisterPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={4} label="Loading registration..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/forgot-password"
            element={
              <LazyRoute
                element={<ForgotPasswordPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={2} label="Loading password recovery..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="/reset-password"
            element={
              <LazyRoute
                element={<ResetPasswordPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={3} label="Loading password reset..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
          <Route
            path="*"
            element={
              <LazyRoute
                element={<NotFoundPage />}
                fallback={
                  <PublicRouteFallback>
                    <FormPanelSkeleton rows={2} label="Loading page..." />
                  </PublicRouteFallback>
                }
                resetKey={pathname}
              />
            }
          />
        </Route>

        {/* User Dashboard Routes */}
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route
            index
            element={
              <LazyRoute
                element={<DashboardPage />}
                fallback={<WorkspaceOverviewFallback />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="blogs"
            element={
              <LazyRoute
                element={<MyBlogsPage />}
                fallback={<TableSkeleton rows={5} columns={5} label="Loading your blogs..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="blogs/create"
            element={
              <LazyRoute
                element={<CreateBlogPage />}
                fallback={<FormPanelSkeleton rows={6} label="Loading editor..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="blogs/edit/:id"
            element={
              <LazyRoute
                element={<EditBlogPage />}
                fallback={<FormPanelSkeleton rows={6} label="Loading editor..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="bookmarks"
            element={
              <LazyRoute
                element={<BookmarksPage />}
                fallback={<BlogGridSkeleton count={3} label="Loading saved bookmarks..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="profile"
            element={
              <LazyRoute
                element={<ProfilePage />}
                fallback={<FormPanelSkeleton rows={5} label="Loading profile..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="*"
            element={
              <LazyRoute
                element={<NotFoundPage />}
                fallback={<FormPanelSkeleton rows={2} label="Loading page..." />}
                resetKey={pathname}
              />
            }
          />
        </Route>

        {/* Admin Console Routes */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route
            index
            element={
              <LazyRoute
                element={<AdminDashboardPage />}
                fallback={<WorkspaceOverviewFallback />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="users"
            element={
              <LazyRoute
                element={<ManageUsersPage />}
                fallback={<TableSkeleton rows={5} columns={5} label="Loading users..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="blogs"
            element={
              <LazyRoute
                element={<ManageBlogsPage />}
                fallback={<TableSkeleton rows={5} columns={5} label="Loading blogs..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="categories"
            element={
              <LazyRoute
                element={<ManageCategoriesPage />}
                fallback={<TableSkeleton rows={5} columns={4} label="Loading categories..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="comments"
            element={
              <LazyRoute
                element={<ManageCommentsPage />}
                fallback={<TableSkeleton rows={5} columns={5} label="Loading comments..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="contacts"
            element={
              <LazyRoute
                element={<ManageContactsPage />}
                fallback={<TableSkeleton rows={5} columns={5} label="Loading contacts..." />}
                resetKey={pathname}
              />
            }
          />
          <Route
            path="*"
            element={
              <LazyRoute
                element={<NotFoundPage />}
                fallback={<FormPanelSkeleton rows={2} label="Loading page..." />}
                resetKey={pathname}
              />
            }
          />
        </Route>
      </Routes>
    </>
  );
}

export default App;
