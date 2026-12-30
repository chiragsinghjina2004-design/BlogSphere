import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import {
  fetchPublishedBlogBySlug,
  fetchPublishedBlogs,
} from "../../services/blogService";
import {
  bookmarkBlog,
  createComment,
  deleteComment,
  fetchBlogComments,
  fetchBlogLikes,
  fetchBookmarkStatus,
  likeBlog,
  removeBookmark,
  unlikeBlog,
  updateComment,
} from "../../services/engagementService";
import {
  formatDate,
  getArticleDocumentTitle,
  isCoverIllustration,
} from "../../utils/formatters";
import { copyLinkToClipboard } from "../../utils/shareUtils";
import AuthorCard from "../../components/blog/AuthorCard";
import Avatar from "../../components/common/Avatar";
import BlogCard from "../../components/blog/BlogCard";
import CommentCard from "../../components/blog/CommentCard";
import ReadingProgressBar from "../../components/blog/ReadingProgressBar";
import MarkdownContent from "../../components/blog/MarkdownContent";
import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import EmptyState from "../../components/common/EmptyState";
import { ArticleSkeleton } from "../../components/common/Skeleton";
import Textarea from "../../components/common/Textarea";

function BlogDetailsPage() {
  const { slug } = useParams();
  const { token, user, isAuthenticated } = useAuth();
  const hasToken = Boolean(token);

  const [blog, setBlog] = useState(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [relatedBlogs, setRelatedBlogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [likesCount, setLikesCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [isLikePending, setIsLikePending] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [isBookmarkPending, setIsBookmarkPending] = useState(false);
  const [actionNotice, setActionNotice] = useState({ type: "", message: "" });
  const [shareCopied, setShareCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const shareTimeoutRef = useRef(null);
  const isMountedRef = useRef(true);
  const articleProseRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (shareTimeoutRef.current) {
        clearTimeout(shareTimeoutRef.current);
        shareTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (shareTimeoutRef.current) {
      clearTimeout(shareTimeoutRef.current);
      shareTimeoutRef.current = null;
    }
    setShareCopied(false);
    setShareStatus("");
  }, [slug]);

  const [commentText, setCommentText] = useState("");
  const [commentError, setCommentError] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [comments, setComments] = useState([]);

  const loadRelatedStories = useCallback(async (currentBlog) => {
    if (!currentBlog) {
      setRelatedBlogs([]);
      return;
    }

    const collected = [];
    const seenIds = new Set([String(currentBlog.id)]);

    try {
      if (currentBlog.categoryId || currentBlog.category) {
        const byCategory = await fetchPublishedBlogs({
          category: currentBlog.categoryId || currentBlog.category,
          limit: 4,
        });
        for (const item of byCategory.blogs) {
          if (!seenIds.has(String(item.id)) && collected.length < 3) {
            seenIds.add(String(item.id));
            collected.push(item);
          }
        }
      }

      if (
        collected.length < 3 &&
        Array.isArray(currentBlog.tags) &&
        currentBlog.tags.length > 0
      ) {
        const byTag = await fetchPublishedBlogs({
          tag: currentBlog.tags[0],
          limit: 4,
        });
        for (const item of byTag.blogs) {
          if (!seenIds.has(String(item.id)) && collected.length < 3) {
            seenIds.add(String(item.id));
            collected.push(item);
          }
        }
      }
    } catch {
      // Keep whatever related stories loaded cleanly
    }

    setRelatedBlogs(collected);
  }, []);

  const loadBlogAndEngagement = useCallback(async () => {
    setIsLoading(true);
    setNotFound(false);
    setLoadError("");
    setLiked(false);
    setBookmarked(false);
    if (shareTimeoutRef.current) {
      clearTimeout(shareTimeoutRef.current);
      shareTimeoutRef.current = null;
    }
    setShareCopied(false);
    setShareStatus("");
    setActionNotice({ type: "", message: "" });
    setCommentText("");
    setCommentError("");
    setRelatedBlogs([]);

    try {
      const apiBlog = await fetchPublishedBlogBySlug(slug);
      if (!apiBlog) {
        setBlog(null);
        setNotFound(true);
        return;
      }

      setBlog(apiBlog);

      const [likesRes, commentsRes, bookmarkRes] = await Promise.allSettled([
        fetchBlogLikes(apiBlog.id),
        fetchBlogComments(apiBlog.id),
        hasToken ? fetchBookmarkStatus(apiBlog.id) : Promise.resolve(false),
        loadRelatedStories(apiBlog),
      ]);

      if (likesRes.status === "fulfilled") {
        setLikesCount(likesRes.value.likesCount);
        setLiked(likesRes.value.isLiked);
      } else {
        setLikesCount(apiBlog.likes || 0);
      }

      if (commentsRes.status === "fulfilled") {
        setComments(commentsRes.value);
      } else {
        setComments([]);
      }

      if (bookmarkRes.status === "fulfilled") {
        setBookmarked(Boolean(bookmarkRes.value));
      }
    } catch (error) {
      setBlog(null);
      if (error.status === 404 || error.status === 400) {
        setNotFound(true);
      } else {
        setLoadError(
          error.message || "Unable to load this story right now."
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [slug, hasToken, loadRelatedStories]);

  useEffect(() => {
    setCoverFailed(false);
  }, [blog?.coverImage]);

  useEffect(() => {
    loadBlogAndEngagement();
  }, [loadBlogAndEngagement]);

  const normalizedSlug = String(slug || "").toLowerCase();
  const isMatchingArticle = Boolean(
    blog &&
      (String(blog.slug || "").toLowerCase() === normalizedSlug ||
        String(blog.id || "") === String(slug || ""))
  );

  useEffect(() => {
    document.title = getArticleDocumentTitle({
      title: blog?.title,
      isLoading,
      notFound,
      loadError,
      isMatching: isMatchingArticle,
    });
  }, [blog?.title, isLoading, notFound, loadError, isMatchingArticle]);

  useEffect(() => {
    return () => {
      document.title = "Article | BlogSphere";
    };
  }, []);

  if (isLoading && !blog) {
    return (
      <div className="article-page">
        <ArticleSkeleton label="Loading story..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="article-page">
        <div className="container article-container">
          <div className="notice-banner notice-warning" role="alert">
            <span className="notice-banner-text">
              <Icon name="alertTriangle" size={18} strokeWidth={2} />
              <span>{loadError}</span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={loadBlogAndEngagement}
            >
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !blog) {
    return (
      <div className="article-page">
        <div className="container article-container">
          <EmptyState
            title="Article not found"
            message="The story you are looking for does not exist or is not published."
            action={
              <Button variant="primary" to="/blogs">
                Back to Blogs
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const author = blog.author || {
    id: blog.authorId || "",
    name: "BlogSphere Author",
    avatar: "",
    bio: "",
    role: "user",
    totalReads: blog.views || 0,
  };
  const currentUserId = isAuthenticated && user ? user.id : "";

  async function handleLikeToggle() {
    if (isLikePending) return;
    setActionNotice({ type: "", message: "" });

    if (!hasToken) {
      setActionNotice({
        type: "warning",
        message: "Please log in to like published stories.",
      });
      return;
    }

    setIsLikePending(true);
    try {
      const result = liked
        ? await unlikeBlog(blog.id)
        : await likeBlog(blog.id);
      setLikesCount(result.likesCount);
      setLiked(result.isLiked);
    } catch (error) {
      setActionNotice({
        type: "warning",
        message: error.message || "Could not update like status.",
      });
    } finally {
      setIsLikePending(false);
    }
  }

  async function handleBookmarkToggle() {
    if (isBookmarkPending) return;
    setActionNotice({ type: "", message: "" });

    if (!hasToken) {
      setActionNotice({
        type: "warning",
        message: "Please log in to bookmark stories.",
      });
      return;
    }

    setIsBookmarkPending(true);
    try {
      const nextBookmarked = bookmarked
        ? await removeBookmark(blog.id)
        : await bookmarkBlog(blog.id);
      setBookmarked(nextBookmarked);
    } catch (error) {
      setActionNotice({
        type: "warning",
        message: error.message || "Could not update bookmark status.",
      });
    } finally {
      setIsBookmarkPending(false);
    }
  }

  async function handleShare() {
    if (shareTimeoutRef.current) {
      clearTimeout(shareTimeoutRef.current);
      shareTimeoutRef.current = null;
    }

    const result = await copyLinkToClipboard(window.location.href);
    if (!isMountedRef.current) return;

    setShareCopied(result.copied);
    setShareStatus(result.statusMessage);

    shareTimeoutRef.current = setTimeout(() => {
      shareTimeoutRef.current = null;
      if (!isMountedRef.current) return;
      setShareCopied(false);
      setShareStatus("");
    }, 2500);
  }

  async function handleAddComment(e) {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError("Please enter a comment.");
      return;
    }
    if (trimmed.length > 2000) {
      setCommentError("Comment cannot exceed 2000 characters.");
      return;
    }

    if (!hasToken) {
      setCommentError("Please log in to post a comment.");
      return;
    }

    setIsSubmittingComment(true);
    setCommentError("");
    try {
      const created = await createComment(blog.id, trimmed);
      if (created) {
        setComments((prev) => [created, ...prev]);
      }
      setCommentText("");
    } catch (error) {
      setCommentError(error.message || "Could not post comment.");
    } finally {
      setIsSubmittingComment(false);
    }
  }

  async function handleEditComment(commentId, nextContent) {
    const updated = await updateComment(commentId, nextContent);
    if (updated) {
      setComments((prev) =>
        prev.map((item) => (item.id === commentId ? updated : item))
      );
    }
  }

  async function handleDeleteComment(commentId) {
    await deleteComment(commentId);
    setComments((prev) => prev.filter((item) => item.id !== commentId));
  }

  const shouldShowProgressBar = Boolean(
    isMatchingArticle && !isLoading && !loadError && !notFound
  );

  return (
    <article className="article-page">
      {shouldShowProgressBar && (
        <ReadingProgressBar key={slug} targetRef={articleProseRef} />
      )}
      <div className="container article-container">
        <header className="article-header">
          <div className="blog-card-meta-top">
            <Link
              to={`/blogs?category=${encodeURIComponent(blog.category)}`}
              className="badge badge-primary"
            >
              {blog.category}
            </Link>
            <span className="blog-card-readtime">
              {blog.readTime}
              {typeof blog.views === "number" ? ` · ${blog.views} views` : ""}
            </span>
          </div>

          <h1 className="article-title">{blog.title}</h1>

          <div className="article-meta-row">
            {author.id ? (
              <Link
                to={`/author/${author.id}`}
                className="article-author-inline"
              >
                <Avatar src={author.avatar} name={author.name} size="md" />
                <div>
                  <p className="blog-card-author-name">{author.name}</p>
                  <p className="article-meta-sub">
                    Published {formatDate(blog.publishedAt)} &middot;{" "}
                    {blog.readTime}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="article-author-inline">
                <Avatar src={author.avatar} name={author.name} size="md" />
                <div>
                  <p className="blog-card-author-name">{author.name}</p>
                  <p className="article-meta-sub">
                    Published {formatDate(blog.publishedAt)} &middot;{" "}
                    {blog.readTime}
                  </p>
                </div>
              </div>
            )}

            <div className="article-actions-bar">
              <Button
                variant={liked ? "primary" : "secondary"}
                size="sm"
                onClick={handleLikeToggle}
                disabled={isLikePending}
                loading={isLikePending}
                aria-pressed={liked}
              >
                <Icon
                  name="heart"
                  size={16}
                  strokeWidth={2}
                  filled={liked}
                />
                <span>
                  {liked ? "Liked" : "Like"} ({likesCount})
                </span>
              </Button>
              <Button
                variant={bookmarked ? "primary" : "secondary"}
                size="sm"
                onClick={handleBookmarkToggle}
                disabled={isBookmarkPending}
                loading={isBookmarkPending}
                aria-pressed={bookmarked}
              >
                <Icon
                  name="bookmark"
                  size={16}
                  strokeWidth={2}
                  filled={bookmarked}
                />
                <span>{bookmarked ? "Bookmarked" : "Bookmark"}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="article-share-btn"
                onClick={handleShare}
                title={shareStatus || undefined}
                data-share-copied={shareCopied ? "true" : "false"}
              >
                <span className="article-share-stack">
                  <span
                    className={`article-share-state${shareCopied ? " is-hidden" : ""}`}
                    aria-hidden={shareCopied ? "true" : undefined}
                  >
                    <Icon name="share" size={16} strokeWidth={2} />
                    <span>Share</span>
                  </span>
                  <span
                    className={`article-share-state${shareCopied ? "" : " is-hidden"}`}
                    aria-hidden={shareCopied ? undefined : "true"}
                  >
                    <Icon name="checkCircle" size={16} strokeWidth={2} />
                    <span>Copied!</span>
                  </span>
                </span>
              </Button>
              <span className="sr-only" role="status" aria-live="polite">
                {shareStatus}
              </span>
            </div>
          </div>

          {actionNotice.message && (
            <div
              className={`notice-banner ${
                actionNotice.type === "warning" ? "notice-warning" : ""
              }`}
              style={{ marginTop: "1rem" }}
              role="alert"
            >
              <span className="notice-banner-text">
                <Icon
                  name={
                    actionNotice.type === "warning"
                      ? "alertTriangle"
                      : "info"
                  }
                  size={18}
                  strokeWidth={2}
                />
                <span>{actionNotice.message}</span>
              </span>
            </div>
          )}
        </header>

        {typeof blog.coverImage === "string" && blog.coverImage.trim() && !coverFailed ? (
          <img
            src={blog.coverImage.trim()}
            alt={blog.title}
            className={
              ("rawCoverImage" in blog && !blog.rawCoverImage) ||
              isCoverIllustration(blog.coverImage.trim())
                ? "article-cover cover-illustration"
                : "article-cover"
            }
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="article-cover cover-fallback" aria-hidden="true">
            <Icon name="image" size={48} strokeWidth={1.5} />
          </div>
        )}

        <div ref={articleProseRef} className="article-prose">
          <p>
            <strong>{blog.excerpt}</strong>
          </p>
          <MarkdownContent content={blog.content} />
        </div>

        {(blog.tags || []).length > 0 && (
          <div className="article-tags" aria-label="Article tags">
            {blog.tags.map((tag) => (
              <Link
                key={tag}
                to={`/blogs?tag=${encodeURIComponent(tag)}`}
                className="badge badge-neutral"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}

        <section className="article-author-box" aria-label="About the author">
          <AuthorCard author={author} />
        </section>

        <section className="comments-section" aria-label="Comments">
          <h2 className="section-title">Comments ({comments.length})</h2>
          <p className="section-subtitle">
            Active community comments on this story.
          </p>

          <form className="comment-form" onSubmit={handleAddComment} noValidate>
            <Textarea
              id="new-comment"
              label="Join the conversation"
              rows={3}
              placeholder={
                !hasToken
                  ? "Sign in to post a comment..."
                  : "Share a thoughtful response..."
              }
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              error={commentError}
              disabled={!hasToken}
            />
            <div>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSubmittingComment || !hasToken}
                loading={isSubmittingComment}
                loadingText="Posting..."
              >
                Post Comment
              </Button>
            </div>
          </form>

          <div className="comments-list">
            {comments.length === 0 ? (
              <EmptyState
                title="No comments yet"
                message="Be the first to share a response on this story."
              />
            ) : (
              comments.map((comment) => (
                <CommentCard
                  key={comment.id}
                  comment={comment}
                  canModify={Boolean(
                    currentUserId &&
                      String(comment.authorId) === String(currentUserId)
                  )}
                  onUpdate={handleEditComment}
                  onDelete={handleDeleteComment}
                />
              ))
            )}
          </div>
        </section>
      </div>

      <section className="container related-section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Related Articles</h2>
            <p className="section-subtitle">
              More published stories matching this topic or tags.
            </p>
          </div>
        </div>

        {relatedBlogs.length === 0 ? (
          <EmptyState
            title="No related articles yet"
            message="Explore other published stories in the BlogSphere archive."
            action={
              <Button variant="secondary" to="/blogs">
                Browse All Blogs
              </Button>
            }
          />
        ) : (
          <div className="blog-grid">
            {relatedBlogs.map((item) => (
              <BlogCard key={item.id} blog={item} />
            ))}
          </div>
        )}
      </section>
    </article>
  );
}

export default BlogDetailsPage;
