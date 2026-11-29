import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  devIndicators: false,
  distDir: process.env.UNIOS_NEXT_DIR || ".next",
  output: process.env.UNIOS_PORTABLE_BUILD === "1" ? "standalone" : undefined,
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*"] },
};
export default config;
