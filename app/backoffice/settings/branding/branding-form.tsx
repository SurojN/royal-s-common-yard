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
      | "favicon",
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
            ) : (
              <input
                name={field.name}
                type="text"
                defaultValue={values[field.name] ?? ""}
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
