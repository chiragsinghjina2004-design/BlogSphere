import { Component } from "react";
import Icon from "./Icon";

/**
 * Catches runtime and lazy-chunk loading errors per route so layout shells remain intact.
 * Uses full page reload rather than resetting a rejected React.lazy promise cache.
 */
class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
    this.handleReload = this.handleReload.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  handleReload() {
    if (typeof window !== "undefined" && window.location) {
      window.location.reload();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="editorial-section-page">
          <div className="container">
            <div className="empty-state" role="alert">
              <div className="empty-state-icon" aria-hidden="true">
                <Icon name="alertTriangle" size={22} strokeWidth={1.9} />
              </div>
              <h1 className="empty-state-title">Unable to display this page</h1>
              <p className="empty-state-message">
                A page module failed to load or encountered an unexpected error.
                Reload to fetch the latest version, or return to the homepage.
              </p>
              <div className="hero-cta-group">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={this.handleReload}
                >
                  Reload Page
                </button>
                <a href="/" className="btn btn-secondary">
                  Back to Home
                </a>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default RouteErrorBoundary;
