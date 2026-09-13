import type { NextConfig } from "next";

function normalizeBasePath(value: string): string {
  const normalized = value.trim().replace(/^\/+|\/+$/g, "");
  return normalized ? `/${normalized}` : "";
}

const configuredBasePath = process.env.NEXT_PUBLIC_BASE_PATH;
const defaultBasePath = process.env.NODE_ENV === "production" && !process.env.VERCEL ? "/stock9-7" : "";
const basePath = normalizeBasePath(configuredBasePath ?? defaultBasePath);

const nextConfig: NextConfig = {
  basePath,
  devIndicators: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default nextConfig;
