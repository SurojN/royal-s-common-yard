import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getBrandingSettings } from "@/lib/branding";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
