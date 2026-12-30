import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import {
  fetchMyBlogs,
  fetchMyBlogStats,
  fetchMyDrafts,
} from "../../services/blogService";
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

function DashboardPage() {
  const { user, logout } = useAuth();

  const [myBlogs, setMyBlogs] = useState([]);
  const [myDrafts, setMyDrafts] = useState([]);
  const [stats, setStats] = useState({
    totalBlogs: 0,
    publishedBlogs: 0,
    draftBlogs: 0,
    totalViews: 0,
    totalLikes: 0,
  });
  const [activeTab, setActiveTab] = useState("Published");
  const publishedTabRef = useRef(null);
  const draftsTabRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const [statsData, allBlogs, draftsList] = await Promise.all([
        fetchMyBlogStats(),
        fetchMyBlogs(),
        fetchMyDrafts(),
      ]);
      setStats(statsData);
      setMyBlogs(allBlogs);
      setMyDrafts(draftsList);
      setHasLoadedOnce(true);
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        logout();
        return;
      }
      setErrorMessage(
        error.message || "Unable to load your dashboard summary."
      );
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  function handleTabKeyDown(event) {
    const tabs = ["Published", "Drafts"];
    const currentIndex = tabs.indexOf(activeTab);
    let nextTab = null;

    if (event.key === "ArrowRight") {
      nextTab = tabs[(currentIndex + 1) % tabs.length];
    } else if (event.key === "ArrowLeft") {
      nextTab = tabs[(currentIndex - 1 + tabs.length) % tabs.length];
    } else if (event.key === "Home") {
      nextTab = tabs[0];
    } else if (event.key === "End") {
      nextTab = tabs[tabs.length - 1];
    }

    if (!nextTab) return;
    event.preventDefault();
    setActiveTab(nextTab);
    const targetRef = nextTab === "Published" ? publishedTabRef : draftsTabRef;
    targetRef.current?.focus();
  }

  const publishedBlogs = useMemo(
    () => myBlogs.filter((blog) => blog.status === "Published"),
    [myBlogs]
  );

  const visibleItems = activeTab === "Published" ? publishedBlogs : myDrafts;
  const showInitialSkeleton = isLoading && !hasLoadedOnce;
  const isRefreshing = isLoading && hasLoadedOnce;

  return (
    <div aria-busy={isLoading ? "true" : undefined}>
      <PageHeader
        eyebrow="Writer Workspace"
        title={`Welcome back, ${user?.name || "Writer"}`}
        subtitle="Overview of your published stories, drafts, views, and reader likes."
        actions={
          <Button variant="primary" to="/dashboard/blogs/create">
            Create New Blog
          </Button>
        }
      />

      {isLoading && (
        <SkeletonAnnouncement
          label={
            showInitialSkeleton
              ? "Loading your dashboard..."
              : "Refreshing dashboard..."
          }
        />
      )}

      {errorMessage && (
        <div
          className="notice-banner notice-warning"
          style={{ marginBottom: "1.5rem" }}
          role="alert"
        >
          <span className="notice-banner-text">
            <Icon name="alertTriangle" size={18} strokeWidth={2} />
            <span>{errorMessage}</span>
          </span>
          <Button variant="secondary" size="sm" onClick={loadDashboardData}>
            Retry
          </Button>
        </div>
      )}

      {showInitialSkeleton ? (
        <StatGridSkeleton count={5} />
      ) : (
      <div className={`stats-grid stats-grid--5${isRefreshing ? " is-refreshing" : ""}`}>
        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Total Blogs</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="fileText" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.totalBlogs}</p>
          <p className="stat-delta">All authored stories</p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Published Blogs</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="checkCircle" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.publishedBlogs}</p>
          <p className="stat-delta">Visible to readers</p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Draft Blogs</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="pen" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.draftBlogs}</p>
          <p className="stat-delta">In progress</p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Total Views</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="eye" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.totalViews.toLocaleString()}</p>
          <p className="stat-delta">Across your stories</p>
        </article>

        <article className="stat-card">
          <div className="stat-card-header">
            <p className="stat-label">Total Likes</p>
            <span className="stat-icon" aria-hidden="true">
              <Icon name="heart" size={18} strokeWidth={1.8} />
            </span>
          </div>
          <p className="stat-value">{stats.totalLikes.toLocaleString()}</p>
          <p className="stat-delta">Reader appreciation</p>
        </article>
      </div>
      )}

      <section className="dashboard-panel">
        <div className="panel-header">
          <div className="panel-header-group">
            <h2 className="panel-title">
              Your Stories
            </h2>
            <div
              className="filter-tabs"
              role="tablist"
              aria-label="Filter dashboard stories"
              onKeyDown={handleTabKeyDown}
            >
              <button
                ref={publishedTabRef}
                id="dashboard-tab-published"
                type="button"
                role="tab"
                aria-selected={activeTab === "Published"}
                aria-controls="dashboard-stories-panel"
                tabIndex={activeTab === "Published" ? 0 : -1}
                className={`tab-btn ${activeTab === "Published" ? "active" : ""}`}
                onClick={() => setActiveTab("Published")}
              >
                Published ({publishedBlogs.length})
              </button>
              <button
                ref={draftsTabRef}
                id="dashboard-tab-drafts"
                type="button"
                role="tab"
                aria-selected={activeTab === "Drafts"}
                aria-controls="dashboard-stories-panel"
                tabIndex={activeTab === "Drafts" ? 0 : -1}
                className={`tab-btn ${activeTab === "Drafts" ? "active" : ""}`}
                onClick={() => setActiveTab("Drafts")}
              >
                Drafts ({myDrafts.length})
              </button>
            </div>
          </div>

          <div className="table-actions">
            <Button variant="secondary" size="sm" to="/dashboard/profile">
              Edit Profile
            </Button>
            <Button variant="secondary" size="sm" to="/dashboard/blogs">
              Manage My Blogs
            </Button>
          </div>
        </div>

        <div
          id="dashboard-stories-panel"
          role="tabpanel"
          aria-labelledby={
            activeTab === "Published"
              ? "dashboard-tab-published"
              : "dashboard-tab-drafts"
          }
          className={isRefreshing ? "is-refreshing" : undefined}
        >

        {showInitialSkeleton ? (
          <ActivityListSkeleton rows={4} />
        ) : errorMessage && !hasLoadedOnce ? null : errorMessage ? (
          <EmptyState
            title="Could not load stories"
            message="Please retry loading your stories from the server."
            action={
              <Button variant="secondary" onClick={loadDashboardData}>
                Retry
              </Button>
            }
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title={
              activeTab === "Published"
                ? "No published stories yet"
                : "No drafts in progress"
            }
            message={
              activeTab === "Published"
                ? "Publish one of your drafts or write a new story to share it with readers."
                : "All caught up! Start a new draft whenever inspiration strikes."
            }
            action={
              <Button variant="primary" to="/dashboard/blogs/create">
                Write a Story
              </Button>
            }
          />
        ) : (
          <ul className="activity-list">
            {visibleItems.map((blog) => {
              const targetRoute =
                blog.status === "Published" && blog.slug
                  ? `/blogs/${blog.slug}`
                  : `/dashboard/blogs/edit/${blog.id}`;

              return (
                <li key={blog.id} className="activity-item">
                  <span>
                    <Link
                      to={targetRoute}
                      style={{ fontWeight: 600, color: "var(--color-text)" }}
                    >
                      {blog.title}
                    </Link>
                  </span>
                  <span className="activity-time">
                    <span
                      className={`badge ${
                        blog.status === "Published"
                          ? "badge-success"
                          : "badge-neutral"
                      }`}
                    >
                      {blog.status}
                    </span>{" "}
                    {blog.category ? `${blog.category} • ` : ""}
                    {blog.status === "Published"
                      ? `${blog.views} views • `
                      : ""}
                    {formatDate(blog.updatedAt || blog.publishedAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </section>
    </div>
  );
}

export default DashboardPage;
