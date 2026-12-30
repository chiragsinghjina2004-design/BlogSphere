import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { focusFirstInvalidField } from "../../utils/a11y";
import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";

function RegisterPage() {
  const navigate = useNavigate();
  const { register, isAuthenticated, user, isAuthLoading } = useAuth();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthLoading && isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin" : "/dashboard"}
        replace
      />
    );
  }

  function updateField(field) {
    return (e) => {
      const value =
        e.target.type === "checkbox" ? e.target.checked : e.target.value;
      setFormData((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: "" }));
      }
    };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {};
    const trimmedName = formData.fullName.trim();
    const trimmedEmail = formData.email.trim();

    if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 80) {
      nextErrors.fullName = "Please enter your full name (2–80 characters).";
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (
      !formData.password ||
      formData.password.length < 8 ||
      formData.password.length > 128
    ) {
      nextErrors.password = "Password must be between 8 and 128 characters.";
    } else if (!/[A-Za-z]/.test(formData.password) || !/\d/.test(formData.password)) {
      nextErrors.password =
        "Password must contain at least one letter and one number.";
    }
    if (formData.confirmPassword !== formData.password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    if (!formData.acceptedTerms) {
      nextErrors.acceptedTerms =
        "Please accept the Terms and Conditions to continue.";
    }

    setErrors(nextErrors);
    setApiError("");
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField([
        nextErrors.fullName ? "reg-name" : "",
        nextErrors.email ? "reg-email" : "",
        nextErrors.password ? "reg-password" : "",
        nextErrors.confirmPassword ? "reg-confirm-password" : "",
        nextErrors.acceptedTerms ? "reg-terms" : "",
      ]);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await register({
        name: trimmedName,
        email: trimmedEmail,
        password: formData.password,
      });
      const destination =
        result.user?.role === "admin" ? "/admin" : "/dashboard";
      navigate(destination, { replace: true });
    } catch (error) {
      setApiError(
        error.message || "Unable to create account. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <section className="auth-card">
          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">
            Join BlogSphere to publish stories, bookmark reads, and engage with
            writers.
          </p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {apiError && (
              <div className="notice-banner notice-warning" role="alert">
                <span className="notice-banner-text">
                  <Icon name="alertTriangle" size={18} strokeWidth={2} />
                  <span>{apiError}</span>
                </span>
              </div>
            )}

            <Input
              id="reg-name"
              label="Full Name"
              autoComplete="name"
              placeholder="Jane Doe"
              value={formData.fullName}
              onChange={updateField("fullName")}
              error={errors.fullName}
              disabled={isSubmitting}
              required
            />

            <Input
              id="reg-email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={updateField("email")}
              error={errors.email}
              disabled={isSubmitting}
              required
            />

            <Input
              id="reg-password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters (letter + number)"
              hint="Use 8–128 characters with at least one letter and one number."
              value={formData.password}
              onChange={updateField("password")}
              error={errors.password}
              showPasswordToggle
              disabled={isSubmitting}
              required
            />

            <Input
              id="reg-confirm-password"
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={formData.confirmPassword}
              onChange={updateField("confirmPassword")}
              error={errors.confirmPassword}
              showPasswordToggle
              disabled={isSubmitting}
              required
            />

            <div className="form-field">
              <label htmlFor="reg-terms" className="checkbox-label">
                <input
                  id="reg-terms"
                  type="checkbox"
                  checked={formData.acceptedTerms}
                  onChange={updateField("acceptedTerms")}
                  disabled={isSubmitting}
                  required
                  aria-required="true"
                  aria-invalid={errors.acceptedTerms ? "true" : undefined}
                  aria-describedby={
                    errors.acceptedTerms ? "reg-terms-error" : undefined
                  }
                />
                <span>
                  I agree to the BlogSphere Terms of Service and Community
                  Guidelines.
                </span>
              </label>
              {errors.acceptedTerms && (
                <span id="reg-terms-error" className="form-error" role="alert">
                  {errors.acceptedTerms}
                </span>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={isSubmitting}
              loading={isSubmitting}
              loadingText="Creating account..."
            >
              Create Account
            </Button>
          </form>

          <p className="auth-footer-text">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default RegisterPage;
