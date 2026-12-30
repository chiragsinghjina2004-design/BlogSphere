import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
} from "../../services/adminService";
import { focusFirstInvalidField } from "../../utils/a11y";
import { usePendingRecordLocks } from "../../utils/pendingActions";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";
import {
  SkeletonAnnouncement,
  TableSkeleton,
} from "../../components/common/Skeleton";
import Modal from "../../components/common/Modal";
import PageHeader from "../../components/common/PageHeader";

function ManageCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");

  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [addError, setAddError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const creatingRef = useRef(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editError, setEditError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteModalError, setDeleteModalError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const { runWithLock, isRecordBusy } = usePendingRecordLocks();

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const items = await fetchAdminCategories();
      setCategories(items);
    } catch (error) {
      setErrorMessage(
        error.status === 403
          ? "Access denied: Admin privileges are required."
          : error.message || "Failed to load categories."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  async function handleAddCategory(e) {
    e.preventDefault();
    if (isCreating) return;
    if (creatingRef.current) return;

    setAddError("");
    setErrorMessage("");
    setFeedbackMessage("");

    if (!newName.trim() || newName.trim().length < 2) {
      setAddError("Please enter a category name (at least 2 characters).");
      focusFirstInvalidField(["cat-name"]);
      return;
    }

    creatingRef.current = true;
    setIsCreating(true);
    try {
      const created = await createAdminCategory({
        name: newName.trim(),
        description: newDescription.trim(),
      });
      setCategories((prev) => [...prev, created]);
      setNewName("");
      setNewDescription("");
      setFeedbackMessage(`Category "${created.name}" created.`);
    } catch (error) {
      setAddError(error.message || "Could not create category.");
    } finally {
      creatingRef.current = false;
      setIsCreating(false);
    }
  }

  function openEditModal(category) {
    setEditTarget(category);
    setEditName(category.name);
    setEditDescription(category.description || "");
    setEditError("");
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editTarget || isUpdating) return;

    if (!editName.trim() || editName.trim().length < 2) {
      setEditError("Please enter a category name (at least 2 characters).");
      focusFirstInvalidField(["edit-cat-name"]);
      return;
    }

    try {
      await runWithLock(
        "update",
        editTarget._id,
        ["update", "delete"],
        async () => {
          setEditError("");
          setErrorMessage("");
          setFeedbackMessage("");
          setIsUpdating(true);
          try {
            const updated = await updateAdminCategory(editTarget._id, {
              name: editName.trim(),
              description: editDescription.trim(),
            });
            setCategories((prev) =>
              prev.map((cat) => (cat._id === editTarget._id ? updated : cat))
            );
            setFeedbackMessage(`Updated category "${updated.name}".`);
            setEditTarget(null);
          } finally {
            setIsUpdating(false);
          }
        }
      );
    } catch (error) {
      setEditError(error.message || "Could not update category.");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || isDeleting) return;
    const targetId = deleteTarget._id;

    try {
      await runWithLock(
        "delete",
        targetId,
        ["update", "delete"],
        async () => {
          setErrorMessage("");
          setFeedbackMessage("");
          setDeleteModalError("");
          setIsDeleting(true);
          try {
            await deleteAdminCategory(targetId);
            setCategories((prev) => prev.filter((cat) => cat._id !== targetId));
            setFeedbackMessage(`Deleted category "${deleteTarget.name}".`);
            setDeleteTarget(null);
          } finally {
            setIsDeleting(false);
          }
        }
      );
    } catch (error) {
      setDeleteModalError(error.message || "Could not delete category.");
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Taxonomy"
        title="Manage Categories"
        subtitle="Create, rename, or safely delete editorial categories."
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
          <Button variant="secondary" size="sm" onClick={loadCategories}>
            Retry
          </Button>
        </div>
      )}

      <div className="admin-categories-grid">
        <form
          className="dashboard-panel admin-categories-form"
          onSubmit={handleAddCategory}
          noValidate
        >
          <h2 className="panel-title">Add New Category</h2>
          <div className="form-stack">
            <Input
              id="cat-name"
              label="Category Name"
              placeholder="e.g., DevOps"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (addError) setAddError("");
              }}
              error={addError}
              disabled={isCreating}
              required
            />
            <Input
              id="cat-desc"
              label="Description"
              placeholder="Short summary for readers"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              disabled={isCreating}
            />
            <div className="admin-category-form-actions">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isCreating}
                loading={isCreating}
                loadingText="Adding..."
              >
                Add Category
              </Button>
            </div>
          </div>
        </form>

        <div
          className={`admin-categories-list${
            isLoading && categories.length > 0 ? " is-refreshing" : ""
          }`}
          aria-busy={isLoading ? "true" : undefined}
        >
          {isLoading && categories.length === 0 ? (
            <TableSkeleton
              rows={4}
              columns={3}
              label="Loading categories..."
            />
          ) : errorMessage && categories.length === 0 ? null : categories.length === 0 ? (
            <EmptyState
              title="No categories yet"
              message="Create your first editorial category using the form."
            />
          ) : (
            <div className="table-card">
              {isLoading && (
                <SkeletonAnnouncement label="Refreshing categories..." />
              )}
              <div className="table-responsive">
                <table className="data-table admin-categories-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Slug</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => {
                      const trimmedDescription = cat.description?.trim() || "";
                      return (
                        <tr key={cat._id}>
                          <td className="admin-category-cell">
                            <p className="admin-category-name">
                              {cat.name}
                              {typeof cat.blogCount === "number"
                                ? ` (${cat.blogCount})`
                                : ""}
                            </p>
                            <p
                              className={`admin-cell-subtext${
                                trimmedDescription
                                  ? ""
                                  : " admin-cell-subtext--muted"
                              }`}
                            >
                              {trimmedDescription || "No description provided."}
                            </p>
                          </td>
                          <td className="admin-slug-cell">
                            <span className="badge badge-neutral badge--wrap admin-slug-badge">
                              {cat.slug}
                            </span>
                          </td>
                      <td>
                        <div className="table-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isRecordBusy(cat._id, ["update", "delete"])}
                            onClick={() => openEditModal(cat)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isRecordBusy(cat._id, ["update", "delete"])}
                            onClick={() => {
                              setDeleteModalError("");
                              setDeleteTarget(cat);
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(editTarget)}
        title="Edit Category"
        disableClose={isUpdating}
        onClose={() => {
          if (!isUpdating) {
            setEditError("");
            setEditTarget(null);
          }
        }}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isUpdating}
              onClick={() => {
                setEditError("");
                setEditTarget(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isUpdating}
              loading={isUpdating}
              loadingText="Saving..."
              onClick={saveEdit}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <form className="form-stack" onSubmit={saveEdit} noValidate>
          <Input
            id="edit-cat-name"
            label="Category Name"
            value={editName}
            onChange={(e) => {
              setEditName(e.target.value);
              if (editError) setEditError("");
            }}
            error={editError}
            disabled={isUpdating}
            required
          />
          <Input
            id="edit-cat-desc"
            label="Description"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            disabled={isUpdating}
          />
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        title="Delete Category?"
        disableClose={isDeleting}
        onClose={() => {
          if (!isDeleting) {
            setDeleteModalError("");
            setDeleteTarget(null);
          }
        }}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isDeleting}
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
              disabled={isDeleting}
              loading={isDeleting}
              loadingText="Deleting..."
              onClick={confirmDelete}
            >
              Confirm Delete
            </Button>
          </>
        }
      >
        <p>
          Are you sure you want to delete the{" "}
          <strong>{deleteTarget?.name}</strong> category? Categories referenced
          by existing blogs cannot be deleted.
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
    </div>
  );
}

export default ManageCategoriesPage;
