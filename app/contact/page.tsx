import Link from "next/link";
import { getBrandingSettings } from "@/lib/branding";
import { getCurrentYear } from "@/lib/date";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Contact" };

export default async function ContactPage() {
  const [brand, currentYear] = await Promise.all([
    getBrandingSettings(),
    getCurrentYear(),
  ]);
  const whatsappUrl = brand.whatsappNumber
    ? `https://wa.me/${brand.whatsappNumber.replace(/\D/g, "")}`
    : null;

  return (
    <main className="public-page">
      <SiteHeader businessName={brand.businessName} logo={brand.logo} />
      <section className="public-page-heading">
        <p className="eyebrow">We&apos;d love to hear from you</p>
        <h1>Get in touch</h1>
        <p>Tell us what you have in mind and we&apos;ll help make it happen.</p>
      </section>
      <section className="contact-options">
        {whatsappUrl && (
          <a
            className="contact-option"
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
          >
            <span>WhatsApp</span>
            <strong>
              Start a conversation <i aria-hidden="true">↗</i>
            </strong>
          </a>
        )}
        {brand.contactPhone && (
          <a className="contact-option" href={`tel:${brand.contactPhone}`}>
            <span>Phone</span>
            <strong>
              {brand.contactPhone} <i aria-hidden="true">↗</i>
            </strong>
          </a>
        )}
        {brand.instagramUrl && (
          <a
            className="contact-option"
            href={brand.instagramUrl}
            target="_blank"
            rel="noreferrer"
          >
            <span>Instagram</span>
            <strong>
              Follow along <i aria-hidden="true">↗</i>
            </strong>
          </a>
        )}
        {brand.facebookUrl && (
          <a
            className="contact-option"
            href={brand.facebookUrl}
            target="_blank"
            rel="noreferrer"
          >
            <span>Facebook</span>
            <strong>
              Visit our page <i aria-hidden="true">↗</i>
            </strong>
          </a>
        )}
        {!whatsappUrl &&
          !brand.contactPhone &&
          !brand.instagramUrl &&
          !brand.facebookUrl && (
            <p className="empty-message">
              Contact details are being updated. Please check back soon.
            </p>
          )}
      </section>
      <footer className="site-footer">
        <Link className="footer-wordmark" href="/">
          {brand.footerBusinessName}
        </Link>
        <p>{brand.tagline}</p>
        <nav>
          <Link href="/posts">Journal</Link>
          <Link href="/availability">Availability</Link>
        </nav>
        <span className="copyright">
          © {currentYear} {brand.footerBusinessName}
        </span>
      </footer>
    </main>
  );
}
