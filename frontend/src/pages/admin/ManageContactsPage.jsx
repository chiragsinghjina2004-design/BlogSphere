import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteAdminContact,
  fetchAdminContacts,
  updateAdminContactStatus,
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

const CONTACT_STATUS_LABELS = {
  new: "New",
  read: "Read",
  resolved: "Resolved",
};

function ManageContactsPage() {
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [viewTarget, setViewTarget] = useState(null);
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

  const loadContacts = useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchAdminContacts({
        page,
        limit: 10,
        status: statusFilter,
      });
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setMessages(data.messages || []);
      setPagination(data.pagination || { currentPage: page, totalPages: 1 });
    } catch (error) {
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setErrorMessage(
        error.status === 403
          ? "Access denied: Admin privileges are required."
          : error.message || "Failed to load contact messages."
      );
    } finally {
      if (isMountedRef.current && requestId === requestCounterRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadContacts();
    return () => {
      requestCounterRef.current += 1;
    };
  }, [loadContacts]);

  async function handleStatusChange(messageId, nextStatus) {
    try {
      await runWithLock(
        "status",
        messageId,
        ["status", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");

          const updated = await updateAdminContactStatus(messageId, nextStatus);
          setMessages((prev) =>
            prev.map((m) => (m._id === messageId ? updated : m))
          );
          setViewTarget((prev) =>
            prev?._id === messageId ? updated : prev
          );
          setFeedbackMessage(`Message status updated to "${nextStatus}".`);
        }
      );
    } catch (error) {
      setErrorMessage(error.message || "Could not update message status.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id;

    try {
      await runWithLock(
        "delete",
        targetId,
        ["status", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          setDeleteModalError("");
          await deleteAdminContact(targetId);
          setMessages((prev) => prev.filter((m) => m._id !== targetId));
          setViewTarget((prev) =>
            prev?._id === targetId ? null : prev
          );
          setFeedbackMessage("Contact message deleted.");
          setDeleteTarget(null);
        }
      );
    } catch (error) {
      setDeleteModalError(error.message || "Could not delete contact message.");
    }
  }

  function statusBadgeClass(status) {
    if (status === "new") return "badge-primary";
    if (status === "resolved") return "badge-success";
    return "badge-neutral";
  }

  const hasFilters = statusFilter !== "all";

  function handleResetFilters() {
    setStatusFilter("all");
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Inbox"
        title="Contact Messages"
        subtitle="Review community inquiries and update resolution status."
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
          <Button variant="secondary" size="sm" onClick={loadContacts}>
            Retry
          </Button>
        </div>
      )}

      <div className="blogs-toolbar">
        <div className="filter-tabs" role="group" aria-label="Filter by status">
          {[
            { label: "All", value: "all" },
            { label: "New", value: "new" },
            { label: "Read", value: "read" },
            { label: "Resolved", value: "resolved" },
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

      <div
        className={
          isLoading && messages.length > 0 ? "is-refreshing" : undefined
        }
        aria-busy={isLoading ? "true" : undefined}
      >
        {isLoading && messages.length === 0 ? (
          <TableSkeleton
            rows={5}
            columns={5}
            label="Loading contact messages..."
          />
        ) : errorMessage && messages.length === 0 ? null : messages.length === 0 ? (
          <EmptyState
            title="No contact messages"
            message={
              hasFilters
                ? "Try resetting the status filter to view all inquiries."
                : "Inquiries matching your selected filter will appear here."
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
              <SkeletonAnnouncement label="Updating contact messages..." />
            )}
            {typeof pagination.totalItems === "number" && (
              <p className="admin-table-meta">
                Showing {messages.length} of {pagination.totalItems}{" "}
                {pagination.totalItems === 1 ? "message" : "messages"}
              </p>
            )}
            <div className="table-card">
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sender</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Received</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {messages.map((msg) => (
                    <tr key={msg._id}>
                      <td className="admin-email-cell">
                        <p className="admin-contact-name">{msg.name}</p>
                        <p className="admin-cell-subtext">{msg.email}</p>
                      </td>
                      <td className="admin-subject-cell">{msg.subject}</td>
                      <td>
                        <span
                          className={`badge badge--capitalize ${statusBadgeClass(
                            msg.status
                          )}`}
                        >
                          {CONTACT_STATUS_LABELS[msg.status] || msg.status}
                        </span>
                      </td>
                      <td className="table-date-cell">
                        {formatDate(msg.createdAt)}
                      </td>
                      <td>
                        <div className="table-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setViewTarget(msg)}
                          >
                            View
                          </Button>
                          <select
                            aria-label={`Change status for ${msg.subject}`}
                            className="form-select admin-inline-select"
                            value={msg.status}
                            disabled={isRecordBusy(msg._id, ["status", "delete"])}
                            onChange={(e) =>
                              handleStatusChange(msg._id, e.target.value)
                            }
                          >
                            <option value="new">New</option>
                            <option value="read">Read</option>
                            <option value="resolved">Resolved</option>
                          </select>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isRecordBusy(msg._id, ["status", "delete"])}
                            onClick={() => {
                              setDeleteModalError("");
                              setDeleteTarget(msg);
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

      <Modal
        isOpen={Boolean(viewTarget)}
        title={viewTarget?.subject || "Contact Message"}
        onClose={() => setViewTarget(null)}
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setViewTarget(null)}
          >
            Close
          </Button>
        }
      >
        <div className="form-stack">
          <div className="admin-modal-stack">
            <p>
              <strong>From:</strong> {viewTarget?.name} ({viewTarget?.email})
            </p>
            <p>
              <strong>Subject:</strong> {viewTarget?.subject}
            </p>
            <p>
              <strong>Status:</strong>{" "}
              <span
                className={`badge badge--capitalize ${statusBadgeClass(
                  viewTarget?.status
                )}`}
              >
                {CONTACT_STATUS_LABELS[viewTarget?.status] || viewTarget?.status}
              </span>
            </p>
            {viewTarget?.createdAt && (
              <p>
                <strong>Received:</strong> {formatDate(viewTarget.createdAt)}
              </p>
            )}
          </div>
          <div className="admin-modal-content">{viewTarget?.message}</div>
        </div>
      </Modal>

      {(() => {
        const isDeletingTarget = Boolean(
          deleteTarget && isPending("delete", deleteTarget._id)
        );
        return (
          <Modal
            isOpen={Boolean(deleteTarget)}
            title="Delete Contact Message?"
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
              Are you sure you want to delete the message{" "}
              <strong>{deleteTarget?.subject}</strong> from{" "}
              {deleteTarget?.name}?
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

export default ManageContactsPage;
