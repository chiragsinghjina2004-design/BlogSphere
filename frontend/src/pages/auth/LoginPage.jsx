import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { focusFirstInvalidField } from "../../utils/a11y";
import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";

function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, isAuthenticated, user, isAuthLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const resetSuccessBanner = location.state?.passwordResetSuccess || "";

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

    const nextErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Please enter a valid email address.";
    }
    if (!password || password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    setErrors(nextErrors);
    setApiError("");
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField([
        nextErrors.email ? "login-email" : "",
        nextErrors.password ? "login-password" : "",
      ]);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login({
        email: trimmedEmail,
        password,
        rememberMe,
      });
      const destination =
        result.user?.role === "admin" ? "/admin" : "/dashboard";
      navigate(destination, { replace: true });
    } catch (error) {
      setApiError(
        error.message || "Unable to log in. Please check your credentials."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <section className="auth-card">
          <h1 className="auth-title">Welcome back</h1>
          <p className="auth-subtitle">
            Sign in to continue writing and managing your stories on BlogSphere.
          </p>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {resetSuccessBanner && (
              <div className="notice-banner notice-success" role="status">
                <span className="notice-banner-text">
                  <Icon name="checkCircle" size={18} strokeWidth={2} />
                  <span>{resetSuccessBanner}</span>
                </span>
              </div>
            )}

            {apiError && (
              <div className="notice-banner notice-warning" role="alert">
                <span className="notice-banner-text">
                  <Icon name="alertTriangle" size={18} strokeWidth={2} />
                  <span>{apiError}</span>
                </span>
              </div>
            )}

            <Input
              id="login-email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: "" }));
              }}
              error={errors.email}
              disabled={isSubmitting}
              required
            />

            <Input
              id="login-password"
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password)
                  setErrors((prev) => ({ ...prev, password: "" }));
              }}
              error={errors.password}
              showPasswordToggle
              disabled={isSubmitting}
              required
            />

            <div className="auth-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={isSubmitting}
                />
                <span>Remember me</span>
              </label>

              <Link to="/forgot-password" className="auth-link">
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              disabled={isSubmitting}
              loading={isSubmitting}
              loadingText="Logging in..."
            >
              Log in
            </Button>
          </form>

          <p className="auth-footer-text">
            Don&apos;t have an account?{" "}
            <Link to="/register">Create an account</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default LoginPage;
