import Link from "next/link";
import { getBrandingSettings } from "@/lib/branding";
import { getCurrentYear } from "@/lib/date";
import { SiteHeader } from "@/components/site-header";

export default async function HomePage() {
  const [brand, currentYear] = await Promise.all([
    getBrandingSettings(),
    getCurrentYear(),
  ]);
  const heroImage =
    brand.heroImage ||
    "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=2200&q=88";

  return (
    <main className="public-site">
      <SiteHeader businessName={brand.businessName} logo={brand.logo} />

      <section
        className="hero"
        style={{ backgroundImage: `url("${heroImage}")` }}
      >
        <div className="hero-shade" />
        <div className="hero-content">
          <p className="hero-kicker">
            <span /> {brand.tagline}
          </p>
          <h1>{brand.heroTitle}</h1>
          <p className="hero-copy">{brand.heroDescription}</p>
          <div className="hero-actions">
            <Link className="button button-light" href="/availability">
              See available dates <span aria-hidden="true">↗</span>
            </Link>
            <Link className="text-link" href="/contact">
              Get in touch <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <p className="hero-caption">
          A place to gather, celebrate, and stay awhile.
        </p>
        <span className="hero-index" aria-hidden="true">
          01 <i /> 03
        </span>
      </section>

      <section className="welcome-section">
        <div className="section-label">
          <span>01</span>
          <span>Welcome to {brand.businessName}</span>
        </div>
        <div className="welcome-copy">
          <h2>
            Make room for
            <br />
            <em>the good stuff.</em>
          </h2>
          <div>
            <p>{brand.aboutContent}</p>
            <Link className="underlined-link" href="/contact">
              A little more about us <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="visit-band">
        <div>
          <p className="eyebrow">A day well spent</p>
          <h2>
            Your next gathering
            <br />
            starts right here.
          </h2>
        </div>
        <Link className="button button-dark" href="/availability">
          Explore availability <span aria-hidden="true">↗</span>
        </Link>
      </section>

      <footer className="site-footer">
        <Link className="footer-wordmark" href="/">
          {brand.footerBusinessName}
        </Link>
        <p>{brand.tagline}</p>
        <nav aria-label="Footer navigation">
          <Link href="/posts">Journal</Link>
          <Link href="/availability">Availability</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <span className="copyright">
          © {currentYear} {brand.footerBusinessName}
        </span>
      </footer>
    </main>
  );
}
