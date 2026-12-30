import Icon from "./Icon";

function SearchBar({
  value,
  onChange,
  placeholder = "Search articles, topics, or authors...",
  onClear,
  ariaLabel = "Search",
}) {
  return (
    <div className="search-bar">
      <span className="search-bar-icon" aria-hidden="true">
        <Icon name="search" size={18} strokeWidth={2} />
      </span>
      <input
        type="search"
        className="search-bar-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
      {value && (
        <button
          type="button"
          className="search-clear-btn"
          onClick={() => (onClear ? onClear() : onChange(""))}
        >
          Clear
        </button>
      )}
    </div>
  );
}

export default SearchBar;
