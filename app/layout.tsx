import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Inter, Playfair_Display } from "next/font/google";
import { getBrandingSettings } from "@/lib/branding";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const fontFamilies = {
  playfair: "var(--font-playfair), Georgia, serif",
  georgia: "Georgia, 'Times New Roman', serif",
  inter: "var(--font-inter), Arial, sans-serif",
  arial: "Arial, sans-serif",
  system: "system-ui, sans-serif",
} as const;

function getFontFamily(font: string, fallback: string) {
  return (
    Object.entries(fontFamilies).find(([name]) => name === font)?.[1] ??
    fallback
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrandingSettings();
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: brand.browserPageTitle,
      template: `%s | ${brand.seoSiteName}`,
    },
    applicationName: brand.seoSiteName,
    description: brand.heroDescription,
    icons: { icon: brand.favicon || "/favicon.ico" },
    openGraph: {
      siteName: brand.seoSiteName,
      title: brand.browserPageTitle,
      description: brand.heroDescription,
      type: "website",
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const brand = await getBrandingSettings();
  const theme = {
    "--brand-primary": brand.primaryColor,
    "--brand-secondary": brand.secondaryColor,
    "--brand-accent": brand.accentColor,
    "--brand-background": brand.backgroundColor,
    "--brand-text": brand.textColor,
    "--font-heading": getFontFamily(brand.headingFont, fontFamilies.playfair),
    "--font-interface": getFontFamily(brand.bodyFont, fontFamilies.inter),
  } as CSSProperties;

  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable} h-full antialiased`}
      style={theme}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
