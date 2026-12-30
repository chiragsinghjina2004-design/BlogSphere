import Button from "../../components/common/Button";

function NotFoundPage() {
  return (
    <div className="not-found-page">
      <div className="container">
        <p className="not-found-code">404</p>
        <h1 className="page-header-title">Page Not Found</h1>
        <p
          className="page-header-subtitle"
          style={{ margin: "0.75rem auto 1.75rem" }}
        >
          The page you requested could not be found. It may have moved or the
          URL may be incorrect.
        </p>
        <div className="hero-cta-group">
          <Button variant="primary" to="/">
            Back to Home
          </Button>
          <Button variant="secondary" to="/blogs">
            Explore Blogs
          </Button>
        </div>
      </div>
    </div>
  );
}

export default NotFoundPage;
