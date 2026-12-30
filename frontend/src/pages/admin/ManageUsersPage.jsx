import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { usePendingRecordLocks } from "../../utils/pendingActions";
import {
  deleteAdminUser,
  fetchAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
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

function ManageUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmModalError, setConfirmModalError] = useState("");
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

  const loadUsers = useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchAdminUsers({
        page,
        limit: 10,
        search: debouncedQuery,
        status: statusFilter,
      });
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setUsers(data.users || []);
      setPagination(data.pagination || { currentPage: page, totalPages: 1 });
    } catch (error) {
      if (!isMountedRef.current || requestId !== requestCounterRef.current) {
        return;
      }
      setErrorMessage(
        error.status === 403
          ? "Access denied: Admin privileges are required."
          : error.message || "Failed to load users."
      );
    } finally {
      if (isMountedRef.current && requestId === requestCounterRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, debouncedQuery, statusFilter]);

  useEffect(() => {
    loadUsers();
    return () => {
      requestCounterRef.current += 1;
    };
  }, [loadUsers]);

  async function executeConfirmedAction() {
    if (!confirmAction) return;
    const { type, user, nextValue } = confirmAction;

    try {
      await runWithLock(
        type,
        user.id,
        ["status", "role", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          setConfirmModalError("");

          if (type === "delete") {
            await deleteAdminUser(user.id);
            setUsers((prev) => prev.filter((item) => item.id !== user.id));
            setFeedbackMessage(
              `Deleted ${user.name} and their associated content.`
            );
          } else {
            const updated =
              type === "status"
                ? await updateAdminUserStatus(user.id, nextValue)
                : await updateAdminUserRole(user.id, nextValue);
            setUsers((prev) =>
              prev.map((item) => (item.id === user.id ? updated : item))
            );
            setFeedbackMessage(
              `Updated ${user.name}'s ${type} to "${nextValue}".`
            );
          }

          setConfirmAction(null);
        }
      );
    } catch (error) {
      setConfirmModalError(
        error.message ||
          (type === "delete"
            ? "Could not delete user."
            : `Could not update user ${type}.`)
      );
    }
  }

  const hasFilters = Boolean(debouncedQuery || query.trim() || statusFilter);

  function handleResetFilters() {
    setQuery("");
    setDebouncedQuery("");
    setStatusFilter("");
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        eyebrow="User Directory"
        title="Manage Users"
        subtitle="Search accounts, suspend or reactivate access, update roles, or remove accounts with cascade cleanup."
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
          <Button variant="secondary" size="sm" onClick={loadUsers}>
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
              placeholder="Search users by name or email..."
            />
          </div>

          <div className="filter-tabs" role="group" aria-label="Filter by status">
            {[
              { label: "All", value: "" },
              { label: "Active", value: "active" },
              { label: "Suspended", value: "suspended" },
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
        className={isLoading && users.length > 0 ? "is-refreshing" : undefined}
        aria-busy={isLoading ? "true" : undefined}
      >
        {isLoading && users.length === 0 ? (
          <TableSkeleton
            rows={5}
            columns={5}
            label="Loading user directory..."
          />
        ) : errorMessage && users.length === 0 ? null : users.length === 0 ? (
          <EmptyState
            title="No matching users found"
            message={
              hasFilters
                ? "Try clearing your search or status filter."
                : "Registered user accounts will appear here."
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
              <SkeletonAnnouncement label="Updating user directory..." />
            )}
            {typeof pagination.totalItems === "number" && (
              <p className="admin-table-meta">
                Showing {users.length} of {pagination.totalItems}{" "}
                {pagination.totalItems === 1 ? "user" : "users"}
              </p>
            )}
            <div className="table-card">
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="admin-primary-cell">{user.name}</td>
                      <td className="admin-email-cell">{user.email}</td>
                      <td>
                        <span className="badge badge-neutral badge--capitalize">
                          {user.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge badge--capitalize ${
                            user.status === "active"
                              ? "badge-success"
                              : "badge-danger"
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isRecordBusy(user.id, [
                              "status",
                              "role",
                              "delete",
                            ])}
                            onClick={() => {
                              setConfirmModalError("");
                              setConfirmAction({
                                type: "status",
                                user,
                                nextValue:
                                  user.status === "active"
                                    ? "suspended"
                                    : "active",
                              });
                            }}
                          >
                            {user.status === "active"
                              ? "Suspend"
                              : "Reactivate"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isRecordBusy(user.id, [
                              "status",
                              "role",
                              "delete",
                            ])}
                            onClick={() => {
                              setConfirmModalError("");
                              setConfirmAction({
                                type: "role",
                                user,
                                nextValue:
                                  user.role === "admin" ? "user" : "admin",
                              });
                            }}
                          >
                            {user.role === "admin"
                              ? "Set User"
                              : "Make Admin"}
                          </Button>
                          {String(user.id) !== String(currentUser?.id) && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={isRecordBusy(user.id, [
                                "status",
                                "role",
                                "delete",
                              ])}
                              onClick={() => {
                                setConfirmModalError("");
                                setConfirmAction({
                                  type: "delete",
                                  user,
                                  nextValue: "deleted",
                                });
                              }}
                            >
                              Delete
                            </Button>
                          )}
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
        const isActionPending = Boolean(
          confirmAction &&
            isPending(confirmAction.type, confirmAction.user?.id)
        );
        return (
          <Modal
            isOpen={Boolean(confirmAction)}
            title={
              confirmAction?.type === "delete"
                ? "Delete User Account?"
                : confirmAction?.type === "status"
                  ? `${confirmAction?.nextValue === "suspended" ? "Suspend" : "Reactivate"} User?`
                  : "Change User Role?"
            }
            disableClose={isActionPending}
            onClose={() => {
              if (!isActionPending) {
                setConfirmModalError("");
                setConfirmAction(null);
              }
            }}
            footer={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isActionPending}
                  onClick={() => {
                    setConfirmModalError("");
                    setConfirmAction(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant={
                    confirmAction?.type === "delete" ||
                    confirmAction?.nextValue === "suspended"
                      ? "danger"
                      : "primary"
                  }
                  size="sm"
                  disabled={isActionPending}
                  loading={isActionPending}
                  loadingText={
                    confirmAction?.type === "delete"
                      ? "Deleting..."
                      : "Updating..."
                  }
                  onClick={executeConfirmedAction}
                >
                  Confirm
                </Button>
              </>
            }
          >
            {confirmAction?.type === "delete" ? (
              <p>
                Permanently delete <strong>{confirmAction?.user?.name}</strong>{" "}
                and all of their authored blogs, comments, likes, and bookmarks?
                This action cannot be undone.
              </p>
            ) : (
              <p>
                Confirm changing <strong>{confirmAction?.user?.name}</strong>
                &apos;s {confirmAction?.type} to{" "}
                <strong>{confirmAction?.nextValue}</strong>?
              </p>
            )}
            {confirmModalError && (
              <div
                className="notice-banner notice-warning admin-modal-alert"
                role="alert"
              >
                <span className="notice-banner-text">
                  <Icon name="alertTriangle" size={18} strokeWidth={2} />
                  <span>{confirmModalError}</span>
                </span>
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}

export default ManageUsersPage;
