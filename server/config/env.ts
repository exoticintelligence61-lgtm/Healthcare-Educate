import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",

  // JWT Configuration
  jwt: {
    accessTokenSecret:
      process.env.JWT_ACCESS_SECRET ||
      "your-access-token-secret-change-in-production",
    refreshTokenSecret:
      process.env.JWT_REFRESH_SECRET ||
      "your-refresh-token-secret-change-in-production",
    accessTokenExpiry: "15m" as const, // 15 minutes
    refreshTokenExpiry: "7d" as const, // 7 days
  },

  // Cookie Configuration
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // Only use secure cookies in production
    sameSite: "strict" as const,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  },

  // Stripe Configuration
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || "",
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  },

  // Cloudinary (question-bank image uploads, signed server-side)
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey: process.env.CLOUDINARY_API_KEY || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
  },

  // OpenAI: reads the layout of uploaded Word question files
  openai: {
    apiKey: process.env.OPENAI_API_KEY || "",
    importModel: process.env.OPENAI_IMPORT_MODEL || "gpt-6-luna",
    reasoningEffort: (process.env.OPENAI_IMPORT_EFFORT || "low") as "low" | "medium" | "high",
  },

  // Frontend URL
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
};
