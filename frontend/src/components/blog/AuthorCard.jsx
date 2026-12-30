import { Link } from "react-router-dom";
import { formatCompactNumber } from "../../utils/formatters";
import Avatar from "../common/Avatar";

function AuthorCard({ author, articleCount }) {
  const hasCount =
    typeof articleCount === "number" ||
    typeof author.publishedBlogsCount === "number";
  const count =
    typeof articleCount === "number"
      ? articleCount
      : author.publishedBlogsCount;
  const totalReads = typeof author.totalReads === "number" ? author.totalReads : 0;

  return (
    <article className="author-card">
      <div className="author-card-header">
        <Link to={`/author/${author.id}`} tabIndex={-1} aria-hidden="true">
          <Avatar src={author.avatar} name={author.name} size="md" />
        </Link>
        <div>
          <Link to={`/author/${author.id}`} className="author-card-name">
            {author.name}
          </Link>
          <p
            className={`author-card-role${
              author.role === "admin" ? " author-card-role--editor" : ""
            }`}
          >
            {author.role === "admin" ? "Editor" : "Author"}
          </p>
        </div>
      </div>

      <p className="author-card-bio">
        {author.bio || "Contributor publishing stories on BlogSphere."}
      </p>

      <div className="author-card-footer">
        {hasCount ? (
          <span>
            {count} {count === 1 ? "article" : "articles"}
          </span>
        ) : author.id ? (
          <Link to={`/author/${author.id}`}>View profile &rarr;</Link>
        ) : (
          <span>Author</span>
        )}
        <span>
          {formatCompactNumber(totalReads)} {totalReads === 1 ? "view" : "views"}
        </span>
      </div>
    </article>
  );
}

export default AuthorCard;
