import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load apps/api/.env first, falling back to repository root .env if present
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

function parseDurationMs(value: string, fallbackMs: number): number {
  const match = value.trim().match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] ?? 1000);
}

function parseTrustProxy(value: string | undefined, isProduction: boolean): boolean | number {
  if (!value || value.trim() === "") {
    return isProduction ? 1 : false;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "false" || normalized === "0") return false;
  if (normalized === "true") return true;
  const parsedInt = Number.parseInt(normalized, 10);
  if (Number.isInteger(parsedInt) && parsedInt > 0 && String(parsedInt) === normalized) {
    return parsedInt;
  }
  return isProduction ? 1 : false;
}

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  HOST: z.string().trim().min(1).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  TRUST_PROXY: z.string().optional(),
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
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  RATE_LIMIT_ENABLED: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val !== "false"),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(24 * 60 * 60 * 1000)
    .default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(500).default(10),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(500).default(20),
  UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(500).default(30),
  API_RATE_LIMIT_MAX: z.coerce.number().int().min(10).max(10000).default(300),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  LOCAL_UPLOAD_DIR: z.string().default("./storage/uploads"),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().int().min(1).max(50).default(10),
  S3_BUCKET: z.string().trim().optional().default(""),
  S3_REGION: z.string().trim().optional().default("auto"),
  S3_ENDPOINT: z.string().trim().optional().default(""),
  S3_ACCESS_KEY_ID: z.string().trim().optional().default(""),
  S3_SECRET_ACCESS_KEY: z.string().trim().optional().default(""),
  S3_FORCE_PATH_STYLE: z
    .enum(["true", "false"])
    .optional()
    .transform((val) => val === "true"),
  S3_KEY_PREFIX: z.string().trim().optional().default(""),
  GROQ_API_KEY: z.string().optional().default(""),
  GROQ_MODEL: z.string().trim().min(1).default("openai/gpt-oss-120b"),
  GROQ_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  GROQ_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

const raw = parsed.data;
const isProduction = raw.NODE_ENV === "production";
const cookieSecure = isProduction || Boolean(raw.COOKIE_SECURE);

if (isProduction && raw.JWT_SECRET.startsWith("replace-with-")) {
  throw new Error(
    "Invalid environment configuration: JWT_SECRET must not use a placeholder value in production.",
  );
}

if (raw.COOKIE_SAME_SITE === "none" && !cookieSecure) {
  throw new Error(
    "Invalid environment configuration: COOKIE_SAME_SITE=none requires COOKIE_SECURE=true (HTTPS).",
  );
}

if (raw.STORAGE_DRIVER === "s3") {
  const missingS3: string[] = [];
  if (!raw.S3_BUCKET) missingS3.push("S3_BUCKET");
  if (!raw.S3_ACCESS_KEY_ID) missingS3.push("S3_ACCESS_KEY_ID");
  if (!raw.S3_SECRET_ACCESS_KEY) missingS3.push("S3_SECRET_ACCESS_KEY");
  if (missingS3.length > 0) {
    throw new Error(
      `Invalid environment configuration: STORAGE_DRIVER=s3 requires ${missingS3.join(", ")}.`,
    );
  }
}

export const env = {
  ...raw,
  isProduction,
  isTest: raw.NODE_ENV === "test",
  host: raw.HOST || (isProduction ? "0.0.0.0" : "127.0.0.1"),
  trustProxy: parseTrustProxy(raw.TRUST_PROXY, isProduction),
  cookieSecure,
  cookieMaxAgeMs: parseDurationMs(raw.JWT_EXPIRES_IN, 60 * 60 * 1000),
  maxUploadSizeBytes: raw.MAX_UPLOAD_SIZE_MB * 1024 * 1024,
  resolvedUploadDir: path.isAbsolute(raw.LOCAL_UPLOAD_DIR)
    ? raw.LOCAL_UPLOAD_DIR
    : path.resolve(__dirname, "../../", raw.LOCAL_UPLOAD_DIR),
  allowedOrigins: raw.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
} as const;
