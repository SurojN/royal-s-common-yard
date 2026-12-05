"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

type SiteHeaderProps = {
  readonly businessName: string;
  readonly logo?: string | null;
};

const navigation = [
  { href: "/", label: "Home" },
  { href: "/posts", label: "Journal" },
  { href: "/availability", label: "Availability" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({ businessName, logo }: SiteHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <Link
        className="site-wordmark"
        href="/"
        aria-label={`${businessName} home`}
      >
        {logo ? (
          <Image
            src={logo}
            alt=""
            className="site-logo"
            width={150}
            height={40}
            unoptimized
          />
        ) : (
          <span className="wordmark-symbol" aria-hidden="true">
            {businessName.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <span>{businessName}</span>
      </Link>
      <nav className="site-nav" aria-label="Main navigation">
        {navigation.map(({ href, label }) => {
          const active =
            href === "/posts"
              ? pathname.startsWith("/posts")
              : pathname === href;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={active ? "site-nav-active" : undefined}
              href={href}
              key={href}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <Link className="header-cta" href="/availability">
        Plan your visit <span aria-hidden="true">↗</span>
      </Link>
    </header>
  );
}
