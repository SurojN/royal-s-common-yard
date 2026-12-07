"use client";

import { useActionState } from "react";
import { saveBrandingAction, type BrandingActionState } from "./actions";

const initialState: BrandingActionState = { success: false, message: "" };

const fields = [
  { name: "businessName", label: "Business / Website Name", required: true },
  { name: "tagline", label: "Website Tagline" },
  { name: "heroTitle", label: "Homepage Hero Title", required: true },
  { name: "heroDescription", label: "Homepage Description", multiline: true },
  { name: "footerBusinessName", label: "Footer Business Name", required: true },
  { name: "browserPageTitle", label: "Browser Page Title", required: true },
  { name: "seoSiteName", label: "Default SEO Site Name", required: true },
  { name: "logo", label: "Website Logo URL" },
  { name: "favicon", label: "Favicon URL" },
  {
    name: "primaryColor",
    label: "Primary color",
    type: "color",
    defaultValue: "#351923",
  },
  {
    name: "secondaryColor",
    label: "Secondary color",
    type: "color",
    defaultValue: "#B87355",
  },
  {
    name: "accentColor",
    label: "Accent color",
    type: "color",
    defaultValue: "#D9B9B1",
  },
  {
    name: "backgroundColor",
    label: "Background color",
    type: "color",
    defaultValue: "#F5F0EB",
  },
  {
    name: "textColor",
    label: "Text color",
    type: "color",
    defaultValue: "#211B1C",
  },
  { name: "contactPhone", label: "Contact phone" },
  { name: "whatsappNumber", label: "WhatsApp number" },
  { name: "instagramUrl", label: "Instagram URL" },
  { name: "facebookUrl", label: "Facebook URL" },
  {
    name: "headingFont",
    label: "Heading font",
    options: [
      ["playfair", "Playfair Display"],
      ["georgia", "Georgia"],
      ["inter", "Inter"],
      ["arial", "Arial"],
      ["system", "System UI"],
    ],
  },
  {
    name: "bodyFont",
    label: "Body and UI font",
    options: [
      ["inter", "Inter"],
      ["arial", "Arial"],
      ["system", "System UI"],
      ["playfair", "Playfair Display"],
      ["georgia", "Georgia"],
    ],
  },
] as const;

type BrandingFormProps = {
  values: Partial<
    Record<
      | "businessName"
      | "tagline"
      | "heroTitle"
      | "heroDescription"
      | "footerBusinessName"
      | "browserPageTitle"
      | "seoSiteName"
      | "logo"
      | "favicon"
      | "primaryColor"
      | "secondaryColor"
      | "accentColor"
      | "backgroundColor"
      | "textColor"
      | "headingFont"
      | "bodyFont"
      | "contactPhone"
      | "whatsappNumber"
      | "instagramUrl"
      | "facebookUrl",
      string | null
    >
  >;
};

export function BrandingForm({ values }: BrandingFormProps) {
  const [state, action, isPending] = useActionState(
    saveBrandingAction,
    initialState,
  );

  return (
    <form action={action} className="branding-form">
      <div className="branding-form-grid">
        {fields.map((field) => (
          <label
            className={`form-field${"multiline" in field ? " form-field-wide" : ""}`}
            key={field.name}
          >
            <span>{field.label}</span>
            {"multiline" in field ? (
              <textarea
                name={field.name}
                defaultValue={values[field.name] ?? ""}
                maxLength={600}
                rows={4}
              />
            ) : "options" in field ? (
              <select
                name={field.name}
                defaultValue={values[field.name] ?? field.options[0][0]}
              >
                {field.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={field.name}
                type={"type" in field ? field.type : "text"}
                defaultValue={
                  values[field.name] ??
                  ("defaultValue" in field ? field.defaultValue : "")
                }
                required={"required" in field && field.required}
                maxLength={field.name === "tagline" ? 160 : 200}
              />
            )}
          </label>
        ))}
      </div>
      <div className="branding-form-actions">
        <p
          aria-live="polite"
          className={state.success ? "form-success" : "form-error"}
        >
          {state.message}
        </p>
        <button
          className="button button-dark"
          disabled={isPending}
          type="submit"
        >
          {isPending ? "Saving…" : "Save branding"}
        </button>
      </div>
    </form>
  );
}
