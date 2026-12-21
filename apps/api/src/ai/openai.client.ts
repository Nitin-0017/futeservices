import OpenAI from "openai";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

let cachedClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "AI comparison is not configured on this server. Set OPENAI_API_KEY in the backend environment and retry.",
    );
  }

  if (!cachedClient) {
    cachedClient = new OpenAI({
      apiKey,
      timeout: env.OPENAI_TIMEOUT_MS,
      maxRetries: 0, // Retries are managed explicitly by comparison.provider.ts
    });
  }

  return cachedClient;
}
