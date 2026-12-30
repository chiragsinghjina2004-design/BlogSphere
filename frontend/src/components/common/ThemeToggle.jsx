import { useTheme } from "../../context/ThemeContext";
import Icon from "./Icon";

function ThemeToggle({ className = "" }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  const tooltip = isDark
    ? "Dark Mode — Switch to Light Mode"
    : "Light Mode — Switch to Dark Mode";

  return (
    <button
      type="button"
      className={`theme-toggle-btn ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={tooltip}
      data-theme-icon={isDark ? "moon" : "sun"}
    >
      <Icon name={isDark ? "moon" : "sun"} size={18} strokeWidth={2} />
    </button>
  );
}

export default ThemeToggle;
