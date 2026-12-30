function CategoryList({
  categories,
  selectedCategory = "All",
  onSelectCategory,
  includeAll = true,
  counts = {},
}) {
  const items = includeAll
    ? [{ id: "all", name: "All" }, ...categories]
    : categories;

  return (
    <div className="category-list" role="group" aria-label="Blog categories">
      {items.map((category) => {
        const isActive = selectedCategory === category.name;
        const count = counts[category.name];

        return (
          <button
            key={category.id}
            type="button"
            className={`category-chip ${isActive ? "active" : ""}`}
            onClick={() => onSelectCategory(category.name)}
            aria-pressed={isActive}
          >
            <span>{category.name}</span>
            {typeof count === "number" && (
              <span className="category-chip-count">{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default CategoryList;
