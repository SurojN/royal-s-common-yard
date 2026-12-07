export const DEFAULT_BRANDING = {
  businessName: "Royal's Common Yard",
  logo: null,
  favicon: null,
  tagline: "A gathering place for life's good moments",
  heroTitle: "Make time for something extraordinary.",
  heroDescription:
    "Discover our space, explore what's happening and find your perfect time.",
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
  primaryColor: "#351923",
  secondaryColor: "#B87355",
  accentColor: "#D9B9B1",
  backgroundColor: "#F5F0EB",
  textColor: "#211B1C",
  headingFont: "playfair",
  bodyFont: "inter",
} as const;

export type BrandingSettings = typeof DEFAULT_BRANDING;
