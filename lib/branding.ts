import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_BRANDING } from "@/lib/branding-defaults";
import { prisma } from "@/lib/db";

export const BRANDING_CACHE_TAG = "branding-settings";

export async function getBrandingSettings() {
  "use cache";
  cacheLife("max");
  cacheTag(BRANDING_CACHE_TAG);

  try {
    const settings = await prisma.websiteSettings.findUnique({
      where: { id: "main" },
    });
    if (!settings) return DEFAULT_BRANDING;

    return {
      ...DEFAULT_BRANDING,
      ...settings,
      otherSocialLinks: Array.isArray(settings.otherSocialLinks)
        ? settings.otherSocialLinks
        : DEFAULT_BRANDING.otherSocialLinks,
    };
  } catch {
    return DEFAULT_BRANDING;
  }
}
