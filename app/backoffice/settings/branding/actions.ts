"use server";

import { UserRole } from "@prisma/client";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import { BRANDING_CACHE_TAG } from "@/lib/branding";
import { DEFAULT_BRANDING } from "@/lib/branding-defaults";
import { prisma } from "@/lib/db";

const imageUrl = z.union([
  z.url(),
  z.string().regex(/^\/(?!\/).*/),
  z.literal(""),
]);
const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const font = z.enum(["playfair", "georgia", "inter", "arial", "system"]);

const brandingSchema = z.object({
  businessName: z.string().trim().min(1).max(100),
  logo: imageUrl,
  favicon: imageUrl,
  tagline: z.string().trim().max(160),
  heroTitle: z.string().trim().min(1).max(160),
  heroDescription: z.string().trim().max(600),
  footerBusinessName: z.string().trim().min(1).max(100),
  browserPageTitle: z.string().trim().min(1).max(100),
  seoSiteName: z.string().trim().min(1).max(100),
  primaryColor: color,
  secondaryColor: color,
  accentColor: color,
  backgroundColor: color,
  textColor: color,
  headingFont: font,
  bodyFont: font,
  contactPhone: z.string().trim().max(40),
  whatsappNumber: z.string().trim().max(40),
  instagramUrl: z.union([z.url(), z.literal("")]),
  facebookUrl: z.union([z.url(), z.literal("")]),
});

export type BrandingActionState = {
  success: boolean;
  message: string;
};

export async function saveBrandingAction(
  _previousState: BrandingActionState,
  formData: FormData,
): Promise<BrandingActionState> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== UserRole.ADMIN) {
    return {
      success: false,
      message: "You are not authorized to change branding.",
    };
  }

  const parsed = brandingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { success: false, message: "Check the fields and try again." };
  }

  const values = parsed.data;
  const previous = await prisma.websiteSettings.findUnique({
    where: { id: "main" },
  });
  const previousBusinessName =
    previous?.businessName ?? DEFAULT_BRANDING.businessName;
  const newBusinessName = values.businessName;
  const resolvedLabel = (
    previousValue: string | undefined,
    defaultValue: string,
    submittedValue: string,
  ) => {
    const existingValue = previousValue ?? defaultValue;
    const wasIndependent =
      existingValue !== previousBusinessName && existingValue !== defaultValue;
    const wasChangedExplicitly =
      submittedValue !== existingValue && submittedValue !== newBusinessName;
    return wasIndependent || wasChangedExplicitly
      ? submittedValue
      : newBusinessName;
  };

  await prisma.websiteSettings.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      ...values,
      logo: values.logo || null,
      favicon: values.favicon || null,
      contactPhone: values.contactPhone || null,
      whatsappNumber: values.whatsappNumber || null,
      instagramUrl: values.instagramUrl || null,
      facebookUrl: values.facebookUrl || null,
      footerBusinessName: resolvedLabel(
        previous?.footerBusinessName,
        DEFAULT_BRANDING.footerBusinessName,
        values.footerBusinessName,
      ),
      browserPageTitle: resolvedLabel(
        previous?.browserPageTitle,
        DEFAULT_BRANDING.browserPageTitle,
        values.browserPageTitle,
      ),
      seoSiteName: resolvedLabel(
        previous?.seoSiteName,
        DEFAULT_BRANDING.seoSiteName,
        values.seoSiteName,
      ),
    },
    update: {
      ...values,
      logo: values.logo || null,
      favicon: values.favicon || null,
      contactPhone: values.contactPhone || null,
      whatsappNumber: values.whatsappNumber || null,
      instagramUrl: values.instagramUrl || null,
      facebookUrl: values.facebookUrl || null,
      footerBusinessName: resolvedLabel(
        previous?.footerBusinessName,
        DEFAULT_BRANDING.footerBusinessName,
        values.footerBusinessName,
      ),
      browserPageTitle: resolvedLabel(
        previous?.browserPageTitle,
        DEFAULT_BRANDING.browserPageTitle,
        values.browserPageTitle,
      ),
      seoSiteName: resolvedLabel(
        previous?.seoSiteName,
        DEFAULT_BRANDING.seoSiteName,
        values.seoSiteName,
      ),
    },
  });

  updateTag(BRANDING_CACHE_TAG);
  revalidatePath("/", "layout");
  revalidatePath("/backoffice", "layout");
  return { success: true, message: "Branding updated." };
}
