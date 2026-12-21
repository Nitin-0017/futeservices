import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

/**
 * Initializes the official Google Gen AI SDK exclusively on the backend.
 * Reads GEMINI_API_KEY from validated server environment variables.
 */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "AI comparison is not configured on this server. Set GEMINI_API_KEY in the backend environment and retry.",
    );
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: env.GEMINI_TIMEOUT_MS,
      },
    });
    cachedKey = apiKey;
  }

  return cachedClient;
}
