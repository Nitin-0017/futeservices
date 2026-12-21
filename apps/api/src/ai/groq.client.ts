import Groq from "groq-sdk";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

let cachedClient: Groq | null = null;
let cachedKey: string | null = null;

/**
 * Initializes the official Groq SDK exclusively on the backend.
 * Reads GROQ_API_KEY from validated server environment variables.
 */
export function getGroqClient(): Groq {
  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "AI comparison is not configured on this server. Set GROQ_API_KEY in the backend environment and retry.",
    );
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new Groq({
      apiKey,
      timeout: env.GROQ_TIMEOUT_MS,
      maxRetries: 0, // Retries are explicitly controlled by comparison.provider.ts
    });
    cachedKey = apiKey;
  }

  return cachedClient;
}
