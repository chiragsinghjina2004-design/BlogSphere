import { Link } from "react-router-dom";

function Button({
  children,
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  loadingText,
  disabled = false,
  to,
  type = "button",
  className = "",
  onClick,
  ...rest
}) {
  const isDisabled = Boolean(disabled || loading);
  const classes = [
    "btn",
    `btn-${variant}`,
    `btn-${size}`,
    fullWidth ? "btn-full" : "",
    loading ? "btn-loading" : "",
    isDisabled && to ? "is-disabled" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {loading && <span className="btn-spinner" aria-hidden="true" />}
      {loading && loadingText !== undefined ? <span>{loadingText}</span> : children}
    </>
  );

  if (to) {
    const handleLinkClick = (event) => {
      if (isDisabled) {
        event.preventDefault();
        return;
      }
      if (onClick) {
        onClick(event);
      }
    };

    return (
      <Link
        to={to}
        className={classes}
        aria-disabled={isDisabled ? "true" : undefined}
        aria-busy={loading ? "true" : undefined}
        onClick={onClick || isDisabled ? handleLinkClick : undefined}
        {...rest}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={isDisabled}
      aria-busy={loading ? "true" : undefined}
      onClick={onClick}
      {...rest}
    >
      {content}
    </button>
  );
}

export default Button;
