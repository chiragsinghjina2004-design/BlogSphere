import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

function Footer() {
  const { user, isAuthenticated, isAuthLoading } = useAuth();

  const isConfirmedUser = !isAuthLoading && isAuthenticated && Boolean(user);
  const isConfirmedAdmin = isConfirmedUser && user.role === "admin";

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="brand-logo">
              <span className="brand-mark" aria-hidden="true">
                B
              </span>
              <span>BlogSphere</span>
            </Link>
            <p className="footer-tagline">
              An editorial publishing space for thoughtful writing, practical
              engineering stories, and independent voices.
            </p>
          </div>

          <div>
            <h3 className="footer-heading">Platform</h3>
            <ul className="footer-links">
              <li>
                <Link to="/blogs">Explore Blogs</Link>
              </li>
              <li>
                <Link to="/about">About Us</Link>
              </li>
              <li>
                <Link to="/contact">Contact</Link>
              </li>
            </ul>
          </div>

          {isConfirmedUser ? (
            <div>
              <h3 className="footer-heading">Workspaces</h3>
              <ul className="footer-links">
                <li>
                  <Link to="/dashboard">Writer Dashboard</Link>
                </li>
                <li>
                  <Link to="/dashboard/blogs/create">Write a Story</Link>
                </li>
                <li>
                  <Link to="/dashboard/bookmarks">Saved Bookmarks</Link>
                </li>
                {isConfirmedAdmin && (
                  <li>
                    <Link to="/admin">Admin Console</Link>
                  </li>
                )}
              </ul>
            </div>
          ) : (
            <div>
              <h3 className="footer-heading">Discover</h3>
              <ul className="footer-links">
                <li>
                  <Link to="/blogs?sort=newest">Latest Stories</Link>
                </li>
                <li>
                  <Link to="/blogs?sort=popular">Popular Reads</Link>
                </li>
                <li>
                  <Link to="/register">Start Writing</Link>
                </li>
              </ul>
            </div>
          )}

          <div>
            <h3 className="footer-heading">Account</h3>
            <ul className="footer-links">
              {isAuthLoading ? null : isConfirmedUser ? (
                <>
                  <li>
                    <Link to="/dashboard/blogs">My Blogs</Link>
                  </li>
                  <li>
                    <Link to="/dashboard/profile">Profile Settings</Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login">Sign In</Link>
                  </li>
                  <li>
                    <Link to="/register">Create Account</Link>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; 2026 BlogSphere. All rights reserved.</span>
          <span>Built with React 18 &amp; Plain CSS</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
