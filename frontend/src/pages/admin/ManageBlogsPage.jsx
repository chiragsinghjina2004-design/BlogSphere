import { useCallback, useEffect, useRef, useState } from "react";
import { usePendingRecordLocks } from "../../utils/pendingActions";
import {
  deleteAdminBlog,
  fetchAdminBlogs,
  toggleAdminBlogFeatured,
  updateAdminBlogStatus,
} from "../../services/adminService";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import {
  SkeletonAnnouncement,
  TableSkeleton,
} from "../../components/common/Skeleton";
import Modal from "../../components/common/Modal";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import SearchBar from "../../components/common/SearchBar";

function ManageBlogsPage() {
  const [blogs, setBlogs] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteModalError, setDeleteModalError] = useState("");
  const { runWithLock, isPending, isRecordBusy } = usePendingRecordLocks();
  const requestCounterRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestCounterRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loadBlogs = useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchAdminBlogs({
        page,
        limit: 10,
        search: debouncedQuery,
        status: statusFilter,
      });
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setBlogs(data.blogs || []);
      setPagination(data.pagination || { currentPage: page, totalPages: 1 });
    } catch (error) {
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setErrorMessage(
        error.status === 403
          ? "Access denied: Admin privileges are required."
          : error.message || "Failed to load blogs."
      );
    } finally {
      if (isMountedRef.current && requestId === requestCounterRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, debouncedQuery, statusFilter]);

  useEffect(() => {
    loadBlogs();
    return () => {
      requestCounterRef.current += 1;
    };
  }, [loadBlogs]);

  async function handleToggleStatus(blog) {
    const nextStatus = blog.status === "published" ? "draft" : "published";

    try {
      await runWithLock("status", blog._id, ["status", "delete"], async () => {
        setErrorMessage("");
        setFeedbackMessage("");
        const updated = await updateAdminBlogStatus(blog._id, nextStatus);
        setBlogs((prev) =>
          prev.map((item) => (item._id === blog._id ? updated : item))
        );
        setFeedbackMessage(`Blog "${blog.title}" set to ${nextStatus}.`);
      });
    } catch (error) {
      setErrorMessage(error.message || "Could not update blog status.");
    }
  }

  async function handleToggleFeatured(blog) {
    const nextFeatured = !blog.isFeatured;

    try {
      await runWithLock(
        "featured",
        blog._id,
        ["featured", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          const updated = await toggleAdminBlogFeatured(blog._id, nextFeatured);
          setBlogs((prev) =>
            prev.map((item) => (item._id === blog._id ? updated : item))
          );
        }
      );
    } catch (error) {
      setErrorMessage(error.message || "Could not update featured state.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;

    try {
      await runWithLock(
        "delete",
        targetId,
        ["status", "featured", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          setDeleteModalError("");
          await deleteAdminBlog(targetId);
          setBlogs((prev) => prev.filter((item) => item._id !== targetId));
          setFeedbackMessage(
            `Deleted "${deleteTarget.title}" and cleaned up related records.`
          );
          setDeleteTarget(null);
        }
      );
    } catch (error) {
      setDeleteModalError(error.message || "Could not delete blog.");
    }
  }

  const hasFilters = Boolean(
    debouncedQuery || query.trim() || statusFilter !== "all"
  );

  function handleResetFilters() {
    setQuery("");
    setDebouncedQuery("");
    setStatusFilter("all");
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Editorial Control"
        title="Manage Blogs"
        subtitle="Moderate drafts and published stories across the platform."
      />

      {feedbackMessage && (
        <div
          className="notice-banner notice-success admin-feedback-banner"
          role="status"
        >
          <span className="notice-banner-text">
            <Icon name="checkCircle" size={18} strokeWidth={2} />
            <span>{feedbackMessage}</span>
          </span>
        </div>
      )}

      {errorMessage && (
        <div
          className="notice-banner notice-warning admin-feedback-banner"
          role="alert"
        >
          <span className="notice-banner-text">
            <Icon name="alertTriangle" size={18} strokeWidth={2} />
            <span>{errorMessage}</span>
          </span>
          <Button variant="secondary" size="sm" onClick={loadBlogs}>
            Retry
          </Button>
        </div>
      )}

      <div className="blogs-toolbar">
        <div className="blogs-toolbar-top">
          <div className="blogs-search-wrap">
            <SearchBar
              value={query}
              onChange={setQuery}
              onClear={() => setQuery("")}
              placeholder="Search blogs by title or excerpt..."
            />
          </div>

          <div className="filter-tabs" role="group" aria-label="Filter by status">
            {[
              { label: "All", value: "all" },
              { label: "Published", value: "published" },
              { label: "Draft", value: "draft" },
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={statusFilter === tab.value}
                className={`tab-btn ${statusFilter === tab.value ? "active" : ""}`}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
              >
                {tab.label}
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
            columns={6}
            label="Loading platform blogs..."
          />
        ) : errorMessage && blogs.length === 0 ? null : blogs.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No blogs found" : "No blogs published yet"}
            message={
              hasFilters
                ? "Try adjusting your search or status filter."
                : "User drafts and published blogs will appear here."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={handleResetFilters}>
                  Reset Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {isLoading && (
              <SkeletonAnnouncement label="Updating platform blogs..." />
            )}
            {typeof pagination.totalItems === "number" && (
              <p className="admin-table-meta">
                Showing {blogs.length} of {pagination.totalItems}{" "}
                {pagination.totalItems === 1 ? "blog" : "blogs"}
              </p>
            )}
            <div className="table-card">
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Author</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Featured</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {blogs.map((blog) => (
                    <tr key={blog._id}>
                      <td className="table-title-cell">{blog.title}</td>
                      <td className="admin-author-cell">
                        {blog.author?.name || "Unknown"}
                      </td>
                      <td>
                        <span className="badge badge-neutral">
                          {blog.category?.name || "Uncategorized"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge badge--capitalize ${
                            blog.status === "published"
                              ? "badge-success"
                              : "badge-warning"
                          }`}
                        >
                          {blog.status}
                        </span>
                      </td>
                      <td>
                        <Button
                          variant={blog.isFeatured ? "primary" : "secondary"}
                          size="sm"
                          disabled={isRecordBusy(blog._id, ["featured", "delete"])}
                          loading={isPending("featured", blog._id)}
                          loadingText="Updating..."
                          onClick={() => handleToggleFeatured(blog)}
                        >
                          {blog.isFeatured ? "Featured" : "Set Featured"}
                        </Button>
                      </td>
                      <td>
                        <div className="table-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isRecordBusy(blog._id, ["status", "delete"])}
                            loading={isPending("status", blog._id)}
                            loadingText={
                              blog.status === "published"
                                ? "Unpublishing..."
                                : "Publishing..."
                            }
                            onClick={() => handleToggleStatus(blog)}
                          >
                            {blog.status === "published"
                              ? "Unpublish"
                              : "Publish"}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isRecordBusy(blog._id, [
                              "status",
                              "featured",
                              "delete",
                            ])}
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

          <Pagination
            currentPage={pagination.currentPage || 1}
            totalPages={pagination.totalPages || 0}
            hasPrevPage={pagination.hasPrevPage}
            hasNextPage={pagination.hasNextPage}
            onPageChange={(nextPage) => setPage(nextPage)}
          />
          </>
        )}
      </div>

      {(() => {
        const isDeletingTarget = Boolean(
          deleteTarget && isPending("delete", deleteTarget._id)
        );
        return (
          <Modal
            isOpen={Boolean(deleteTarget)}
            title="Delete Blog?"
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
              Are you sure you want to delete{" "}
              <strong>{deleteTarget?.title}</strong>? Associated comments, likes,
              and bookmarks will also be cleaned up.
            </p>
            {deleteModalError && (
              <div
                className="notice-banner notice-warning admin-modal-alert"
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

export default ManageBlogsPage;
