import { z } from "zod";

export const loginBodySchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Password is required.").max(256),
});

export const idParamSchema = (key: string) =>
  z.object({
    [key]: z
      .string()
      .trim()
      .min(3, `${key} is invalid.`)
      .max(128, `${key} is invalid.`)
      .regex(/^[a-zA-Z0-9_-]+$/, `${key} contains invalid characters.`),
  });

export const reviewDecisionBodySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  comment: z
    .string()
    .trim()
    .min(1, "A review comment is required.")
    .max(2000, "Review comment must not exceed 2000 characters."),
});

export const createDocumentFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Document name must be at least 2 characters.")
    .max(160, "Document name must not exceed 160 characters."),
  category: z
    .enum(["PROJECT_BRIEF", "DESIGN_ADDENDUM", "LAUNCH_SPECIFICATION"])
    .default("PROJECT_BRIEF"),
  note: z
    .string()
    .trim()
    .max(1000, "Version note must not exceed 1000 characters.")
    .optional(),
});

export const uploadVersionFieldsSchema = z.object({
  note: z
    .string()
    .trim()
    .max(1000, "Version note must not exceed 1000 characters.")
    .optional(),
});
