import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { confirmPasswordReset } from "../../services/authService";
import { focusFirstInvalidField } from "../../utils/a11y";
import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user, isAuthLoading } = useAuth();

  const resetToken = (searchParams.get("token") || "").trim();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = window.setTimeout(() => {
      navigate("/login", {
        replace: true,
        state: { passwordResetSuccess: successMessage },
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [successMessage, navigate]);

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
    if (isSubmitting || successMessage) return;

    const nextErrors = {};
    if (!resetToken) {
      setApiError(
        "Password reset token is missing from the URL. Please open the full reset link or request a new reset."
      );
      return;
    }

    if (!newPassword || newPassword.length < 8 || newPassword.length > 128) {
      nextErrors.newPassword =
        "New password must be between 8 and 128 characters.";
    } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      nextErrors.newPassword =
        "New password must contain at least one letter and one number.";
    }

    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    setApiError("");
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField([
        nextErrors.newPassword ? "reset-new-password" : "",
        nextErrors.confirmPassword ? "reset-confirm-password" : "",
      ]);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await confirmPasswordReset({
        token: resetToken,
        newPassword,
      });
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(
        result.message || "Password has been reset successfully."
      );
    } catch (error) {
      setApiError(
        error.message ||
          "Password reset token is invalid or has expired."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <section className="auth-card">
          <h1 className="auth-title">Set a new password</h1>
          <p className="auth-subtitle">
            Choose a strong password with at least 8 characters including letters
            and numbers.
          </p>

          {!resetToken && (
            <div
              className="notice-banner notice-warning auth-notice--spaced"
              role="alert"
            >
              <span className="notice-banner-text">
                <Icon name="alertTriangle" size={18} strokeWidth={2} />
                <span>
                  No reset token was found in this URL. Please{" "}
                  <Link to="/forgot-password">request a new password reset</Link>{" "}
                  or open a valid reset link.
                </span>
              </span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {apiError && (
              <div className="notice-banner notice-warning" role="alert">
                <div className="notice-banner-text notice-banner-text--top">
                  <Icon name="alertTriangle" size={18} strokeWidth={2} />
                  <div className="notice-banner-body">
                    <p className="notice-banner-lead">{apiError}</p>
                    <p className="notice-banner-subtext">
                      Need a fresh token?{" "}
                      <Link to="/forgot-password">Request another reset</Link>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {successMessage && (
              <div className="notice-banner notice-success" role="status">
                <span className="notice-banner-text">
                  <Icon name="checkCircle" size={18} strokeWidth={2} />
                  <span>
                    {successMessage} Redirecting you to <Link to="/login">Login</Link>...
                  </span>
                </span>
              </div>
            )}

            <Input
              id="reset-new-password"
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters (letter + number)"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (errors.newPassword) {
                  setErrors((prev) => ({ ...prev, newPassword: "" }));
                }
                if (apiError) setApiError("");
              }}
              error={errors.newPassword}
              showPasswordToggle
              disabled={!resetToken || isSubmitting || Boolean(successMessage)}
              required
            />

            <Input
              id="reset-confirm-password"
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: "" }));
                }
                if (apiError) setApiError("");
              }}
              error={errors.confirmPassword}
              showPasswordToggle
              disabled={!resetToken || isSubmitting || Boolean(successMessage)}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={!resetToken || isSubmitting || Boolean(successMessage)}
              loading={isSubmitting}
              loadingText="Resetting Password..."
            >
              Reset Password
            </Button>
          </form>

          <p className="auth-footer-text">
            Back to <Link to="/login">Log in</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default ResetPasswordPage;
