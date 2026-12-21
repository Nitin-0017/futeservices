import { ApiError, type GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import {
  buildComparisonUserPrompt,
  COMPARISON_SYSTEM_PROMPT,
} from "./comparison.prompt.js";
import {
  aiComparisonResponseSchema,
  deduplicateAiChanges,
  type AiComparisonResponse,
} from "./comparison.schema.js";
import { getGeminiClient } from "./gemini.client.js";

export interface CompareDocumentsInput {
  documentTitle: string;
  fromVersionNumber: string;
  toVersionNumber: string;
  previousText: string;
  revisedText: string;
}

export interface ComparisonProvider {
  compare(input: CompareDocumentsInput): Promise<AiComparisonResponse>;
}

/**
 * JSON Schema passed to Gemini's structured output (`responseJsonSchema`)
 * to guide schema-conformant JSON before strict Zod validation runs.
 */
export const GEMINI_COMPARISON_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    changes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          changeType: {
            type: "string",
            enum: ["added", "removed", "modified", "unchanged"],
          },
          category: { type: "string" },
          section: { type: "string" },
          attribute: { type: "string" },
          oldValue: { type: "string" },
          newValue: { type: "string" },
          oldEvidence: { type: "string" },
          newEvidence: { type: "string" },
          description: { type: "string" },
          affectedDepartments: {
            type: "array",
            items: {
              type: "string",
              enum: ["Design", "Marketing", "Sales", "Commercial"],
            },
          },
          suggestedAction: { type: "string" },
          confidence: { type: "number", minimum: 0, maximum: 1 },
          uncertainty: { type: "string", nullable: true },
          impactType: { type: "string", enum: ["direct", "inferred"] },
          impacts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                department: {
                  type: "string",
                  enum: ["Design", "Marketing", "Sales", "Commercial"],
                },
                impactDescription: { type: "string" },
                suggestedAction: { type: "string" },
                impactType: { type: "string", enum: ["direct", "inferred"] },
                confidence: { type: "number", minimum: 0, maximum: 1 },
                uncertainty: { type: "string", nullable: true },
              },
              required: [
                "department",
                "impactDescription",
                "suggestedAction",
                "impactType",
              ],
            },
          },
        },
        required: [
          "changeType",
          "category",
          "section",
          "oldValue",
          "newValue",
          "oldEvidence",
          "newEvidence",
          "description",
          "affectedDepartments",
          "confidence",
          "impactType",
          "impacts",
        ],
      },
    },
  },
  required: ["changes"],
} as const;

function classifyProviderError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof Error && err.name === "AbortError") {
    return new AppError(
      504,
      "AI_TIMEOUT",
      "The AI comparison request timed out. Your uploaded document is preserved; please retry.",
    );
  }

  if (err instanceof ApiError) {
    if (err.status === 429) {
      return new AppError(
        429,
        "AI_RATE_LIMITED",
        "The AI service is temporarily rate-limited. Your uploaded document is preserved; please retry shortly.",
      );
    }

    if (err.status === 401 || err.status === 403) {
      return new AppError(
        503,
        "AI_NOT_CONFIGURED",
        "The AI service rejected the configured credentials. Contact your administrator.",
      );
    }

    if (err.status === 408 || err.status === 504) {
      return new AppError(
        504,
        "AI_TIMEOUT",
        "The AI comparison request timed out. Your uploaded document is preserved; please retry.",
      );
    }

    return new AppError(
      502,
      "AI_PROVIDER_ERROR",
      "The AI comparison service returned an error. Your uploaded document is preserved; please retry.",
    );
  }

  return new AppError(
    502,
    "AI_INVALID_RESPONSE",
    "The AI service returned an invalid comparison response. Your uploaded document is preserved; please retry.",
  );
}

/**
 * Calls Google Gemini (`@google/genai`) with structured JSON output config and
 * strict Zod schema validation. Retries safely on malformed JSON or schema
 * validation failures. Never logs document contents or API keys.
 */
export class GeminiComparisonProvider implements ComparisonProvider {
  private readonly getClient: () => GoogleGenAI;

  constructor(getClient: () => GoogleGenAI = getGeminiClient) {
    this.getClient = getClient;
  }

  async compare(input: CompareDocumentsInput): Promise<AiComparisonResponse> {
    const client = this.getClient();
    const maxAttempts = 1 + env.GEMINI_MAX_RETRIES;

    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => {
        controller.abort();
      }, env.GEMINI_TIMEOUT_MS);

      try {
        const response = await client.models.generateContent({
          model: env.GEMINI_MODEL,
          contents: buildComparisonUserPrompt(input),
          config: {
            systemInstruction: COMPARISON_SYSTEM_PROMPT,
            temperature: 0,
            responseMimeType: "application/json",
            responseJsonSchema: GEMINI_COMPARISON_JSON_SCHEMA,
            abortSignal: controller.signal,
          },
        });

        const rawContent = response.text;
        if (!rawContent || typeof rawContent !== "string") {
          throw new AppError(
            502,
            "AI_INVALID_RESPONSE",
            "The AI service returned an empty comparison response. Please retry.",
          );
        }

        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawContent);
        } catch {
          throw new AppError(
            502,
            "AI_INVALID_RESPONSE",
            "The AI service returned malformed JSON. Please retry.",
          );
        }

        const validated = aiComparisonResponseSchema.safeParse(parsedJson);
        if (!validated.success) {
          logger.warn("ai_response_validation_failed", {
            attempt,
            issueCount: validated.error.issues.length,
            firstPath: validated.error.issues[0]?.path.join(".") ?? "",
          });
          throw new AppError(
            502,
            "AI_INVALID_RESPONSE",
            "The AI response did not match the required structured schema. Please retry.",
          );
        }

        return {
          summary: validated.data.summary,
          changes: deduplicateAiChanges(validated.data.changes),
        };
      } catch (err) {
        lastError = err;
        const classified = classifyProviderError(err);
        // Only retry on malformed/invalid AI responses; fail fast on auth/rate-limit/timeout
        const retryable = classified.code === "AI_INVALID_RESPONSE";

        logger.warn("ai_comparison_attempt_failed", {
          attempt,
          maxAttempts,
          code: classified.code,
          retryable,
        });

        if (!retryable || attempt >= maxAttempts) {
          throw classified;
        }
      } finally {
        clearTimeout(timeoutHandle);
      }
    }

    throw classifyProviderError(lastError);
  }
}

let activeProvider: ComparisonProvider | null = null;

export function getComparisonProvider(): ComparisonProvider {
  if (!activeProvider) {
    activeProvider = new GeminiComparisonProvider();
  }
  return activeProvider;
}

export function setComparisonProviderForTests(custom: ComparisonProvider | null) {
  activeProvider = custom;
}
