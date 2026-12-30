import { useState } from "react";
import { submitContactMessage } from "../../services/contactService";
import { focusFirstInvalidField } from "../../utils/a11y";
import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";
import PageHeader from "../../components/common/PageHeader";
import Textarea from "../../components/common/Textarea";

function ContactPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState({
    type: "",
    message: "",
  });

  function handleChange(field) {
    return (e) => {
      setFormData((prev) => ({ ...prev, [field]: e.target.value }));
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: "" }));
      }
    };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {};
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedSubject = formData.subject.trim();
    const trimmedMessage = formData.message.trim();

    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.name = "Please enter your name (2–100 characters).";
    }
    if (
      !trimmedEmail ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
    ) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (
      !trimmedSubject ||
      trimmedSubject.length < 3 ||
      trimmedSubject.length > 180
    ) {
      nextErrors.subject = "Please enter a subject (3–180 characters).";
    }
    if (
      !trimmedMessage ||
      trimmedMessage.length < 10 ||
      trimmedMessage.length > 3000
    ) {
      nextErrors.message = "Please enter a message (10–3000 characters).";
    }

    setErrors(nextErrors);
    setSubmitStatus({ type: "", message: "" });
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField([
        nextErrors.name ? "contact-name" : "",
        nextErrors.email ? "contact-email" : "",
        nextErrors.subject ? "contact-subject" : "",
        nextErrors.message ? "contact-message" : "",
      ]);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitContactMessage({
        name: trimmedName,
        email: trimmedEmail,
        subject: trimmedSubject,
        message: trimmedMessage,
      });
      setSubmitStatus({
        type: "success",
        message: result.message,
      });
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (error) {
      setSubmitStatus({
        type: "error",
        message:
          error.message ||
          "Unable to send message right now. Please try again later.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="editorial-section-page">
      <div className="container">
        <PageHeader
          eyebrow="Get in Touch"
          title="Contact BlogSphere"
          subtitle="Have editorial feedback, partnership ideas, or support questions? Send us a note."
        />

        <div className="contact-grid">
          <section className="info-card">
            <h2 className="panel-title">Contact Information</h2>
            <p className="contact-info-intro">
              Our editorial and platform team reviews community inquiries Monday
              through Friday.
            </p>

            <div className="contact-info-list">
              <div className="contact-info-item">
                <span className="contact-info-icon" aria-hidden="true">
                  <Icon name="mail" size={18} strokeWidth={1.85} />
                </span>
                <div className="contact-info-body">
                  <p className="form-label">Editorial Desk</p>
                  <a
                    href="mailto:editorial@blogsphere.app"
                    className="contact-info-link"
                  >
                    editorial@blogsphere.app
                  </a>
                </div>
              </div>

              <div className="contact-info-item">
                <span className="contact-info-icon" aria-hidden="true">
                  <Icon name="mail" size={18} strokeWidth={1.85} />
                </span>
                <div className="contact-info-body">
                  <p className="form-label">Community Support</p>
                  <a
                    href="mailto:support@blogsphere.app"
                    className="contact-info-link"
                  >
                    support@blogsphere.app
                  </a>
                </div>
              </div>

              <div className="contact-info-item">
                <span className="contact-info-icon" aria-hidden="true">
                  <Icon name="compass" size={18} strokeWidth={1.85} />
                </span>
                <div className="contact-info-body">
                  <p className="form-label">Studio Location</p>
                  <p className="contact-info-text">
                    420 Editorial Way, Suite 300 &middot; Remote-First Team
                  </p>
                </div>
              </div>
            </div>
          </section>

          <form className="info-card" onSubmit={handleSubmit} noValidate>
            <h2 className="panel-title">Send a Message</h2>

            <div className="form-stack">
              {submitStatus.message && (
                <div
                  className={`notice-banner ${
                    submitStatus.type === "success"
                      ? "notice-success"
                      : "notice-warning"
                  }`}
                  role={submitStatus.type === "success" ? "status" : "alert"}
                >
                  <span className="notice-banner-text">
                    <Icon
                      name={
                        submitStatus.type === "success"
                          ? "checkCircle"
                          : "alertTriangle"
                      }
                      size={18}
                      strokeWidth={2}
                    />
                    <span>{submitStatus.message}</span>
                  </span>
                </div>
              )}

              <Input
                id="contact-name"
                label="Full Name"
                autoComplete="name"
                placeholder="Jane Doe"
                value={formData.name}
                onChange={handleChange("name")}
                error={errors.name}
                disabled={isSubmitting}
                required
              />

              <Input
                id="contact-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="jane@example.com"
                value={formData.email}
                onChange={handleChange("email")}
                error={errors.email}
                disabled={isSubmitting}
                required
              />

              <Input
                id="contact-subject"
                label="Subject"
                placeholder="Editorial inquiry or feedback"
                value={formData.subject}
                onChange={handleChange("subject")}
                error={errors.subject}
                hint="3–180 characters."
                disabled={isSubmitting}
                required
              />

              <Textarea
                id="contact-message"
                label="Message"
                rows={5}
                placeholder="Tell us how we can help..."
                value={formData.message}
                onChange={handleChange("message")}
                error={errors.message}
                hint="10–3000 characters."
                disabled={isSubmitting}
                required
              />

              <div className="contact-form-actions">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  loadingText="Sending..."
                >
                  Send Message
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default ContactPage;
