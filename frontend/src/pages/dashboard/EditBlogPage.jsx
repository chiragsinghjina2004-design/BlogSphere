import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { fetchMyBlogById, updateBlog } from "../../services/blogService";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import { FormPanelSkeleton } from "../../components/common/Skeleton";
import PageHeader from "../../components/common/PageHeader";
import BlogForm from "../../components/dashboard/BlogForm";

function EditBlogPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const submittingRef = useRef(false);

  const [initialValues, setInitialValues] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [serverSuccess, setServerSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadBlog() {
      setIsLoading(true);
      setLoadError("");
      try {
        const apiBlog = await fetchMyBlogById(id);
        if (!active) return;
        if (apiBlog) {
          setInitialValues({
            title: apiBlog.title,
            slug: apiBlog.slug,
            excerpt: apiBlog.excerpt,
            coverImageUrl: apiBlog.rawCoverImage ?? "",
            category: apiBlog.categoryId || "",
            tags: (apiBlog.tags || []).join(", "),
            content: apiBlog.content || "",
          });
        }
      } catch (error) {
        if (!active) return;
        if (error.status === 401 || error.status === 403) {
          logout();
          navigate("/login", {
            replace: true,
            state: { from: `/dashboard/blogs/edit/${id}` },
          });
          return;
        }
        setLoadError(error.message || "Could not load blog for editing.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadBlog();
    return () => {
      active = false;
    };
  }, [id, logout, navigate]);

  async function handleUpdateSubmit(payload) {
    if (submittingRef.current || isSubmitting) return;

    submittingRef.current = true;
    setServerError("");
    setServerSuccess("");
    setIsSubmitting(true);

    try {
      const result = await updateBlog(id, {
        title: payload.title,
        slug: payload.slug,
        excerpt: payload.excerpt,
        content: payload.content,
        coverImage: payload.coverImage,
        category: payload.category,
        tags: payload.tags,
        status: payload.status,
      });
      if (result.blog) {
        setInitialValues({
          title: result.blog.title,
          slug: result.blog.slug,
          excerpt: result.blog.excerpt,
          coverImageUrl: result.blog.rawCoverImage ?? "",
          category: result.blog.categoryId || payload.category || "",
          tags: (result.blog.tags || []).join(", "),
          content: result.blog.content || payload.content || "",
        });
      }
      setServerSuccess(result.message || "Blog updated successfully.");
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        logout();
        navigate("/login", {
          replace: true,
          state: { from: `/dashboard/blogs/edit/${id}` },
        });
        return;
      }
      setServerError(error.message || "Failed to update blog.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (isLoading && !initialValues) {
    return (
      <div>
        <PageHeader
          eyebrow="Edit Story"
          title="Edit Blog"
          subtitle="Loading your story details..."
          actions={
            <Button variant="secondary" size="sm" to="/dashboard/blogs">
              Back to My Blogs
            </Button>
          }
        />
        <FormPanelSkeleton rows={6} label="Loading blog editor..." />
      </div>
    );
  }

  if (loadError || !initialValues) {
    return (
      <div>
        <PageHeader
          eyebrow="Edit Story"
          title="Edit Blog"
          subtitle="We could not open this story for editing."
          actions={
            <Button variant="secondary" size="sm" to="/dashboard/blogs">
              Back to My Blogs
            </Button>
          }
        />
        <EmptyState
          title="Blog not found"
          message={
            loadError ||
            "The requested blog could not be located for editing."
          }
          action={
            <Button variant="primary" to="/dashboard/blogs">
              Back to My Blogs
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Edit Story"
        title="Edit Blog"
        subtitle={`Editing "${initialValues.title}".`}
        actions={
          <Button variant="secondary" size="sm" to="/dashboard/blogs">
            Back to My Blogs
          </Button>
        }
      />

      <BlogForm
        initialValues={initialValues}
        submitPrimaryLabel="Update & Publish"
        onSubmitAction={handleUpdateSubmit}
        isSubmitting={isSubmitting}
        serverError={serverError}
        serverSuccess={serverSuccess}
      />
    </div>
  );
}

export default EditBlogPage;
