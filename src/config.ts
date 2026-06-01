import dotenv from "dotenv";

dotenv.config();

export const config = {
  TELEGRAM_BOT_TOKEN: (process.env.TELEGRAM_BOT_TOKEN || "").trim(),
  TELEGRAM_ALLOWED_USER_IDS: process.env.TELEGRAM_ALLOWED_USER_IDS 
    ? process.env.TELEGRAM_ALLOWED_USER_IDS.split(",").map((id) => id.trim()) 
    : [],
  GROQ_API_KEY: (process.env.GROQ_API_KEY || "").trim(),
  OPENROUTER_API_KEY: (process.env.OPENROUTER_API_KEY || "").trim(),
  OPENROUTER_MODEL: (process.env.OPENROUTER_MODEL || "openrouter/free").trim(),
  DB_PATH: (process.env.DB_PATH || "./memory.db").trim(),
  GOOGLE_APPLICATION_CREDENTIALS: (process.env.GOOGLE_APPLICATION_CREDENTIALS || "./service-account.json").trim(),
  ELEVENLABS_API_KEY: (process.env.ELEVENLABS_API_KEY || "").trim(),
};

export function validateConfig() {
  const missing: string[] = [];
  if (!config.TELEGRAM_BOT_TOKEN || config.TELEGRAM_BOT_TOKEN === "SUTITUYE POR EL TUYO") missing.push("TELEGRAM_BOT_TOKEN");
  if (!config.GROQ_API_KEY || config.GROQ_API_KEY === "SUTITUYE POR EL TUYO") missing.push("GROQ_API_KEY");
  
  if (missing.length > 0) {
    console.warn(`[WARNING] Faltan variables de entorno esenciales o tienen valores por defecto: ${missing.join(", ")}`);
  }
}

export function isUserAllowed(userId: number | string): boolean {
  if (config.TELEGRAM_ALLOWED_USER_IDS.length === 0 || config.TELEGRAM_ALLOWED_USER_IDS.includes("SUTITUYE POR EL TUYO")) {
    return false; // Por seguridad, si no hay whitelist configurada bloqueamos
  }
  return config.TELEGRAM_ALLOWED_USER_IDS.includes(userId.toString());
}
