import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load apps/api/.env first, falling back to repository root .env if present
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z
    .string()
    .min(32, "JWT_SECRET must be at least 32 characters long"),
  JWT_EXPIRES_IN: z.string().default("1h"),
  JWT_ISSUER: z.string().default("project-change-desk-api"),
  JWT_AUDIENCE: z.string().default("project-change-desk-web"),
  CORS_ORIGIN: z.string().default("http://127.0.0.1:5173,http://localhost:5173"),
  BODY_LIMIT: z.string().default("1mb"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val === "true"),
  STORAGE_DRIVER: z.enum(["local"]).default("local"),
  LOCAL_UPLOAD_DIR: z.string().default("./storage/uploads"),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().int().min(1).max(50).default(10),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  GEMINI_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

const raw = parsed.data;

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === "production",
  isTest: raw.NODE_ENV === "test",
  cookieSecure: raw.NODE_ENV === "production" || Boolean(raw.COOKIE_SECURE),
  maxUploadSizeBytes: raw.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  resolvedUploadDir: path.isAbsolute(raw.LOCAL_UPLOAD_DIR)
    ? raw.LOCAL_UPLOAD_DIR
    : path.resolve(__dirname, "../../", raw.LOCAL_UPLOAD_DIR),
  allowedOrigins: raw.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
} as const;
