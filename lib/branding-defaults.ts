export const DEFAULT_BRANDING = {
  businessName: "Royal's Common Yard",
  logo: null,
  favicon: null,
  tagline: "A gathering place for life's good moments",
  heroTitle: "A little more room for what matters",
  heroDescription:
    "An open-air setting for unhurried afternoons, meaningful celebrations, and time together.",
  heroImage: null,
  aboutContent:
    "Thoughtfully made for gatherings of every size, with fresh air, room to settle in, and the freedom to make the day your own.",
  footerBusinessName: "Royal's Common Yard",
  browserPageTitle: "Royal's Common Yard",
  seoSiteName: "Royal's Common Yard",
  contactPhone: null,
  whatsappNumber: null,
  instagramUrl: null,
  facebookUrl: null,
  otherSocialLinks: [],
  timezone: "Asia/Kathmandu",
} as const;

export type BrandingSettings = typeof DEFAULT_BRANDING;
