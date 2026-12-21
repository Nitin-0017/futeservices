import type { ConfidenceLevel } from "@prisma/client";
import { z } from "zod";

export const SUPPORTED_DEPARTMENTS = [
  "Design",
  "Marketing",
  "Sales",
  "Commercial",
] as const;

export const aiDepartmentImpactSchema = z.object({
  department: z.enum(SUPPORTED_DEPARTMENTS),
  impactDescription: z.string().trim().min(1).max(1000),
  suggestedAction: z.string().trim().min(1).max(1000),
  impactType: z.enum(["direct", "inferred"]).default("inferred"),
  confidence: z.number().finite().min(0).max(1).optional(),
  uncertainty: z.string().trim().max(500).nullable().optional(),
});

export const aiDetectedChangeSchema = z.object({
  changeType: z.enum(["added", "removed", "modified", "unchanged"]),
  category: z.string().trim().min(1).max(100),
  section: z.string().trim().min(1).max(120),
  attribute: z.string().trim().min(1).max(120).optional(),
  oldValue: z.string().max(1000),
  newValue: z.string().max(1000),
  oldEvidence: z.string().max(2000),
  newEvidence: z.string().max(2000),
  description: z.string().trim().min(1).max(1200),
  affectedDepartments: z.array(z.enum(SUPPORTED_DEPARTMENTS)).default([]),
  suggestedAction: z.string().trim().max(1000).optional(),
  confidence: z.number().finite().min(0).max(1),
  uncertainty: z.string().trim().max(500).nullable().optional(),
  impactType: z.enum(["direct", "inferred"]).default("direct"),
  impacts: z.array(aiDepartmentImpactSchema).default([]),
});

export const aiComparisonResponseSchema = z.object({
  changes: z.array(aiDetectedChangeSchema).max(100),
  summary: z.string().trim().max(1000).optional(),
});

export type AiDetectedChange = z.infer<typeof aiDetectedChangeSchema>;
export type AiComparisonResponse = z.infer<typeof aiComparisonResponseSchema>;

export function deriveConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 0.85) return "high";
  if (score >= 0.55) return "medium";
  return "inferred";
}

/**
 * Deduplicates detected changes that refer to the exact same section,
 * attribute, old value, and new value (case-insensitive).
 */
export function deduplicateAiChanges(
  changes: AiDetectedChange[],
): AiDetectedChange[] {
  const seen = new Set<string>();
  const unique: AiDetectedChange[] = [];

  for (const item of changes) {
    const key = [
      item.section.toLowerCase().trim(),
      (item.attribute ?? item.category).toLowerCase().trim(),
      item.oldValue.toLowerCase().trim(),
      item.newValue.toLowerCase().trim(),
    ].join("|");

    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }

  return unique;
}
