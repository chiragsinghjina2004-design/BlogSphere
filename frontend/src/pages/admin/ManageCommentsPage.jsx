import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  deleteAdminComment,
  fetchAdminComments,
  hideAdminComment,
  restoreAdminComment,
} from "../../services/adminService";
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
import Pagination from "../../components/common/Pagination";
import SearchBar from "../../components/common/SearchBar";

function ManageCommentsPage() {
  const [comments, setComments] = useState([]);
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
  const [viewTarget, setViewTarget] = useState(null);
  const [viewModalError, setViewModalError] = useState("");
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

  const loadComments = useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchAdminComments({
        page,
        limit: 10,
        search: debouncedQuery,
        status: statusFilter,
      });
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setComments(data.comments || []);
      setPagination(data.pagination || { currentPage: page, totalPages: 1 });
    } catch (error) {
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setErrorMessage(
        error.status === 403
          ? "Access denied: Admin privileges are required."
          : error.message || "Failed to load comments."
      );
    } finally {
      if (isMountedRef.current && requestId === requestCounterRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, debouncedQuery, statusFilter]);

  useEffect(() => {
    loadComments();
    return () => {
      requestCounterRef.current += 1;
    };
  }, [loadComments]);

  async function handleToggleVisibility(comment, fromModal = false) {
    const willHide = comment.status === "active";

    try {
      await runWithLock(
        "visibility",
        comment._id,
        ["visibility", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          setViewModalError("");

          const updated = willHide
            ? await hideAdminComment(comment._id)
            : await restoreAdminComment(comment._id);
          setComments((prev) =>
            prev.map((item) => (item._id === comment._id ? updated : item))
          );
          setViewTarget((prev) =>
            prev?._id === comment._id ? updated : prev
          );
          setFeedbackMessage(
            willHide ? "Comment hidden from public view." : "Comment restored."
          );
        }
      );
    } catch (error) {
      const msg = error.message || "Could not update comment status.";
      if (fromModal) {
        setViewModalError(msg);
      } else {
        setErrorMessage(msg);
      }
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;

    try {
      await runWithLock(
        "delete",
        targetId,
        ["visibility", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          setDeleteModalError("");
          await deleteAdminComment(targetId);
          setComments((prev) => prev.filter((item) => item._id !== targetId));
          setViewTarget((prev) =>
            prev?._id === targetId ? null : prev
          );
          setFeedbackMessage("Comment deleted permanently.");
          setDeleteTarget(null);
        }
      );
    } catch (error) {
      setDeleteModalError(error.message || "Could not delete comment.");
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
        eyebrow="Discussion Moderation"
        title="Manage Comments"
        subtitle="Review reader comments across published posts, hide inappropriate remarks, or delete permanently."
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
          <Button variant="secondary" size="sm" onClick={loadComments}>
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
              placeholder="Search comment content..."
            />
          </div>

          <div
            className="filter-tabs"
            role="group"
            aria-label="Filter comments by status"
          >
            {[
              { label: "All", value: "all" },
              { label: "Active", value: "active" },
              { label: "Hidden", value: "hidden" },
            ].map((tab) => (
              <button
                key={tab.label}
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
        className={
          isLoading && comments.length > 0 ? "is-refreshing" : undefined
        }
        aria-busy={isLoading ? "true" : undefined}
      >
        {isLoading && comments.length === 0 ? (
          <TableSkeleton rows={5} columns={6} label="Loading comments..." />
        ) : errorMessage && comments.length === 0 ? null : comments.length === 0 ? (
          <EmptyState
            title="No comments found"
            message={
              hasFilters
                ? "Try clearing your search or status filter."
                : "No comments match the selected filter."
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
              <SkeletonAnnouncement label="Updating comments..." />
            )}
            {typeof pagination.totalItems === "number" && (
              <p className="admin-table-meta">
                Showing {comments.length} of {pagination.totalItems}{" "}
                {pagination.totalItems === 1 ? "comment" : "comments"}
              </p>
            )}
            <div className="table-card">
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Comment</th>
                    <th>Author</th>
                    <th>Blog</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {comments.map((comment) => (
                    <tr key={comment._id}>
                      <td className="admin-comment-cell">
                        {comment.content?.length > 90
                          ? `${comment.content.slice(0, 90)}...`
                          : comment.content}
                      </td>
                      <td className="admin-author-cell">
                        {comment.author?.name || "Unknown"}
                      </td>
                      <td className="admin-blog-link-cell">
                        {comment.blog?.slug ? (
                          <Link
                            to={`/blogs/${comment.blog.slug}`}
                            className="table-link"
                          >
                            {comment.blog.title || "View Post"}
                          </Link>
                        ) : (
                          comment.blog?.title || "Unavailable"
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge badge--capitalize ${
                            comment.status === "active"
                              ? "badge-success"
                              : "badge-warning"
                          }`}
                        >
                          {comment.status}
                        </span>
                      </td>
                      <td className="table-date-cell">
                        {formatDate(comment.createdAt)}
                      </td>
                      <td>
                        <div className="table-actions">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setViewModalError("");
                              setViewTarget(comment);
                            }}
                          >
                            View
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isRecordBusy(comment._id, [
                              "visibility",
                              "delete",
                            ])}
                            loading={isPending("visibility", comment._id)}
                            loadingText={
                              comment.status === "active"
                                ? "Hiding..."
                                : "Restoring..."
                            }
                            onClick={() => handleToggleVisibility(comment)}
                          >
                            {comment.status === "active" ? "Hide" : "Restore"}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isRecordBusy(comment._id, [
                              "visibility",
                              "delete",
                            ])}
                            onClick={() => {
                              setDeleteModalError("");
                              setDeleteTarget(comment);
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
        const isTogglingViewed = Boolean(
          viewTarget && isPending("visibility", viewTarget._id)
        );
        const isViewedBusy = Boolean(
          viewTarget &&
            isRecordBusy(viewTarget._id, ["visibility", "delete"])
        );
        const isDeletingTarget = Boolean(
          deleteTarget && isPending("delete", deleteTarget._id)
        );
        return (
          <>
            <Modal
              isOpen={Boolean(viewTarget)}
              title="Comment Details"
              disableClose={isTogglingViewed}
              onClose={() => {
                if (!isTogglingViewed) {
                  setViewModalError("");
                  setViewTarget(null);
                }
              }}
              footer={
                viewTarget && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isViewedBusy}
                      loading={isTogglingViewed}
                      loadingText={
                        viewTarget.status === "active"
                          ? "Hiding..."
                          : "Restoring..."
                      }
                      onClick={() => handleToggleVisibility(viewTarget, true)}
                    >
                      {viewTarget.status === "active"
                        ? "Hide Comment"
                        : "Restore Comment"}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isTogglingViewed}
                      onClick={() => {
                        setViewModalError("");
                        setViewTarget(null);
                      }}
                    >
                      Close
                    </Button>
                  </>
                )
              }
            >
              {viewTarget && (
                <div className="admin-modal-stack">
                  <p>
                    <strong>Author:</strong>{" "}
                    {viewTarget.author?.name || "Unknown"} (
                    {viewTarget.author?.email || "no email"})
                  </p>
                  <p>
                    <strong>Article:</strong>{" "}
                    {viewTarget.blog?.title || "Unavailable"}
                  </p>
                  <p>
                    <strong>Status:</strong>{" "}
                    <span
                      className={`badge badge--capitalize ${
                        viewTarget.status === "active"
                          ? "badge-success"
                          : "badge-warning"
                      }`}
                    >
                      {viewTarget.status}
                    </span>
                  </p>
                  <p>
                    <strong>Submitted:</strong>{" "}
                    {formatDate(viewTarget.createdAt)}
                  </p>
                  <div className="admin-modal-content">
                    {viewTarget.content}
                  </div>
                  {viewModalError && (
                    <div className="notice-banner notice-warning" role="alert">
                      <span className="notice-banner-text">
                        <Icon name="alertTriangle" size={18} strokeWidth={2} />
                        <span>{viewModalError}</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </Modal>

            <Modal
              isOpen={Boolean(deleteTarget)}
              title="Delete Comment?"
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
                    Delete
                  </Button>
                </>
              }
            >
              <p>
                Permanently delete this comment by{" "}
                <strong>{deleteTarget?.author?.name || "this user"}</strong>?
                This action cannot be undone.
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
          </>
        );
      })()}
    </div>
  );
}

export default ManageCommentsPage;
