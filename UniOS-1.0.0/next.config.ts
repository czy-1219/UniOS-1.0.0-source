import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  devIndicators: false,
  distDir: process.env.UNIOS_NEXT_DIR || ".next",
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*"] },
};
export default config;
