import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/api/mobile/members-locker": ["./private-assets/falcon-society/collection/*.png"] },
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/mercury-match",
        destination: "/talaria-cup",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;