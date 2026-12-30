import { useEffect, useState } from "react";
import { getUserInitials } from "../../utils/formatters";

const SIZE_CLASSES = {
  xs: "author-avatar-xs",
  sm: "author-avatar-sm",
  md: "author-avatar-md",
  lg: "author-avatar-lg",
};

function Avatar({ src = "", name = "", size = "md", className = "" }) {
  const [imgFailed, setImgFailed] = useState(false);
  const trimmedSrc = typeof src === "string" ? src.trim() : "";

  useEffect(() => {
    setImgFailed(false);
  }, [trimmedSrc]);

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const classes = [sizeClass, className].filter(Boolean).join(" ");

  if (trimmedSrc && !imgFailed) {
    return (
      <img
        src={trimmedSrc}
        alt={name || "User avatar"}
        className={classes}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <span
      className={`avatar-fallback ${classes}`}
      role="img"
      aria-label={name ? `${name} avatar` : "User avatar"}
    >
      {getUserInitials(name)}
    </span>
  );
}

export default Avatar;
