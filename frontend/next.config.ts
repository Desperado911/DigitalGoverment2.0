import type { NextConfig } from "next";

const djangoOrigin = process.env.DJANGO_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  agentRules: false,
  // Keep trailing slashes so Django API routes like /api/token/ are not
  // redirected to /api/token (308) before being proxied to the backend.
  trailingSlash: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*/",
        destination: `${djangoOrigin}/api/:path*/`,
      },
    ];
  },
};

export default nextConfig;