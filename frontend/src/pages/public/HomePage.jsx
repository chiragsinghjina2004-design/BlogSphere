import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { fetchPublicAuthors } from "../../services/authorService";
import {
  fetchCategories,
  fetchPublishedBlogs,
} from "../../services/blogService";
import { formatDate } from "../../utils/formatters";
import AuthorCard from "../../components/blog/AuthorCard";
import BlogCard from "../../components/blog/BlogCard";
import CategoryList from "../../components/blog/CategoryList";
import FeaturedBlogCard from "../../components/blog/FeaturedBlogCard";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import {
  AuthorGridSkeleton,
  BlogGridSkeleton,
  FeaturedBlogSkeleton,
  SkeletonAnnouncement,
  SkeletonBlock,
  TrendingGridSkeleton,
} from "../../components/common/Skeleton";
import SearchBar from "../../components/common/SearchBar";

function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [heroSearch, setHeroSearch] = useState("");

  const [featuredBlogs, setFeaturedBlogs] = useState([]);
  const [popularBlogs, setPopularBlogs] = useState([]);
  const [latestBlogs, setLatestBlogs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadHomeData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    const results = await Promise.allSettled([
      fetchPublishedBlogs({ featured: true, sort: "newest", limit: 3 }),
      fetchPublishedBlogs({ sort: "popular", limit: 3 }),
      fetchPublishedBlogs({ sort: "newest", limit: 6 }),
      fetchCategories(),
      fetchPublicAuthors({ limit: 4 }),
    ]);

    const [featuredRes, popularRes, latestRes, categoriesRes, authorsRes] =
      results;

    const failures = results.filter((r) => r.status === "rejected");
    if (failures.length === results.length) {
      setErrorMessage(
        failures[0].reason?.message ||
          "Unable to load live BlogSphere stories right now."
      );
      setFeaturedBlogs([]);
      setPopularBlogs([]);
      setLatestBlogs([]);
      setCategories([]);
      setAuthors([]);
      setIsLoading(false);
      return;
    }

    if (failures.length > 0) {
      setErrorMessage(
        failures[0].reason?.message ||
          "Some homepage sections could not be loaded."
      );
    }

    setFeaturedBlogs(
      featuredRes.status === "fulfilled" ? featuredRes.value.blogs : []
    );
    setPopularBlogs(
      popularRes.status === "fulfilled" ? popularRes.value.blogs : []
    );
    setLatestBlogs(
      latestRes.status === "fulfilled" ? latestRes.value.blogs : []
    );
    setCategories(
      categoriesRes.status === "fulfilled" ? categoriesRes.value : []
    );
    setAuthors(authorsRes.status === "fulfilled" ? authorsRes.value : []);
    setHasLoadedOnce(true);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const categoryCounts = useMemo(() => {
    const counts = {};
    categories.forEach((cat) => {
      if (typeof cat.blogCount === "number") {
        counts[cat.name] = cat.blogCount;
      }
    });
    return counts;
  }, [categories]);

  function handleCategorySelect(categoryName) {
    if (categoryName === "All") {
      navigate("/blogs");
      return;
    }
    navigate(`/blogs?category=${encodeURIComponent(categoryName)}`);
  }

  function handleHeroSearchSubmit(e) {
    e.preventDefault();
    const trimmed = heroSearch.trim();
    navigate(
      trimmed ? `/blogs?search=${encodeURIComponent(trimmed)}` : "/blogs"
    );
  }

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container hero-inner">
          <h1 className="hero-title">
            Your Voice. Your Stories. Your World.
          </h1>
          <p className="hero-subtitle">
            A space to share ideas, explore perspectives, and discover stories
            that inspire.
          </p>

          <form
            className="hero-search-form"
            onSubmit={handleHeroSearchSubmit}
            role="search"
          >
            <div className="hero-search-input-wrap">
              <SearchBar
                value={heroSearch}
                onChange={setHeroSearch}
                onClear={() => setHeroSearch("")}
                placeholder="Search articles by keyword or topic..."
                ariaLabel="Search articles on BlogSphere"
              />
            </div>
            <Button type="submit" variant="primary" size="md">
              Search
            </Button>
          </form>

          <div className="hero-cta-group">
            <Button variant="secondary" size="md" to="/blogs">
              Explore Blogs
            </Button>
            <Button
              variant="ghost"
              size="md"
              to="/dashboard/blogs/create"
              className="hero-secondary-link"
            >
              Write a Story &rarr;
            </Button>
          </div>
        </div>
      </section>

      {errorMessage && (
        <div className="container" style={{ marginTop: "2rem" }}>
          <div className="notice-banner notice-warning" role="alert">
            <span className="notice-banner-text">
              <Icon name="alertTriangle" size={18} strokeWidth={2} />
              <span>{errorMessage}</span>
            </span>
            <Button variant="secondary" size="sm" onClick={loadHomeData}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {(() => {
        const showInitialSkeleton = isLoading && !hasLoadedOnce;
        const isRefreshing = isLoading && hasLoadedOnce;
        const hasAnyContent =
          featuredBlogs.length > 0 ||
          popularBlogs.length > 0 ||
          categories.length > 0 ||
          latestBlogs.length > 0 ||
          authors.length > 0;

        if (!isLoading && errorMessage && !hasAnyContent) {
          return null;
        }

        return (
          <div
            className={isRefreshing ? "is-refreshing" : undefined}
            aria-busy={isLoading ? "true" : undefined}
          >
            {showInitialSkeleton && (
              <SkeletonAnnouncement label="Loading BlogSphere stories..." />
            )}

            {/* Featured Articles */}
            <section className="home-section">
              <div className="container">
                <div className="section-header">
                  <div>
                    <h2 className="section-title">Featured Articles</h2>
                    <p className="section-subtitle">
                      Handpicked editorial essays from the BlogSphere community.
                    </p>
                  </div>
                  <Link to="/blogs" className="section-link">
                    View all stories &rarr;
                  </Link>
                </div>

                {showInitialSkeleton ? (
                  <FeaturedBlogSkeleton label="" />
                ) : featuredBlogs.length === 0 ? (
                  <EmptyState
                    title="No featured articles yet"
                    message="Published stories marked as featured by editors will appear here."
                    action={
                      <Button variant="secondary" to="/blogs">
                        Explore All Stories
                      </Button>
                    }
                  />
                ) : (
                  <div className="featured-editorial-grid">
                    <FeaturedBlogCard
                      key={featuredBlogs[0].id}
                      blog={featuredBlogs[0]}
                      variant="lead"
                    />
                    {featuredBlogs.length > 1 && (
                      <div className="featured-secondary-grid">
                        {featuredBlogs.slice(1).map((blog) => (
                          <FeaturedBlogCard
                            key={blog.id}
                            blog={blog}
                            variant="secondary"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Discovery Band: Popular Stories & Categories */}
            <div className="home-section home-section--band">
              <div className="container home-discovery-stack">
                {/* Popular Blogs */}
                <section aria-labelledby="home-popular-heading">
                  <div className="section-header">
                    <div>
                      <h2 id="home-popular-heading" className="section-title">
                        Popular on BlogSphere
                      </h2>
                      <p className="section-subtitle">
                        Most-appreciated stories ranked by reader likes.
                      </p>
                    </div>
                  </div>

                  {showInitialSkeleton ? (
                    <TrendingGridSkeleton count={3} />
                  ) : popularBlogs.length === 0 ? (
                    <EmptyState
                      title="No popular stories yet"
                      message="Once stories are published, the most-liked reads will appear here."
                    />
                  ) : (
                    <div className="trending-grid">
                      {popularBlogs.map((blog, index) => {
                        const author = blog.author || {
                          id: blog.authorId || "",
                          name: "BlogSphere Author",
                          avatar: "",
                        };
                        return (
                          <article key={blog.id} className="trending-item">
                            <span className="trending-rank">0{index + 1}</span>
                            <div>
                              <Link
                                to={`/blogs?category=${encodeURIComponent(blog.category)}`}
                                className="badge badge-neutral"
                              >
                                {blog.category}
                              </Link>
                              <h3 className="trending-title">
                                <Link to={`/blogs/${blog.slug}`}>{blog.title}</Link>
                              </h3>
                              <p className="trending-meta">
                                {author.id ? (
                                  <Link to={`/author/${author.id}`}>
                                    {author.name}
                                  </Link>
                                ) : (
                                  <span>{author.name}</span>
                                )}{" "}
                                &middot; {formatDate(blog.publishedAt)} &middot;{" "}
                                {blog.readTime}
                              </p>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Popular Categories */}
                <section aria-labelledby="home-categories-heading">
                  <div className="section-header">
                    <div>
                      <h2 id="home-categories-heading" className="section-title">
                        Popular Categories
                      </h2>
                      <p className="section-subtitle">
                        Jump straight into topics that spark your curiosity.
                      </p>
                    </div>
                  </div>

                  {showInitialSkeleton ? (
                    <div className="category-list" aria-hidden="true">
                      {["7.5rem", "9.5rem", "6.5rem", "8.5rem"].map((w, idx) => (
                        <SkeletonBlock
                          key={idx}
                          width={w}
                          height="2.75rem"
                          radius="full"
                        />
                      ))}
                    </div>
                  ) : categories.length === 0 ? (
                    <EmptyState
                      title="No categories available yet"
                      message="Categories created by platform administrators will appear here."
                    />
                  ) : (
                    <CategoryList
                      categories={categories}
                      selectedCategory=""
                      onSelectCategory={handleCategorySelect}
                      includeAll={false}
                      counts={categoryCounts}
                    />
                  )}
                </section>
              </div>
            </div>

            {/* Latest Articles */}
            <section className="home-section">
              <div className="container">
                <div className="section-header">
                  <div>
                    <h2 className="section-title">Latest Articles</h2>
                    <p className="section-subtitle">
                      Fresh stories published by our community of writers.
                    </p>
                  </div>
                  <Link to="/blogs" className="section-link">
                    Browse archive &rarr;
                  </Link>
                </div>

                {showInitialSkeleton ? (
                  <BlogGridSkeleton count={6} label="" />
                ) : latestBlogs.length === 0 ? (
                  <EmptyState
                    title="No published articles yet"
                    message="Be the first writer to publish a story on BlogSphere."
                    action={
                      <Button variant="primary" to="/dashboard/blogs/create">
                        Write a Story
                      </Button>
                    }
                  />
                ) : (
                  <div className="blog-grid">
                    {latestBlogs.map((blog) => (
                      <BlogCard key={blog.id} blog={blog} />
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Recommended Authors */}
            <section className="home-section">
              <div className="container">
                <div className="section-header">
                  <div>
                    <h2 className="section-title">Recommended Authors</h2>
                    <p className="section-subtitle">
                      Explore active voices publishing stories on BlogSphere.
                    </p>
                  </div>
                </div>

                {showInitialSkeleton ? (
                  <AuthorGridSkeleton count={4} />
                ) : authors.length === 0 ? (
                  <EmptyState
                    title="No published authors yet"
                    message="Authors appear here once they publish their first story."
                  />
                ) : (
                  <div className="authors-grid">
                    {authors.map((author) => (
                      <AuthorCard
                        key={author.id}
                        author={author}
                        articleCount={author.publishedBlogsCount}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        );
      })()}

      {/* Editorial Call-to-Action */}
      <section className="home-section">
        <div className="container">
          <div className="newsletter-box">
            <div>
              <h2 className="section-title">Publish Your Next Story</h2>
              <p className="section-subtitle">
                Draft in calm clarity, organize with categories and tags, and
                connect directly with thoughtful readers.
              </p>
            </div>

            <div className="cta-actions-group">
              <Button variant="secondary" size="md" to="/blogs">
                Explore Archive
              </Button>
              <Button
                variant="primary"
                size="md"
                to={isAuthenticated ? "/dashboard/blogs/create" : "/register"}
              >
                {isAuthenticated ? "Write a Story" : "Create Account"}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HomePage;
