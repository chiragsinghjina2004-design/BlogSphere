import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { createBlog } from "../../services/blogService";
import PageHeader from "../../components/common/PageHeader";
import BlogForm from "../../components/dashboard/BlogForm";

function CreateBlogPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const submittingRef = useRef(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [serverSuccess, setServerSuccess] = useState("");

  async function handleCreateSubmit(payload) {
    if (submittingRef.current || isSubmitting) return;

    submittingRef.current = true;
    setServerError("");
    setServerSuccess("");
    setIsSubmitting(true);

    try {
      const result = await createBlog({
        title: payload.title,
        slug: payload.slug,
        excerpt: payload.excerpt,
        content: payload.content,
        coverImage: payload.coverImage,
        category: payload.category,
        tags: payload.tags,
        status: payload.status,
      });
      navigate("/dashboard/blogs", {
        replace: true,
        state: {
          statusMessage: result.message || "Blog saved successfully.",
        },
      });
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        logout();
        navigate("/login", {
          replace: true,
          state: { from: "/dashboard/blogs/create" },
        });
        return;
      }
      setServerError(error.message || "Failed to create blog.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="New Story"
        title="Create Blog"
        subtitle="Write a draft or publish a story to BlogSphere."
      />

      <BlogForm
        submitPrimaryLabel="Publish"
        onSubmitAction={handleCreateSubmit}
        isSubmitting={isSubmitting}
        serverError={serverError}
        serverSuccess={serverSuccess}
      />
    </div>
  );
}

export default CreateBlogPage;
