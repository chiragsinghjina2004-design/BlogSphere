import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  fetchCategories,
  fetchPublishedBlogs,
  fetchTags,
} from "../../services/blogService";
import BlogCard from "../../components/blog/BlogCard";
import CategoryList from "../../components/blog/CategoryList";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import {
  BlogGridSkeleton,
  SkeletonAnnouncement,
} from "../../components/common/Skeleton";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import SearchBar from "../../components/common/SearchBar";

const API_ITEMS_PER_PAGE = 9;
const ALLOWED_SORTS = ["newest", "popular", "mostViewed", "oldest"];

function BlogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get("search") || "";
  const urlCategory = searchParams.get("category") || "All";
  const urlTag = searchParams.get("tag") || "";
  const urlAuthor = searchParams.get("author") || "";
  const rawUrlSort = searchParams.get("sort") || "newest";
  const urlSort = ALLOWED_SORTS.includes(rawUrlSort) ? rawUrlSort : "newest";
  const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const urlPage = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [blogs, setBlogs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalBlogs: 0,
    limit: API_ITEMS_PER_PAGE,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [apiError, setApiError] = useState("");

  const requestCounterRef = useRef(0);

  // Sync local search box when user navigates via browser Back/Forward
  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  const updateUrlParams = useCallback(
    (overrides = {}, resetPage = false) => {
      const next = new URLSearchParams(searchParams);

      Object.entries(overrides).forEach(([key, value]) => {
        if (
          value === undefined ||
          value === null ||
          value === "" ||
          (key === "category" && value === "All") ||
          (key === "sort" && value === "newest") ||
          (key === "page" && Number(value) <= 1)
        ) {
          next.delete(key);
        } else {
          next.set(key, String(value));
        }
      });

      if (resetPage) {
        next.delete("page");
      }

      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  // Debounce search input before updating URL query params
  useEffect(() => {
    const trimmedInput = searchInput.trim();
    if (trimmedInput === urlSearch.trim()) return undefined;

    const timer = setTimeout(() => {
      updateUrlParams({ search: trimmedInput }, true);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, urlSearch, updateUrlParams]);

  // Load real categories and tags independently so filters work even when 0 blogs match
  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => {
        // Handled by main feed error state if API is unreachable
      });

    fetchTags()
      .then((items) => {
        if (active) setAvailableTags(items);
      })
      .catch(() => {
        if (active) setAvailableTags([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadBlogs = useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    const controller = new AbortController();

    setIsLoading(true);
    setApiError("");

    try {
      const result = await fetchPublishedBlogs({
        search: urlSearch,
        category: urlCategory,
        tag: urlTag,
        author: urlAuthor,
        sort: urlSort,
        page: urlPage,
        limit: API_ITEMS_PER_PAGE,
        signal: controller.signal,
      });

      if (requestId !== requestCounterRef.current) return;

      setBlogs(result.blogs);
      if (Array.isArray(result.categories) && result.categories.length > 0) {
        setCategories(result.categories);
      }
      setPagination(result.pagination);
      setHasLoadedOnce(true);
    } catch (error) {
      if (error.name === "AbortError") return;
      if (requestId !== requestCounterRef.current) return;

      setApiError(
        error.message || "Unable to load published stories from the server."
      );
      setBlogs([]);
      setPagination({
        currentPage: 1,
        totalPages: 0,
        totalBlogs: 0,
        limit: API_ITEMS_PER_PAGE,
        hasNextPage: false,
        hasPrevPage: false,
      });
    } finally {
      if (requestId === requestCounterRef.current) {
        setIsLoading(false);
      }
    }

    return () => controller.abort();
  }, [urlSearch, urlCategory, urlTag, urlAuthor, urlSort, urlPage]);

  useEffect(() => {
    const cleanupPromise = loadBlogs();
    return () => {
      if (cleanupPromise && typeof cleanupPromise.then === "function") {
        cleanupPromise.then((abortFn) => {
          if (typeof abortFn === "function") abortFn();
        });
      }
    };
  }, [loadBlogs]);

  const categoryCounts = useMemo(() => {
    const counts = {};
    categories.forEach((cat) => {
      if (typeof cat.blogCount === "number") {
        counts[cat.name] = cat.blogCount;
      }
    });
    return counts;
  }, [categories]);

  const tagOptions = useMemo(() => {
    const merged = new Set(availableTags);
    if (urlTag) merged.add(urlTag);
    return Array.from(merged).sort((a, b) => a.localeCompare(b));
  }, [availableTags, urlTag]);

  const hasActiveFilters = Boolean(
    urlSearch || urlCategory !== "All" || urlTag || urlAuthor
  );

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmedInput = searchInput.trim();
    if (trimmedInput !== urlSearch.trim()) {
      updateUrlParams({ search: trimmedInput }, true);
    }
  }

  function handleResetFilters() {
    setSearchInput("");
    setSearchParams({});
  }

  return (
    <div className="blogs-page">
      <div className="container">
        <PageHeader
          eyebrow="Explore Stories"
          title="All Published Blogs"
          subtitle="Search, filter by topic, sort, and browse articles across BlogSphere."
          actions={
            <Button variant="secondary" size="sm" onClick={loadBlogs}>
              Refresh Feed
            </Button>
          }
        />

        {apiError && (
          <div
            className="notice-banner notice-warning blogs-error-banner"
            role="alert"
          >
            <span className="notice-banner-text">
              <Icon name="alertTriangle" size={18} strokeWidth={2} />
              <span>{apiError}</span>
            </span>
            <div className="table-actions">
              <Button variant="secondary" size="sm" onClick={loadBlogs}>
                Retry
              </Button>
              {hasActiveFilters && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleResetFilters}
                >
                  Reset Filters
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="blogs-toolbar">
          <div className="blogs-toolbar-top">
            <form
              role="search"
              className="blogs-search-wrap"
              onSubmit={handleSearchSubmit}
            >
              <SearchBar
                value={searchInput}
                onChange={(val) => setSearchInput(val)}
                onClear={() => {
                  setSearchInput("");
                  updateUrlParams({ search: "" }, true);
                }}
                placeholder="Search blogs..."
                ariaLabel="Search published blogs"
              />
            </form>

            <div className="blogs-sort-wrap">
              <div className="blogs-filter-item">
                <label htmlFor="blog-tag" className="blogs-sort-label">
                  Tag
                </label>
                <select
                  id="blog-tag"
                  className="form-select blogs-select"
                  value={urlTag}
                  onChange={(e) =>
                    updateUrlParams({ tag: e.target.value }, true)
                  }
                >
                  <option value="">All tags</option>
                  {tagOptions.map((tag) => (
                    <option key={tag} value={tag}>
                      #{tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="blogs-filter-item">
                <label htmlFor="blog-sort" className="blogs-sort-label">
                  Sort by
                </label>
                <select
                  id="blog-sort"
                  className="form-select blogs-select"
                  value={urlSort}
                  onChange={(e) =>
                    updateUrlParams({ sort: e.target.value }, true)
                  }
                >
                  <option value="newest">Newest</option>
                  <option value="popular">Popular</option>
                  <option value="mostViewed">Most Viewed</option>
                  <option value="oldest">Oldest</option>
                </select>
              </div>
            </div>
          </div>

          <CategoryList
            categories={categories}
            selectedCategory={urlCategory}
            onSelectCategory={(catName) =>
              updateUrlParams({ category: catName }, true)
            }
            counts={categoryCounts}
          />

          {hasActiveFilters && (
            <div className="blogs-active-filters">
              {urlTag && (
                <button
                  type="button"
                  className="category-chip active"
                  aria-label={`Clear tag filter #${urlTag}`}
                  onClick={() => updateUrlParams({ tag: "" }, true)}
                >
                  <span>Tag: #{urlTag} &times;</span>
                </button>
              )}
              {urlAuthor && (
                <button
                  type="button"
                  className="category-chip active"
                  aria-label="Clear author filter"
                  onClick={() => updateUrlParams({ author: "" }, true)}
                >
                  <span>Author filter &times;</span>
                </button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
              >
                Clear all filters
              </Button>
            </div>
          )}
        </div>

        <p className="blogs-results-meta" aria-live="polite">
          {isLoading && blogs.length === 0 && !hasLoadedOnce
            ? "Loading published stories..."
            : isLoading
              ? "Updating stories..."
              : apiError && blogs.length === 0
                ? "Unable to load published stories."
                : (
                  <>
                    Showing {blogs.length} of {pagination.totalBlogs}{" "}
                    {pagination.totalBlogs === 1 ? "article" : "articles"}
                    {urlCategory !== "All" ? ` in ${urlCategory}` : ""}
                    {pagination.totalPages > 0
                      ? ` · Page ${pagination.currentPage} of ${pagination.totalPages}`
                      : ""}
                  </>
                )}
        </p>

        <div
          className={isLoading && blogs.length > 0 ? "is-refreshing" : undefined}
          aria-busy={isLoading ? "true" : undefined}
        >
          {isLoading && blogs.length === 0 ? (
            <BlogGridSkeleton
              count={API_ITEMS_PER_PAGE}
              label="Loading published stories..."
            />
          ) : apiError && blogs.length === 0 ? null : blogs.length === 0 ? (
            <EmptyState
              title={
                hasActiveFilters
                  ? "No matching articles found"
                  : "No published articles yet"
              }
              message={
                hasActiveFilters
                  ? "Try adjusting your search keywords, category, or sorting filters."
                  : "Published stories from BlogSphere authors will appear here."
              }
              action={
                hasActiveFilters ? (
                  <Button variant="primary" onClick={handleResetFilters}>
                    Reset Filters
                  </Button>
                ) : (
                  <Button variant="primary" to="/dashboard/blogs/create">
                    Write a Story
                  </Button>
                )
              }
            />
          ) : (
            <>
              {isLoading && (
                <SkeletonAnnouncement label="Updating published stories..." />
              )}
              <div className="blog-grid">
                {blogs.map((blog) => (
                  <BlogCard key={blog.id} blog={blog} />
                ))}
              </div>

              <Pagination
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                hasPrevPage={pagination.hasPrevPage}
                hasNextPage={pagination.hasNextPage}
                onPageChange={(page) => updateUrlParams({ page })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default BlogsPage;
