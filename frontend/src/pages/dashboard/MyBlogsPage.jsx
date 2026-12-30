import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import {
  deleteBlog,
  fetchMyBlogs,
  updateBlogStatus,
} from "../../services/blogService";
import { formatDate } from "../../utils/formatters";
import { usePendingRecordLocks } from "../../utils/pendingActions";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import {
  SkeletonAnnouncement,
  TableSkeleton,
} from "../../components/common/Skeleton";
import Modal from "../../components/common/Modal";
import PageHeader from "../../components/common/PageHeader";
import SearchBar from "../../components/common/SearchBar";

function MyBlogsPage() {
  const { logout } = useAuth();
  const location = useLocation();
  const statusBanner = location.state?.statusMessage || "";

  const [blogs, setBlogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteModalError, setDeleteModalError] = useState("");
  const { runWithLock, isPending, isRecordBusy } = usePendingRecordLocks();

  const loadMyBlogs = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const myBlogs = await fetchMyBlogs();
      setBlogs(myBlogs);
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        logout();
        return;
      }
      setErrorMessage(error.message || "Failed to load your blogs.");
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    loadMyBlogs();
  }, [loadMyBlogs]);

  const filteredBlogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return blogs.filter((blog) => {
      const matchesStatus =
        statusFilter === "All" || blog.status === statusFilter;
      const matchesQuery =
        !query ||
        blog.title.toLowerCase().includes(query) ||
        blog.category.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [blogs, searchQuery, statusFilter]);

  async function handleToggleStatus(blog) {
    const nextRawStatus =
      blog.status === "Published" ? "draft" : "published";

    try {
      await runWithLock("status", blog.id, ["status", "delete"], async () => {
        setErrorMessage("");
        const result = await updateBlogStatus(blog.id, nextRawStatus);
        setBlogs((prev) =>
          prev.map((item) => (item.id === blog.id ? result.blog : item))
        );
      });
    } catch (error) {
      setErrorMessage(error.message || "Could not update blog status.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;

    try {
      await runWithLock("delete", targetId, ["status", "delete"], async () => {
        setErrorMessage("");
        setDeleteModalError("");
        await deleteBlog(targetId);
        setBlogs((prev) => prev.filter((item) => item.id !== targetId));
        setDeleteTarget(null);
      });
    } catch (error) {
      setDeleteModalError(error.message || "Could not delete blog.");
    }
  }

  const hasFilters = Boolean(searchQuery.trim() || statusFilter !== "All");

  return (
    <div>
      <PageHeader
        eyebrow="Content Management"
        title="My Blogs"
        subtitle="Manage drafts and published stories from your workspace."
        actions={
          <Button variant="primary" to="/dashboard/blogs/create">
            Create Blog
          </Button>
        }
      />

      {statusBanner && !errorMessage && (
        <div
          className="notice-banner notice-success"
          style={{ marginBottom: "1.5rem" }}
          role="status"
        >
          <span className="notice-banner-text">
            <Icon name="checkCircle" size={18} strokeWidth={2} />
            <span>{statusBanner}</span>
          </span>
        </div>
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
          <Button variant="secondary" size="sm" onClick={loadMyBlogs}>
            Retry
          </Button>
        </div>
      )}

      <div className="blogs-toolbar">
        <div className="blogs-toolbar-top">
          <div className="blogs-search-wrap">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onClear={() => setSearchQuery("")}
              placeholder="Search your stories..."
            />
          </div>

          <div className="filter-tabs" role="group" aria-label="Filter by status">
            {["All", "Published", "Draft"].map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={statusFilter === tab}
                className={`tab-btn ${statusFilter === tab ? "active" : ""}`}
                onClick={() => setStatusFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className={isLoading && blogs.length > 0 ? "is-refreshing" : undefined}
        aria-busy={isLoading ? "true" : undefined}
      >
        {isLoading && blogs.length === 0 ? (
          <TableSkeleton
            rows={5}
            columns={5}
            label="Loading your stories..."
          />
        ) : errorMessage && blogs.length === 0 ? null : filteredBlogs.length === 0 ? (
          <EmptyState
            title={
              hasFilters ? "No stories match your filter" : "No stories yet"
            }
            message={
              hasFilters
                ? "Try clearing your search or switching status tabs."
                : "Create your first draft or publish a story to see it listed here."
            }
            action={
              hasFilters ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("All");
                  }}
                >
                  Reset Filters
                </Button>
              ) : (
                <Button variant="primary" to="/dashboard/blogs/create">
                  Write Your First Story
                </Button>
              )
            }
          />
        ) : (
          <div className="table-card">
            {isLoading && (
              <SkeletonAnnouncement label="Refreshing your stories..." />
            )}
            <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBlogs.map((blog) => (
                  <tr key={blog.id}>
                    <td className="table-title-cell">{blog.title}</td>
                    <td>
                      <span className="badge badge-neutral">
                        {blog.category}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          blog.status === "Published"
                            ? "badge-success"
                            : "badge-warning"
                        }`}
                      >
                        {blog.status}
                      </span>
                    </td>
                    <td className="table-date-cell">
                      {formatDate(blog.publishedAt)}
                    </td>
                    <td>
                      <div className="table-actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isRecordBusy(blog.id, ["status", "delete"])}
                          loading={isPending("status", blog.id)}
                          loadingText={
                            blog.status === "Published"
                              ? "Unpublishing..."
                              : "Publishing..."
                          }
                          onClick={() => handleToggleStatus(blog)}
                        >
                          {blog.status === "Published" ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          to={`/dashboard/blogs/edit/${blog.id}`}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isRecordBusy(blog.id, ["status", "delete"])}
                          onClick={() => {
                            setDeleteModalError("");
                            setDeleteTarget(blog);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {(() => {
        const isDeletingTarget = Boolean(
          deleteTarget && isPending("delete", deleteTarget.id)
        );
        return (
          <Modal
            isOpen={Boolean(deleteTarget)}
            title="Delete Story?"
            disableClose={isDeletingTarget}
            onClose={() => {
              if (!isDeletingTarget) {
                setDeleteModalError("");
                setDeleteTarget(null);
              }
            }}
            footer={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isDeletingTarget}
                  onClick={() => {
                    setDeleteModalError("");
                    setDeleteTarget(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={isDeletingTarget}
                  loading={isDeletingTarget}
                  loadingText="Deleting..."
                  onClick={confirmDelete}
                >
                  Confirm Delete
                </Button>
              </>
            }
          >
            <p>
              Are you sure you want to remove{" "}
              <strong>{deleteTarget?.title}</strong>?
            </p>
            {deleteModalError && (
              <div
                className="notice-banner notice-warning"
                style={{ marginTop: "0.9rem" }}
                role="alert"
              >
                <span className="notice-banner-text">
                  <Icon name="alertTriangle" size={18} strokeWidth={2} />
                  <span>{deleteModalError}</span>
                </span>
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}

export default MyBlogsPage;
