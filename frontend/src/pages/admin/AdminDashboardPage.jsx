import { useCallback, useEffect, useState } from "react";
import { fetchAdminDashboardStats } from "../../services/adminService";
import { formatDate } from "../../utils/formatters";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import {
  ActivityListSkeleton,
  SkeletonAnnouncement,
  StatGridSkeleton,
} from "../../components/common/Skeleton";
import PageHeader from "../../components/common/PageHeader";

function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [authStatusCode, setAuthStatusCode] = useState(0);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    setAuthStatusCode(0);
    try {
      const data = await fetchAdminDashboardStats();
      setDashboard(data);
    } catch (error) {
      setAuthStatusCode(error.status || 0);
      setErrorMessage(
        error.message || "Unable to load admin dashboard statistics."
      );
      setDashboard(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoading && !dashboard) {
    return (
      <div aria-busy="true">
        <PageHeader
          eyebrow="Administration"
          title="Admin Overview"
          subtitle="Live platform statistics, recent registrations, and editorial activity."
        />
        <SkeletonAnnouncement label="Loading admin overview..." />
        <StatGridSkeleton count={4} />
        <div className="admin-overview-grid">
          <section className="dashboard-panel">
            <h2 className="panel-title">Recent Registrations</h2>
            <ActivityListSkeleton rows={4} />
          </section>
          <section className="dashboard-panel">
            <h2 className="panel-title">Recent Blog Activity</h2>
            <ActivityListSkeleton rows={4} />
          </section>
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div>
        <PageHeader
          eyebrow="Administration"
          title="Admin Overview"
          subtitle="Live platform statistics, recent registrations, and editorial activity."
        />
        <div className="notice-banner notice-warning" role="alert">
          <span className="notice-banner-text">
            <Icon name="alertTriangle" size={18} strokeWidth={2} />
            <span>
              {authStatusCode === 401
                ? "Your session is missing or expired. Please log in with an admin account."
                : authStatusCode === 403
                  ? "Access denied: Admin privileges are required to view this console."
                  : errorMessage}
            </span>
          </span>
          <div className="table-actions">
            {authStatusCode === 401 && (
              <Button variant="primary" size="sm" to="/login">
                Log in
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={loadDashboard}>
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats || {};
  const recentUsers = dashboard?.recentUsers || [];
  const recentBlogs = dashboard?.recentBlogs || [];

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Admin Overview"
        subtitle="Live platform statistics, recent registrations, and editorial activity."
        actions={
          <div className="table-actions">
            <Button variant="secondary" size="sm" to="/admin/blogs">
              Manage Blogs
            </Button>
            <Button variant="secondary" size="sm" to="/admin/contacts">
              Contact Messages
            </Button>
          </div>
        }
      />

      <div className="stats-grid">
        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Total Users</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="users" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.totalUsers ?? 0}</p>
          <p className="stat-delta">
            {stats.activeUsers ?? 0} active &middot;{" "}
            {stats.suspendedUsers ?? 0} suspended
          </p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Total Blogs</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="fileText" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.totalBlogs ?? 0}</p>
          <p className="stat-delta">
            {stats.publishedBlogs ?? 0} published &middot;{" "}
            {stats.draftBlogs ?? 0} drafts
          </p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Total Comments</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="messageSquare" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.totalComments ?? 0}</p>
          <p className="stat-delta">Across all stories</p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Contact Messages</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="mail" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.newContactMessages ?? 0}</p>
          <p className="stat-delta">
            Unread/new of {stats.totalContactMessages ?? 0} total
          </p>
        </article>
      </div>

      <div className="admin-overview-grid">
        <section className="dashboard-panel">
          <div className="panel-header">
            <h2 className="panel-title">Recent Registrations</h2>
            <Button variant="ghost" size="sm" to="/admin/users">
              View all
            </Button>
          </div>

          {recentUsers.length === 0 ? (
            <EmptyState
              title="No users yet"
              message="Registered users will appear here."
            />
          ) : (
            <ul className="activity-list">
              {recentUsers.map((user) => (
                <li key={user.id || user._id} className="activity-item">
                  <div>
                    <p className="admin-activity-title">{user.name}</p>
                    <p className="activity-time">{user.email}</p>
                  </div>
                  <div className="table-actions">
                    <span className="badge badge-neutral badge--capitalize">
                      {user.role}
                    </span>
                    <span
                      className={`badge badge--capitalize ${
                        user.status === "active"
                          ? "badge-success"
                          : "badge-danger"
                      }`}
                    >
                      {user.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="panel-header">
            <h2 className="panel-title">Recent Blog Activity</h2>
            <Button variant="ghost" size="sm" to="/admin/blogs">
              View all
            </Button>
          </div>

          {recentBlogs.length === 0 ? (
            <EmptyState
              title="No blogs yet"
              message="Recent drafts and published blogs will appear here."
            />
          ) : (
            <ul className="activity-list">
              {recentBlogs.map((blog) => (
                <li key={blog._id || blog.id} className="activity-item">
                  <div>
                    <p className="admin-activity-title">{blog.title}</p>
                    <p className="activity-time">
                      {blog.author?.name || "Unknown"} &middot;{" "}
                      {formatDate(blog.publishedAt || blog.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`badge badge--capitalize ${
                      blog.status === "published"
                        ? "badge-success"
                        : "badge-warning"
                    }`}
                  >
                    {blog.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default AdminDashboardPage;
