import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatCompactNumber, formatDate } from "../../utils/formatters";
import Avatar from "../common/Avatar";
import Icon from "../common/Icon";

function BlogCard({ blog }) {
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [blog?.coverImage]);

  const author = blog.author || {
    id: blog.authorId || "",
    name: "BlogSphere Author",
    avatar: "",
  };
  const likesCount = typeof blog.likes === "number" ? blog.likes : 0;
  const viewsCount = typeof blog.views === "number" ? blog.views : 0;
  const trimmedCover =
    typeof blog.coverImage === "string" ? blog.coverImage.trim() : "";
  const isCoverIllustrationImg = Boolean(
    trimmedCover &&
      (("rawCoverImage" in blog && !blog.rawCoverImage) ||
        trimmedCover.startsWith("data:image/svg+xml") ||
        /\/covers\/cover-[a-z0-9-]+\.svg$/i.test(trimmedCover))
  );
  const coverClassName = isCoverIllustrationImg
    ? "blog-card-cover cover-illustration"
    : "blog-card-cover";

  return (
    <article className="blog-card">
      <Link
        to={`/blogs/${blog.slug}`}
        className="blog-card-cover-link"
        tabIndex={-1}
        aria-hidden="true"
      >
        {trimmedCover && !coverFailed ? (
          <img
            src={trimmedCover}
            alt=""
            className={coverClassName}
            loading="lazy"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="cover-fallback" aria-hidden="true">
            <Icon name="image" size={36} strokeWidth={1.5} />
          </div>
        )}
      </Link>

      <div className="blog-card-body">
        <div className="blog-card-meta-top">
          <Link
            to={`/blogs?category=${encodeURIComponent(blog.category)}`}
            className="badge badge-primary"
          >
            {blog.category}
          </Link>
          <span className="blog-card-readtime">{blog.readTime}</span>
        </div>

        <h3 className="blog-card-title">
          <Link to={`/blogs/${blog.slug}`}>{blog.title}</Link>
        </h3>

        <p className="blog-card-excerpt">{blog.excerpt}</p>

        <div className="blog-card-footer">
          {author.id ? (
            <Link to={`/author/${author.id}`} className="blog-card-author">
              <Avatar src={author.avatar} name={author.name} size="sm" />
              <span>
                <span className="blog-card-author-name">{author.name}</span>
                <span className="blog-card-date">
                  {formatDate(blog.publishedAt)}
                </span>
              </span>
            </Link>
          ) : (
            <div className="blog-card-author">
              <Avatar src={author.avatar} name={author.name} size="sm" />
              <span>
                <span className="blog-card-author-name">{author.name}</span>
                <span className="blog-card-date">
                  {formatDate(blog.publishedAt)}
                </span>
              </span>
            </div>
          )}

          <div className="blog-card-stats" aria-label="Engagement summary">
            <span className="blog-card-stat">
              <Icon name="heart" size={14} strokeWidth={1.8} />
              <span aria-hidden="true">{formatCompactNumber(likesCount)}</span>
              <span className="sr-only">
                {likesCount.toLocaleString()}{" "}
                {likesCount === 1 ? "like" : "likes"}
              </span>
            </span>
            <span className="blog-card-stat">
              <Icon name="eye" size={14} strokeWidth={1.8} />
              <span aria-hidden="true">{formatCompactNumber(viewsCount)}</span>
              <span className="sr-only">
                {viewsCount.toLocaleString()}{" "}
                {viewsCount === 1 ? "view" : "views"}
              </span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export default BlogCard;
