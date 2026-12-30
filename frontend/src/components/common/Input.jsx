import { useId, useState } from "react";

function Input({
  id,
  label,
  type = "text",
  error,
  hint,
  required = false,
  disabled = false,
  showPasswordToggle = false,
  className = "",
  ...rest
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const feedbackId = error
    ? `${inputId}-error`
    : hint
      ? `${inputId}-hint`
      : undefined;
  const [showPassword, setShowPassword] = useState(false);
  const inputType =
    type === "password" && showPasswordToggle && showPassword ? "text" : type;

  const inputClasses = [
    "form-input",
    error ? "has-error" : "",
    showPasswordToggle && type === "password" ? "has-trailing" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="form-field">
      {label && (
        <label htmlFor={inputId} className="form-label">
          {label}
          {required && <span className="form-required">*</span>}
        </label>
      )}
      <div className="input-wrapper">
        <input
          id={inputId}
          type={inputType}
          className={inputClasses}
          required={required}
          disabled={disabled}
          aria-required={required ? "true" : undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={feedbackId}
          {...rest}
        />
        {showPasswordToggle && type === "password" && (
          <button
            type="button"
            className="input-trailing-btn"
            disabled={disabled}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        )}
      </div>
      {error && (
        <span id={`${inputId}-error`} className="form-error" role="alert">
          {error}
        </span>
      )}
      {!error && hint && (
        <span id={`${inputId}-hint`} className="form-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export default Input;
