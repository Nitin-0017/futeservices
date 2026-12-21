import OpenAI from "openai";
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
import { getOpenAIClient } from "./openai.client.js";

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

function classifyProviderError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof OpenAI.APIConnectionTimeoutError) {
    return new AppError(
      504,
      "AI_TIMEOUT",
      "The AI comparison request timed out. Your uploaded document is preserved; please retry.",
    );
  }

  if (err instanceof OpenAI.RateLimitError) {
    return new AppError(
      429,
      "AI_RATE_LIMITED",
      "The AI service is temporarily rate-limited. Your uploaded document is preserved; please retry shortly.",
    );
  }

  if (err instanceof OpenAI.AuthenticationError) {
    return new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "The AI service rejected the configured credentials. Contact your administrator.",
    );
  }

  if (err instanceof OpenAI.APIError) {
    return new AppError(
      502,
      "AI_PROVIDER_ERROR",
      "The AI comparison service returned an error. Your uploaded document is preserved; please retry.",
    );
  }

  if (err instanceof Error && err.name === "AbortError") {
    return new AppError(
      504,
      "AI_TIMEOUT",
      "The AI comparison request timed out. Your uploaded document is preserved; please retry.",
    );
  }

  return new AppError(
    502,
    "AI_INVALID_RESPONSE",
    "The AI service returned an invalid comparison response. Your uploaded document is preserved; please retry.",
  );
}

/**
 * Calls the OpenAI Chat Completions API with strict JSON mode and Zod schema
 * validation. Retries safely on malformed JSON or schema validation failures.
 * Never logs document contents or API keys.
 */
export class OpenAiComparisonProvider implements ComparisonProvider {
  private readonly getClient: () => OpenAI;

  constructor(getClient: () => OpenAI = getOpenAIClient) {
    this.getClient = getClient;
  }

  async compare(input: CompareDocumentsInput): Promise<AiComparisonResponse> {
    const client = this.getClient();
    const maxAttempts = 1 + env.OPENAI_MAX_RETRIES;

    let lastError: unknown;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const completion = await client.chat.completions.create(
          {
            model: env.OPENAI_MODEL,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: COMPARISON_SYSTEM_PROMPT },
              {
                role: "user",
                content: buildComparisonUserPrompt(input),
              },
            ],
          },
          { timeout: env.OPENAI_TIMEOUT_MS },
        );

        const rawContent = completion.choices?.[0]?.message?.content;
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
      }
    }

    throw classifyProviderError(lastError);
  }
}

let activeProvider: ComparisonProvider | null = null;

export function getComparisonProvider(): ComparisonProvider {
  if (!activeProvider) {
    activeProvider = new OpenAiComparisonProvider();
  }
  return activeProvider;
}

export function setComparisonProviderForTests(custom: ComparisonProvider | null) {
  activeProvider = custom;
}
