import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  fetchMyBookmarks,
  removeBookmark,
} from "../../services/engagementService";
import { usePendingRecordLocks } from "../../utils/pendingActions";
import BlogCard from "../../components/blog/BlogCard";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import {
  BlogGridSkeleton,
  SkeletonAnnouncement,
} from "../../components/common/Skeleton";
import PageHeader from "../../components/common/PageHeader";

function BookmarksPage() {
  const { logout } = useAuth();

  const [savedBlogs, setSavedBlogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const { runWithLock, isPending } = usePendingRecordLocks();

  const loadBookmarks = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const items = await fetchMyBookmarks();
      setSavedBlogs(items);
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        logout();
        return;
      }
      setErrorMessage(error.message || "Could not load your bookmarks.");
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  async function handleRemoveBookmark(blogId) {
    try {
      await runWithLock("remove", blogId, ["remove"], async () => {
        setErrorMessage("");
        await removeBookmark(blogId);
        setSavedBlogs((prev) => prev.filter((item) => item.id !== blogId));
      });
    } catch (error) {
      setErrorMessage(error.message || "Could not remove bookmark.");
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Reading List"
        title="Saved Bookmarks"
        subtitle="Articles saved for later reading."
        actions={
          <Button variant="secondary" size="sm" to="/blogs">
            Discover More
          </Button>
        }
      />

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
          <Button variant="secondary" size="sm" onClick={loadBookmarks}>
            Retry
          </Button>
        </div>
      )}

      <div
        className={
          isLoading && savedBlogs.length > 0 ? "is-refreshing" : undefined
        }
        aria-busy={isLoading ? "true" : undefined}
      >
        {isLoading && savedBlogs.length === 0 ? (
          <BlogGridSkeleton count={3} label="Loading saved bookmarks..." />
        ) : errorMessage && savedBlogs.length === 0 ? null : savedBlogs.length === 0 ? (
          <EmptyState
            title="Your reading list is empty"
            message="Bookmark stories while browsing to revisit them quickly here."
            action={
              <Button variant="primary" to="/blogs">
                Explore Blogs
              </Button>
            }
          />
        ) : (
          <>
            {isLoading && (
              <SkeletonAnnouncement label="Refreshing saved bookmarks..." />
            )}
            <div className="blog-grid">
              {savedBlogs.map((blog) => {
                const isRemoving = isPending("remove", blog.id);
                return (
                  <div key={blog.id} className="bookmark-card-item">
                    <BlogCard blog={blog} />
                    <Button
                      variant="secondary"
                      size="sm"
                      className="bookmark-remove-btn"
                      disabled={isRemoving}
                      loading={isRemoving}
                      loadingText="Removing..."
                      onClick={() => handleRemoveBookmark(blog.id)}
                    >
                      Remove from bookmarks
                    </Button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default BookmarksPage;
