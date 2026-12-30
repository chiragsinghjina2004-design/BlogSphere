import Button from "../../components/common/Button";
import Icon from "../../components/common/Icon";
import PageHeader from "../../components/common/PageHeader";

function AboutPage() {
  return (
    <div className="editorial-section-page">
      <div className="container">
        <PageHeader
          eyebrow="About BlogSphere"
          title="Built for Calm, Thoughtful Publishing"
          subtitle="BlogSphere exists to give writers and technical thinkers a distraction-free home for ideas worth revisiting."
          actions={
            <Button variant="primary" to="/blogs">
              Explore Stories
            </Button>
          }
        />

        <div className="about-narrative-grid">
          <section className="about-prose-card">
            <h2 className="about-prose-title">Our Purpose</h2>
            <p className="about-copy">
              Great ideas often get lost in noisy feeds optimized for quick
              reactions instead of depth. BlogSphere is designed around editorial
              clarity: clean typography, focused reading rooms, and tools that
              respect both the writer and the reader.
            </p>
            <p className="about-copy">
              Whether you are publishing a deep systems postmortem, a design
              case study, or a personal reflection, every story receives equal
              typographic care.
            </p>
          </section>

          <section className="about-prose-card">
            <h2 className="about-prose-title">Our Vision</h2>
            <p className="about-copy">
              We are building a full-stack community platform where readers
              discover durable knowledge, authors cultivate long-term
              readerships, and editors curate categories cleanly.
            </p>
            <p className="about-copy">
              Publish thoughtfully, organize topics cleanly, and engage with
              readers in a calm, distraction-free environment.
            </p>
          </section>
        </div>

        <section className="about-values-grid" aria-label="Platform principles">
          <article className="about-value-card">
            <div className="about-value-header">
              <span className="badge badge-primary">01 &middot; Clarity</span>
              <span className="about-value-icon" aria-hidden="true">
                <Icon name="compass" size={18} strokeWidth={1.85} />
              </span>
            </div>
            <h3 className="about-value-title">Reader-First Typography</h3>
            <p className="about-value-copy">
              Balanced line lengths, restrained color usage, and scannable
              summaries make long-form reading enjoyable on every device.
            </p>
          </article>

          <article className="about-value-card">
            <div className="about-value-header">
              <span className="badge badge-primary">02 &middot; Craft</span>
              <span className="about-value-icon" aria-hidden="true">
                <Icon name="pen" size={18} strokeWidth={1.85} />
              </span>
            </div>
            <h3 className="about-value-title">Focused Writing Flow</h3>
            <p className="about-value-copy">
              Draft management, clean slug generation, and structured category
              organization help authors move from outline to published story.
            </p>
          </article>

          <article className="about-value-card">
            <div className="about-value-header">
              <span className="badge badge-primary">03 &middot; Community</span>
              <span className="about-value-icon" aria-hidden="true">
                <Icon name="users" size={18} strokeWidth={1.85} />
              </span>
            </div>
            <h3 className="about-value-title">Meaningful Connection</h3>
            <p className="about-value-copy">
              Bookmarks, likes, and thoughtful discussions connect curious
              readers directly with authors across disciplines.
            </p>
          </article>
        </section>

        <section className="about-cta-band" aria-label="Explore or write">
          <div>
            <h2 className="about-cta-title">
              Ready to explore or share your next story?
            </h2>
            <p className="about-cta-copy">
              Browse community articles across curated categories or open your
              writer workspace to draft a new piece.
            </p>
          </div>
          <div className="cta-actions-group">
            <Button variant="secondary" size="md" to="/blogs">
              Browse Stories
            </Button>
            <Button variant="primary" size="md" to="/dashboard/blogs/create">
              Write a Story
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default AboutPage;
