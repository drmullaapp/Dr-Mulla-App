/**
 * Centralized configuration module.
 *
 * All env var access in the application must go through this file.
 * Never call process.env directly in routes, services, or middleware.
 *
 * Required vars throw at startup if missing.
 * Optional vars return a fallback and never throw.
 */

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

function optional(key: string, fallback = ""): string {
  return process.env[key] ?? fallback;
}

function optionalInt(key: string, fallback: number): number {
  const val = process.env[key];
  return val ? parseInt(val, 10) : fallback;
}

export type AppEnv = "development" | "production" | "test";
export type AIProvider = "groq" | "openai" | "anthropic";

export const config = {
  env: (optional("NODE_ENV", "development")) as AppEnv,
  isProduction: process.env.NODE_ENV === "production",
  isDevelopment: process.env.NODE_ENV !== "production",

  server: {
    port: optionalInt("PORT", 5000),
    sessionSecret: required("SESSION_SECRET"),
  },

  ai: {
    provider: optional("AI_PROVIDER", "groq") as AIProvider,
    model: optional("AI_MODEL", "llama-3.3-70b-versatile"),
    groqApiKey: optional("GROQ_API_KEY"),
    openaiApiKey: optional("OPENAI_API_KEY"),
    anthropicApiKey: optional("ANTHROPIC_API_KEY"),
  },

  supabase: {
    url: required("SUPABASE_URL"),
    anonKey: required("SUPABASE_ANON_KEY"),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  },

  twilio: {
    accountSid: optional("TWILIO_ACCOUNT_SID"),
    authToken: optional("TWILIO_AUTH_TOKEN"),
    whatsappFrom: optional("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886"),
  },

  database: {
    url: optional("DATABASE_URL"),
  },
} as const;
