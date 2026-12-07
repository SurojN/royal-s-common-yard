import Link from "next/link";

type SiteFooterProps = {
  readonly businessName: string;
  readonly tagline: string;
  readonly year: number;
  readonly contactPhone?: string | null;
  readonly whatsappNumber?: string | null;
  readonly instagramUrl?: string | null;
  readonly facebookUrl?: string | null;
};

export function SiteFooter({
  businessName,
  tagline,
  year,
  contactPhone,
  whatsappNumber,
  instagramUrl,
  facebookUrl,
}: SiteFooterProps) {
  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber.replace(/\D/g, "")}`
    : null;

  return (
    <footer className="site-footer">
      <Link className="footer-wordmark" href="/">
        {businessName}
      </Link>
      <p>{tagline}</p>
      <nav aria-label="Footer navigation">
        <Link href="/posts">Journal</Link>
        <Link href="/availability">Availability</Link>
        <Link href="/contact">Contact</Link>
      </nav>
      <nav aria-label="Social media" className="footer-socials">
        {contactPhone && <a href={`tel:${contactPhone}`}>Phone</a>}
        {whatsappUrl && (
          <a href={whatsappUrl} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        )}
        {instagramUrl && (
          <a href={instagramUrl} target="_blank" rel="noreferrer">
            Instagram
          </a>
        )}
        {facebookUrl && (
          <a href={facebookUrl} target="_blank" rel="noreferrer">
            Facebook
          </a>
        )}
      </nav>
      <span className="copyright">
        © {year} {businessName}
      </span>
    </footer>
  );
}
