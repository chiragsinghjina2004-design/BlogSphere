import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDate } from "../../utils/formatters";
import Avatar from "../common/Avatar";
import Button from "../common/Button";
import Icon from "../common/Icon";

function FeaturedBlogCard({ blog, variant = "lead" }) {
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [blog?.coverImage]);

  const author = blog.author || {
    id: blog.authorId || "",
    name: "BlogSphere Author",
    avatar: "",
  };
  const trimmedCover =
    typeof blog.coverImage === "string" ? blog.coverImage.trim() : "";
  const isCoverIllustrationImg = Boolean(
    trimmedCover &&
      (("rawCoverImage" in blog && !blog.rawCoverImage) ||
        trimmedCover.startsWith("data:image/svg+xml") ||
        /\/covers\/cover-[a-z0-9-]+\.svg$/i.test(trimmedCover))
  );
  const coverClassName = isCoverIllustrationImg ? "cover-illustration" : undefined;

  const cardVariantClass =
    variant === "secondary"
      ? "featured-card--secondary"
      : "featured-card--lead";

  return (
    <article className={`featured-card ${cardVariantClass}`}>
      <Link
        to={`/blogs/${blog.slug}`}
        className="featured-card-media"
        tabIndex={-1}
        aria-hidden="true"
      >
        {trimmedCover && !coverFailed ? (
          <img
            src={trimmedCover}
            alt=""
            className={coverClassName}
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="cover-fallback" aria-hidden="true">
            <Icon name="image" size={40} strokeWidth={1.5} />
          </div>
        )}
      </Link>

      <div className="featured-card-content">
        <div className="blog-card-meta-top">
          <span className="badge badge-primary">{blog.category}</span>
          <span className="blog-card-readtime">{blog.readTime}</span>
        </div>

        <h3 className="featured-card-title">
          <Link to={`/blogs/${blog.slug}`}>{blog.title}</Link>
        </h3>

        <p className="featured-card-excerpt">{blog.excerpt}</p>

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

          <Button variant="secondary" size="sm" to={`/blogs/${blog.slug}`}>
            Read story
          </Button>
        </div>
      </div>
    </article>
  );
}

export default FeaturedBlogCard;
