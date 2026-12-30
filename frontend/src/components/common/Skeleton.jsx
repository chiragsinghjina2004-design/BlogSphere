export function SkeletonBlock({
  width = "100%",
  height = "1rem",
  radius = "sm",
  aspectRatio,
  className = "",
  style = {},
}) {
  return (
    <span
      className={`skeleton-block skeleton-radius-${radius} ${className}`.trim()}
      aria-hidden="true"
      style={{
        width,
        height: aspectRatio ? "auto" : height,
        aspectRatio,
        ...style,
      }}
    />
  );
}

export function SkeletonAnnouncement({ label }) {
  if (!label) return null;
  return (
    <span className="sr-only" role="status" aria-live="polite">
      {label}
    </span>
  );
}

export function BlogCardSkeleton() {
  return (
    <article className="blog-card" aria-hidden="true">
      <div className="blog-card-cover-link">
        <SkeletonBlock width="100%" height="100%" radius="none" />
      </div>
      <div className="blog-card-body">
        <div className="blog-card-meta-top">
          <SkeletonBlock width="5.5rem" height="1.35rem" radius="full" />
          <SkeletonBlock width="4rem" height="0.85rem" />
        </div>
        <div className="skeleton-stack" style={{ marginBottom: "0.75rem" }}>
          <SkeletonBlock width="92%" height="1.15rem" />
          <SkeletonBlock width="68%" height="1.15rem" />
        </div>
        <div className="skeleton-stack" style={{ marginBottom: "1.25rem", flex: 1 }}>
          <SkeletonBlock width="100%" height="0.88rem" />
          <SkeletonBlock width="95%" height="0.88rem" />
          <SkeletonBlock width="72%" height="0.88rem" />
        </div>
        <div className="blog-card-footer">
          <div className="blog-card-author">
            <SkeletonBlock width="32px" height="32px" radius="full" />
            <div className="skeleton-stack" style={{ gap: "0.3rem" }}>
              <SkeletonBlock width="6.5rem" height="0.82rem" />
              <SkeletonBlock width="4.5rem" height="0.72rem" />
            </div>
          </div>
          <SkeletonBlock width="3.5rem" height="0.82rem" />
        </div>
      </div>
    </article>
  );
}

export function BlogGridSkeleton({
  count = 6,
  label = "Loading published stories...",
}) {
  return (
    <div>
      <SkeletonAnnouncement label={label} />
      <div className="blog-grid" aria-hidden="true">
        {Array.from({ length: count }, (_, idx) => (
          <BlogCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export function FeaturedBlogSkeleton({ label = "Loading featured articles..." }) {
  return (
    <div>
      <SkeletonAnnouncement label={label} />
      <article className="featured-card" aria-hidden="true">
        <div className="featured-card-media">
          <SkeletonBlock width="100%" height="100%" radius="none" />
        </div>
        <div className="featured-card-content">
          <div className="blog-card-meta-top">
            <SkeletonBlock width="5.5rem" height="1.35rem" radius="full" />
            <SkeletonBlock width="4.25rem" height="0.85rem" />
          </div>
          <div className="skeleton-stack" style={{ margin: "0.75rem 0 1rem" }}>
            <SkeletonBlock width="95%" height="1.6rem" />
            <SkeletonBlock width="72%" height="1.6rem" />
          </div>
          <div className="skeleton-stack" style={{ marginBottom: "1.5rem" }}>
            <SkeletonBlock width="100%" height="0.95rem" />
            <SkeletonBlock width="88%" height="0.95rem" />
          </div>
          <div className="blog-card-footer">
            <div className="blog-card-author">
              <SkeletonBlock width="32px" height="32px" radius="full" />
              <div className="skeleton-stack" style={{ gap: "0.3rem" }}>
                <SkeletonBlock width="6.5rem" height="0.82rem" />
                <SkeletonBlock width="4.5rem" height="0.72rem" />
              </div>
            </div>
            <SkeletonBlock width="6rem" height="2.75rem" />
          </div>
        </div>
      </article>
    </div>
  );
}

export function TrendingGridSkeleton({ count = 3 }) {
  return (
    <div className="trending-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, idx) => (
        <article key={idx} className="trending-item">
          <SkeletonBlock width="2.5rem" height="2.5rem" radius="md" />
          <div className="skeleton-stack" style={{ flex: 1 }}>
            <SkeletonBlock width="5rem" height="1.3rem" radius="full" />
            <SkeletonBlock width="92%" height="1rem" />
            <SkeletonBlock width="75%" height="0.82rem" />
          </div>
        </article>
      ))}
    </div>
  );
}

export function AuthorGridSkeleton({ count = 4 }) {
  return (
    <div className="authors-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, idx) => (
        <article key={idx} className="author-card">
          <div className="author-card-header">
            <SkeletonBlock width="52px" height="52px" radius="full" />
            <div className="skeleton-stack" style={{ flex: 1, gap: "0.35rem" }}>
              <SkeletonBlock width="70%" height="0.98rem" />
              <SkeletonBlock width="40%" height="0.8rem" />
            </div>
          </div>
          <div className="skeleton-stack">
            <SkeletonBlock width="100%" height="0.88rem" />
            <SkeletonBlock width="84%" height="0.88rem" />
          </div>
          <div className="author-card-footer">
            <SkeletonBlock width="4.5rem" height="0.82rem" />
            <SkeletonBlock width="4.5rem" height="0.82rem" />
          </div>
        </article>
      ))}
    </div>
  );
}

export function ArticleSkeleton({ label = "Loading story..." }) {
  return (
    <div className="container article-container" aria-busy="true">
      <SkeletonAnnouncement label={label} />
      <div aria-hidden="true">
        <div className="article-header">
          <div className="blog-card-meta-top">
            <SkeletonBlock width="6rem" height="1.45rem" radius="full" />
            <SkeletonBlock width="7rem" height="0.85rem" />
          </div>
          <div className="skeleton-stack" style={{ margin: "1rem 0" }}>
            <SkeletonBlock width="94%" height="2.2rem" />
            <SkeletonBlock width="72%" height="2.2rem" />
          </div>
          <div className="article-meta-row">
            <div className="article-author-inline">
              <SkeletonBlock width="52px" height="52px" radius="full" />
              <div className="skeleton-stack" style={{ gap: "0.35rem" }}>
                <SkeletonBlock width="8rem" height="0.92rem" />
                <SkeletonBlock width="11rem" height="0.8rem" />
              </div>
            </div>
            <div className="article-actions-bar">
              <SkeletonBlock width="5.25rem" height="2.75rem" />
              <SkeletonBlock width="6.25rem" height="2.75rem" />
              <SkeletonBlock width="4.75rem" height="2.75rem" />
            </div>
          </div>
        </div>

        <SkeletonBlock
          width="100%"
          aspectRatio="16 / 9"
          radius="lg"
          style={{ margin: "1.5rem 0 2rem" }}
        />

        <div className="skeleton-stack" style={{ gap: "0.9rem" }}>
          <SkeletonBlock width="100%" height="1.05rem" />
          <SkeletonBlock width="96%" height="1.05rem" />
          <SkeletonBlock width="91%" height="1.05rem" />
          <SkeletonBlock width="76%" height="1.05rem" />
          <SkeletonBlock width="98%" height="1.05rem" style={{ marginTop: "0.75rem" }} />
          <SkeletonBlock width="93%" height="1.05rem" />
          <SkeletonBlock width="64%" height="1.05rem" />
        </div>
      </div>
    </div>
  );
}

export function AuthorProfileSkeleton({ label = "Loading author profile..." }) {
  return (
    <div aria-busy="true">
      <SkeletonAnnouncement label={label} />
      <div aria-hidden="true">
        <section className="author-profile-banner">
          <div className="author-profile-main">
            <SkeletonBlock width="88px" height="88px" radius="full" />
            <div className="skeleton-stack" style={{ minWidth: "220px" }}>
              <SkeletonBlock width="4.5rem" height="1.35rem" radius="full" />
              <SkeletonBlock width="12rem" height="1.8rem" />
              <SkeletonBlock width="18rem" height="0.95rem" />
            </div>
          </div>
          <div className="author-stats-row">
            <SkeletonBlock width="96px" height="68px" radius="md" />
            <SkeletonBlock width="96px" height="68px" radius="md" />
            <SkeletonBlock width="96px" height="68px" radius="md" />
          </div>
        </section>
        <BlogGridSkeleton count={3} label="" />
      </div>
    </div>
  );
}

export function StatGridSkeleton({ count = 4 }) {
  return (
    <div className="stats-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, idx) => (
        <article key={idx} className="stat-card">
          <div className="skeleton-stack" style={{ gap: "0.55rem" }}>
            <SkeletonBlock width="60%" height="0.84rem" />
            <SkeletonBlock width="45%" height="1.85rem" />
            <SkeletonBlock width="75%" height="0.78rem" />
          </div>
        </article>
      ))}
    </div>
  );
}

export function ActivityListSkeleton({ rows = 4 }) {
  return (
    <div className="activity-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className="activity-item">
          <div className="skeleton-stack" style={{ flex: 1, gap: "0.4rem" }}>
            <SkeletonBlock width="62%" height="0.95rem" />
            <SkeletonBlock width="42%" height="0.78rem" />
          </div>
          <SkeletonBlock width="5rem" height="1.4rem" radius="full" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
  label = "Loading table data...",
}) {
  return (
    <div>
      <SkeletonAnnouncement label={label} />
      <div className="table-card" aria-hidden="true">
        <div className="skeleton-table-header">
          {Array.from({ length: columns }, (_, idx) => (
            <SkeletonBlock
              key={idx}
              width={idx === 0 ? "18%" : "13%"}
              height="0.78rem"
            />
          ))}
        </div>
        {Array.from({ length: rows }, (_, rowIdx) => (
          <div key={rowIdx} className="skeleton-table-row">
            {Array.from({ length: columns }, (_, colIdx) => (
              <SkeletonBlock
                key={colIdx}
                width={colIdx === 0 ? "24%" : "14%"}
                height={colIdx === columns - 1 ? "2rem" : "0.92rem"}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormPanelSkeleton({
  rows = 5,
  label = "Loading editor...",
}) {
  return (
    <div className="dashboard-panel" aria-busy="true">
      <SkeletonAnnouncement label={label} />
      <div className="skeleton-stack" style={{ gap: "1.15rem" }} aria-hidden="true">
        {Array.from({ length: rows }, (_, idx) => (
          <div key={idx} className="skeleton-stack" style={{ gap: "0.45rem" }}>
            <SkeletonBlock width="24%" height="0.88rem" />
            <SkeletonBlock
              width="100%"
              height={idx === rows - 1 ? "7rem" : "2.75rem"}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
