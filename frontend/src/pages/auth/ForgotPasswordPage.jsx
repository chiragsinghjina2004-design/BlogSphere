import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { requestPasswordReset } from "../../services/authService";
import { focusFirstInvalidField } from "../../utils/a11y";
import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ForgotPasswordPage() {
  const { isAuthenticated, user, isAuthLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [apiError, setApiError] = useState("");
  const [resultState, setResultState] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthLoading && isAuthenticated && user) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin" : "/dashboard"}
        replace
      />
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError("Please enter a valid email address.");
      setApiError("");
      setResultState(null);
      focusFirstInvalidField(["forgot-email"]);
      return;
    }

    setEmailError("");
    setApiError("");
    setResultState(null);
    setIsSubmitting(true);

    try {
      const result = await requestPasswordReset({ email: trimmedEmail });
      setResultState(result);
    } catch (error) {
      setApiError(
        error.message ||
          "Unable to process password reset request right now. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <section className="auth-card">
          <h1 className="auth-title">Reset your password</h1>
          <p className="auth-subtitle">
            Enter your account email address to submit a password reset request.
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

            {resultState && (
              <div
                className={`notice-banner ${
                  resultState.emailConfigured
                    ? "notice-success"
                    : "notice-warning"
                }`}
                role="status"
              >
                <div className="notice-banner-text notice-banner-text--top">
                  <Icon
                    name={
                      resultState.emailConfigured
                        ? "checkCircle"
                        : "info"
                    }
                    size={18}
                    strokeWidth={2}
                  />
                  <div className="notice-banner-body">
                    <p className="notice-banner-lead">{resultState.message}</p>
                    {!resultState.emailConfigured && (
                      <p className="notice-banner-subtext">
                        No reset email was sent because an external SMTP/email
                        provider is not configured on this server. If you already
                        have a valid reset link, open{" "}
                        <Link to="/reset-password">Reset Password</Link>.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <Input
              id="forgot-email"
              label="Registered Email Address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError("");
                if (apiError) setApiError("");
              }}
              error={emailError}
              disabled={isSubmitting}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={isSubmitting}
              loading={isSubmitting}
              loadingText="Submitting Request..."
            >
              Request Password Reset
            </Button>
          </form>

          <p className="auth-footer-text">
            Remembered your password? <Link to="/login">Back to Log in</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
