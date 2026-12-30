import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchPublicAuthorById } from "../../services/authorService";
import { formatCompactNumber, getAuthorDocumentTitle } from "../../utils/formatters";
import Avatar from "../../components/common/Avatar";
import BlogCard from "../../components/blog/BlogCard";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import { AuthorProfileSkeleton } from "../../components/common/Skeleton";

function AuthorProfilePage() {
  const { id } = useParams();

  const [author, setAuthor] = useState(null);
  const [stats, setStats] = useState({
    publishedBlogsCount: 0,
    totalViews: 0,
    totalLikes: 0,
  });
  const [authorBlogs, setAuthorBlogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadAuthorProfile = useCallback(async () => {
    setIsLoading(true);
    setNotFound(false);
    setErrorMessage("");

    try {
      const result = await fetchPublicAuthorById(id);
      if (!result.author) {
        setNotFound(true);
        return;
      }
      setAuthor(result.author);
      setStats(result.stats);
      setAuthorBlogs(result.blogs);
    } catch (error) {
      if (error.status === 404 || error.status === 400) {
        setNotFound(true);
      } else {
        setErrorMessage(
          error.message || "Unable to load this author profile right now."
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAuthorProfile();
  }, [loadAuthorProfile]);

  const isMatchingAuthor = Boolean(
    author && String(author.id || "") === String(id || "")
  );

  useEffect(() => {
    document.title = getAuthorDocumentTitle({
      name: author?.name,
      isLoading,
      notFound,
      errorMessage,
      isMatching: isMatchingAuthor,
    });
  }, [author?.name, isLoading, notFound, errorMessage, isMatchingAuthor]);

  useEffect(() => {
    return () => {
      document.title = "Author Profile | BlogSphere";
    };
  }, []);

  if (isLoading && !author) {
    return (
      <div className="editorial-section-page">
        <div className="container">
          <AuthorProfileSkeleton label="Loading author profile..." />
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="editorial-section-page">
        <div className="container">
          <div className="notice-banner notice-warning" role="alert">
            <span className="notice-banner-text">
              <Icon name="alertTriangle" size={18} strokeWidth={2} />
              <span>{errorMessage}</span>
            </span>
            <Button variant="secondary" size="sm" onClick={loadAuthorProfile}>
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !author) {
    return (
      <div className="editorial-section-page">
        <div className="container">
          <EmptyState
            title="Author not found"
            message="This author profile does not exist or is unavailable."
            action={
              <Button variant="primary" to="/blogs">
                Browse Blogs
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const linkItems = [
    author.website ? { label: "Website", value: author.website, isUrl: true } : null,
    author.socialLinks?.twitter
      ? { label: "X / Twitter", value: author.socialLinks.twitter, isUrl: false }
      : null,
    author.socialLinks?.github
      ? { label: "GitHub", value: author.socialLinks.github, isUrl: false }
      : null,
    author.socialLinks?.linkedin
      ? { label: "LinkedIn", value: author.socialLinks.linkedin, isUrl: false }
      : null,
  ].filter(Boolean);

  return (
    <div className="editorial-section-page">
      <div className="container">
        <section className="author-profile-banner">
          <div className="author-profile-main">
            <Avatar src={author.avatar} name={author.name} size="lg" />
            <div>
              <span className="badge badge-primary">
                {author.role === "admin" ? "Editor" : "Author"}
              </span>
              <h1 className="page-header-title" style={{ marginTop: "0.4rem" }}>
                {author.name}
              </h1>
              <p className="page-header-subtitle">
                {author.bio || "Publishing stories on BlogSphere."}
              </p>

              {linkItems.length > 0 && (
                <div
                  style={{
                    marginTop: "0.75rem",
                    display: "flex",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  {linkItems.map((item) =>
                    item.isUrl ? (
                      <a
                        key={item.label}
                        href={item.value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="badge badge-neutral"
                      >
                        {item.label}: {item.value}
                      </a>
                    ) : (
                      <span key={item.label} className="badge badge-neutral">
                        {item.label}: {item.value}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="author-stats-row">
            <div className="author-stat-item">
              <span className="author-stat-value">
                {stats.publishedBlogsCount}
              </span>
              <span className="author-stat-label">Articles</span>
            </div>
            <div className="author-stat-item">
              <span className="author-stat-value">
                {formatCompactNumber(stats.totalViews)}
              </span>
              <span className="author-stat-label">Total Views</span>
            </div>
            <div className="author-stat-item">
              <span className="author-stat-value">
                {formatCompactNumber(stats.totalLikes)}
              </span>
              <span className="author-stat-label">Total Likes</span>
            </div>
          </div>
        </section>

        <div className="section-header">
          <div>
            <h2 className="section-title">
              Published Stories by {author.name}
            </h2>
            <p className="section-subtitle">
              Published articles written by {author.name}.
            </p>
          </div>
        </div>

        {authorBlogs.length === 0 ? (
          <EmptyState
            title="No published articles yet"
            message="This author has not published any stories yet."
            action={
              <Button variant="secondary" to="/blogs">
                Explore All Blogs
              </Button>
            }
          />
        ) : (
          <div className="blog-grid">
            {authorBlogs.map((blog) => (
              <BlogCard key={blog.id} blog={blog} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AuthorProfilePage;
