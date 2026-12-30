import { useId } from "react";

function Textarea({
  id,
  label,
  error,
  hint,
  required = false,
  rows = 4,
  className = "",
  ...rest
}) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const feedbackId = error
    ? `${textareaId}-error`
    : hint
      ? `${textareaId}-hint`
      : undefined;
  const textareaClasses = ["form-textarea", error ? "has-error" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="form-field">
      {label && (
        <label htmlFor={textareaId} className="form-label">
          {label}
          {required && <span className="form-required">*</span>}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        className={textareaClasses}
        required={required}
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={feedbackId}
        {...rest}
      />
      {error && (
        <span id={`${textareaId}-error`} className="form-error" role="alert">
          {error}
        </span>
      )}
      {!error && hint && (
        <span id={`${textareaId}-hint`} className="form-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export default Textarea;
