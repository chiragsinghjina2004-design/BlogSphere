import Icon from "./Icon";

function EmptyState({ title, message, action, icon }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon" aria-hidden="true">
        {typeof icon === "string" ? (
          <Icon name={icon} size={22} strokeWidth={1.9} />
        ) : icon !== undefined ? (
          icon
        ) : (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="9" y1="15" x2="15" y2="15" />
          </svg>
        )}
      </div>
      <h3 className="empty-state-title">{title}</h3>
      {message && <p className="empty-state-message">{message}</p>}
      {action && <div>{action}</div>}
    </div>
  );
}

export default EmptyState;
