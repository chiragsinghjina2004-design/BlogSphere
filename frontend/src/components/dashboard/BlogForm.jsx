import { useCallback, useEffect, useRef, useState } from "react";
import { fetchCategories } from "../../services/blogService";
import { isValidHttpUrl, slugify } from "../../utils/formatters";
import { focusFirstInvalidField } from "../../utils/a11y";
import Button from "../common/Button";
import Icon from "../common/Icon";
import Input from "../common/Input";
import Textarea from "../common/Textarea";

function BlogForm({
  initialValues = null,
  submitPrimaryLabel = "Publish",
  onSubmitAction,
  isSubmitting = false,
  serverError = "",
  serverSuccess = "",
}) {
  const [title, setTitle] = useState(initialValues?.title || "");
  const [slug, setSlug] = useState(initialValues?.slug || "");
  const [slugEdited, setSlugEdited] = useState(Boolean(initialValues?.slug));
  const [excerpt, setExcerpt] = useState(initialValues?.excerpt || "");
  const [coverImageUrl, setCoverImageUrl] = useState(
    initialValues?.coverImageUrl || ""
  );
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [category, setCategory] = useState(initialValues?.category || "");
  const [tags, setTags] = useState(initialValues?.tags || "");
  const [content, setContent] = useState(initialValues?.content || "");
  const [errors, setErrors] = useState({});
  const [localFeedback, setLocalFeedback] = useState("");
  const [coverPreviewError, setCoverPreviewError] = useState(false);
  const submitLockRef = useRef(false);

  const trimmedCoverUrl = coverImageUrl.trim();
  const titleLength = title.trim().length;
  const excerptLength = excerpt.trim().length;
  const hasValidCoverPreviewUrl = Boolean(
    trimmedCoverUrl &&
      trimmedCoverUrl.length <= 1000 &&
      isValidHttpUrl(trimmedCoverUrl)
  );

  useEffect(() => {
    setCoverPreviewError(false);
  }, [trimmedCoverUrl]);

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError("");
    try {
      const items = await fetchCategories();
      setCategories(items);
      setCategory((prev) => {
        if (prev && items.some((cat) => cat.id === prev)) {
          return prev;
        }
        if (
          initialValues?.category &&
          items.some((cat) => cat.id === initialValues.category)
        ) {
          return initialValues.category;
        }
        return items.length > 0 ? items[0].id : "";
      });
    } catch (error) {
      setCategories([]);
      setCategory("");
      setCategoriesError(
        error.message || "Unable to load categories from the server."
      );
    } finally {
      setCategoriesLoading(false);
    }
  }, [initialValues?.category]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function handleTitleChange(e) {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    if (errors.title) {
      setErrors((prev) => ({ ...prev, title: "" }));
    }
    if (!slugEdited) {
      setSlug(slugify(nextTitle));
      if (errors.slug) {
        setErrors((prev) => ({ ...prev, slug: "" }));
      }
    }
  }

  function handleSlugChange(e) {
    setSlugEdited(true);
    setSlug(slugify(e.target.value));
    if (errors.slug) {
      setErrors((prev) => ({ ...prev, slug: "" }));
    }
  }

  function handleCategoryChange(e) {
    setCategory(e.target.value);
    if (errors.category) {
      setErrors((prev) => ({ ...prev, category: "" }));
    }
  }

  function validateForm() {
    const nextErrors = {};
    const trimmedTitle = title.trim();
    const trimmedSlug = slug.trim();
    const trimmedExcerpt = excerpt.trim();
    const trimmedCoverImageUrl = coverImageUrl.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle || trimmedTitle.length < 5) {
      nextErrors.title = "Please enter a blog title (at least 5 characters).";
    } else if (trimmedTitle.length > 180) {
      nextErrors.title = "Blog title cannot exceed 180 characters.";
    }
    if (!trimmedSlug) {
      nextErrors.slug = "Please provide a URL slug.";
    } else if (trimmedSlug.length > 200) {
      nextErrors.slug = "URL slug cannot exceed 200 characters.";
    }
    if (categoriesLoading) {
      nextErrors.category = "Please wait for categories to finish loading.";
    } else if (categoriesError) {
      nextErrors.category =
        "Categories could not be loaded. Please retry loading categories.";
    } else if (categories.length === 0) {
      nextErrors.category =
        "No categories exist in the database yet. Ask an admin to create one first.";
    } else if (!category || !categories.some((cat) => cat.id === category)) {
      nextErrors.category = "Please select a valid category.";
    }
    if (!trimmedExcerpt || trimmedExcerpt.length < 15) {
      nextErrors.excerpt =
        "Please enter a short description (at least 15 characters).";
    } else if (trimmedExcerpt.length > 400) {
      nextErrors.excerpt =
        "Short description cannot exceed 400 characters.";
    }
    if (trimmedCoverImageUrl.length > 1000) {
      nextErrors.coverImageUrl =
        "Cover image URL cannot exceed 1000 characters.";
    } else if (trimmedCoverImageUrl && !isValidHttpUrl(trimmedCoverImageUrl)) {
      nextErrors.coverImageUrl =
        "Cover image URL must be a valid HTTP or HTTPS URL.";
    }
    if (!trimmedContent || trimmedContent.length < 30) {
      nextErrors.content =
        "Please write at least 30 characters of story content.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField([
        nextErrors.title ? "blog-title" : "",
        nextErrors.slug ? "blog-slug" : "",
        nextErrors.category ? "blog-category" : "",
        nextErrors.excerpt ? "blog-excerpt" : "",
        nextErrors.coverImageUrl ? "blog-cover" : "",
        nextErrors.content ? "blog-content" : "",
      ]);
      return false;
    }
    return true;
  }

  async function handleAction(targetStatus) {
    if (isSubmitting || submitLockRef.current) return;
    setLocalFeedback("");
    if (!validateForm()) return;

    const payload = {
      title: title.trim(),
      slug: slug.trim(),
      excerpt: excerpt.trim(),
      coverImage: coverImageUrl.trim(),
      coverImageUrl: coverImageUrl.trim(),
      category,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      content: content.trim(),
      status: targetStatus,
    };

    if (onSubmitAction) {
      submitLockRef.current = true;
      try {
        await onSubmitAction(payload);
      } finally {
        submitLockRef.current = false;
      }
    }
  }

  const displayedSuccess = serverSuccess || localFeedback;
  const isCategoryDisabled =
    isSubmitting ||
    categoriesLoading ||
    Boolean(categoriesError) ||
    categories.length === 0;

  return (
    <form
      className="dashboard-panel"
      onSubmit={(e) => {
        e.preventDefault();
        handleAction("published");
      }}
      noValidate
    >
      <div className="form-stack">
        {serverError && (
          <div className="notice-banner notice-warning" role="alert">
            <span>{serverError}</span>
          </div>
        )}

        {displayedSuccess && (
          <div className="notice-banner notice-success" role="status">
            <span>{displayedSuccess}</span>
          </div>
        )}

        <div className="editor-field-block">
          <Input
            id="blog-title"
            label="Blog Title"
            placeholder="e.g., Designing Calm Interfaces for Long-Form Reading"
            value={title}
            onChange={handleTitleChange}
            error={errors.title}
            required
          />
          <div className="editor-field-meta">
            {!errors.title ? (
              <span className="editor-field-hint">
                Aim for 5–180 characters.
              </span>
            ) : (
              <span />
            )}
            <span
              className={`editor-char-count${
                titleLength > 180 ? " is-over" : ""
              }`}
            >
              <span aria-hidden="true">{titleLength} / 180</span>
              <span className="sr-only">
                Title length: {titleLength} of 180 characters maximum
              </span>
            </span>
          </div>
          <span className="sr-only" aria-live="polite">
            {titleLength > 180
              ? `Title exceeds the 180 character limit (${titleLength} of 180).`
              : ""}
          </span>
        </div>

        <div className="form-grid-2">
          <Input
            id="blog-slug"
            label="URL Slug"
            placeholder="designing-calm-interfaces"
            value={slug}
            onChange={handleSlugChange}
            error={errors.slug}
            hint="Auto-generated from title; backend ensures final uniqueness."
            required
          />

          <div className="form-field">
            <label htmlFor="blog-category" className="form-label">
              Category<span className="form-required">*</span>
            </label>
            <select
              id="blog-category"
              className={`form-select${
                errors.category || categoriesError ? " has-error" : ""
              }`}
              value={isCategoryDisabled ? "" : category}
              onChange={handleCategoryChange}
              required
              disabled={isCategoryDisabled}
              aria-required="true"
              aria-invalid={errors.category || categoriesError ? "true" : undefined}
              aria-describedby={
                errors.category || categoriesError || categoriesLoading || categories.length === 0
                  ? "blog-category-feedback"
                  : undefined
              }
            >
              {categoriesLoading ? (
                <option value="">Loading categories...</option>
              ) : categoriesError ? (
                <option value="">Unable to load categories</option>
              ) : categories.length === 0 ? (
                <option value="">No categories available</option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))
              )}
            </select>

            {categoriesLoading && (
              <span id="blog-category-feedback" className="form-hint">
                Loading categories from MongoDB...
              </span>
            )}

            {!categoriesLoading && categoriesError && (
              <div id="blog-category-feedback" className="field-error-row">
                <span className="form-error" role="alert">
                  {categoriesError}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={loadCategories}
                >
                  Retry
                </Button>
              </div>
            )}

            {!categoriesLoading &&
              !categoriesError &&
              categories.length === 0 && (
                <span id="blog-category-feedback" className="form-hint">
                  No categories found in the database yet. Ask an admin to add a
                  category in Admin &rarr; Categories.
                </span>
              )}

            {errors.category && !categoriesError && (
              <span id="blog-category-feedback" className="form-error" role="alert">
                {errors.category}
              </span>
            )}
          </div>
        </div>

        <div className="editor-field-block">
          <Textarea
            id="blog-excerpt"
            label="Short Description"
            rows={3}
            placeholder="Summarize what readers will learn in 1–2 sentences..."
            value={excerpt}
            onChange={(e) => {
              setExcerpt(e.target.value);
              if (errors.excerpt) {
                setErrors((prev) => ({ ...prev, excerpt: "" }));
              }
            }}
            error={errors.excerpt}
            required
          />
          <div className="editor-field-meta">
            {!errors.excerpt ? (
              <span className="editor-field-hint">
                Summarize in 15–400 characters.
              </span>
            ) : (
              <span />
            )}
            <span
              className={`editor-char-count${
                excerptLength > 400 ? " is-over" : ""
              }`}
            >
              <span aria-hidden="true">{excerptLength} / 400</span>
              <span className="sr-only">
                Short description length: {excerptLength} of 400 characters maximum
              </span>
            </span>
          </div>
          <span className="sr-only" aria-live="polite">
            {excerptLength > 400
              ? `Short description exceeds the 400 character limit (${excerptLength} of 400).`
              : ""}
          </span>
        </div>

        <div className="form-grid-2">
          <Input
            id="blog-cover"
            label="Cover Image URL"
            type="url"
            autoComplete="url"
            placeholder="https://example.com/cover-image.jpg"
            value={coverImageUrl}
            onChange={(e) => {
              setCoverImageUrl(e.target.value);
              setCoverPreviewError(false);
              if (errors.coverImageUrl) {
                setErrors((prev) => ({ ...prev, coverImageUrl: "" }));
              }
            }}
            error={errors.coverImageUrl}
            hint="Optional HTTP/HTTPS image URL for story thumbnail."
          />

          <Input
            id="blog-tags"
            label="Tags"
            placeholder="React, Architecture, CSS"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            hint="Separate tags with commas."
          />
        </div>

        {hasValidCoverPreviewUrl && (
          <div className="editor-cover-preview">
            <div className="editor-cover-preview-header">
              <span className="editor-cover-preview-label">
                Cover Image Preview
              </span>
              <span className="editor-cover-preview-ratio">16:9</span>
            </div>
            {!coverPreviewError ? (
              <div className="editor-cover-frame">
                <img
                  src={trimmedCoverUrl}
                  alt="Cover image preview"
                  className="editor-cover-img"
                  onError={() => setCoverPreviewError(true)}
                />
              </div>
            ) : (
              <div className="editor-cover-preview-fallback" role="status">
                <Icon name="image" size={20} strokeWidth={1.75} />
                <span>
                  Preview could not be loaded from this URL. You can still save
                  or publish, or enter a different HTTP/HTTPS image link above.
                </span>
              </div>
            )}
          </div>
        )}

        <Textarea
          id="blog-content"
          label="Story Content"
          rows={12}
          placeholder="Write your story here..."
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (errors.content) {
              setErrors((prev) => ({ ...prev, content: "" }));
            }
          }}
          error={errors.content}
          required
        />

        <div className="form-actions-bar">
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            loading={isSubmitting}
            loadingText="Saving..."
            onClick={() => handleAction("draft")}
          >
            Save as Draft
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            loading={isSubmitting}
            loadingText="Submitting..."
          >
            {submitPrimaryLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default BlogForm;
