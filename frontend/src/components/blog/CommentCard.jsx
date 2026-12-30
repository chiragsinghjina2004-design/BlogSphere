import { useState } from "react";
import { formatDate } from "../../utils/formatters";
import Avatar from "../common/Avatar";
import Button from "../common/Button";
import Textarea from "../common/Textarea";

function CommentCard({ comment, canModify = false, onUpdate, onDelete }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(comment.body || "");
  const [editError, setEditError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function handleSaveEdit(e) {
    e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed) {
      setEditError("Comment cannot be empty.");
      return;
    }
    if (trimmed.length > 2000) {
      setEditError("Comment cannot exceed 2000 characters.");
      return;
    }

    setIsBusy(true);
    setEditError("");
    try {
      await onUpdate(comment.id, trimmed);
      setIsEditing(false);
    } catch (error) {
      setEditError(error.message || "Could not update comment.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDelete() {
    if (isBusy) return;
    setEditError("");
    setIsBusy(true);
    try {
      await onDelete(comment.id);
    } catch (error) {
      setEditError(error.message || "Could not delete comment.");
      setIsBusy(false);
    }
  }

  return (
    <article className="comment-card">
      <div className="comment-card-header">
        <div className="comment-author">
          <Avatar
            src={comment.authorAvatar}
            name={comment.authorName}
            size="sm"
          />
          <span className="comment-author-name">{comment.authorName}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span className="comment-date">{formatDate(comment.createdAt)}</span>
          {canModify && !isEditing && (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  setDraftText(comment.body || "");
                  setEditError("");
                  setIsEditing(true);
                }}
              >
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={handleDelete}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {isEditing ? (
        <form className="form-stack" onSubmit={handleSaveEdit} noValidate>
          <Textarea
            id={`edit-comment-${comment.id}`}
            label="Edit comment"
            rows={3}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            error={editError}
          />
          <div className="table-actions">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isBusy}
              loading={isBusy}
              loadingText="Saving..."
            >
              Save
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                setIsEditing(false);
                setEditError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <p className="comment-body">{comment.body}</p>
          {editError && (
            <span className="form-error" role="alert" style={{ display: "block", marginTop: "0.5rem" }}>
              {editError}
            </span>
          )}
        </>
      )}
    </article>
  );
}

export default CommentCard;
