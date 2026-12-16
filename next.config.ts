import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    useTypeScriptCli: false
  },
  images: {
    // Serve catalog assets directly instead of routing every size through
    // Vercel's Image Optimization service.
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "fortnite-api.com" },
      { protocol: "https", hostname: "cdn.fortnite-api.com" },
      { protocol: "https", hostname: "fnitem.shop" }
    ]
  },
  // La imagen para redes lee estos archivos del disco al dibujarse; `public` no viaja con las funciones.
  outputFileTracingIncludes: {
    "/api/admin/publications/image": ["./public/fonts/barlow-condensed/*.ttf", "./public/fonts/lilita-one/*.ttf", "./public/games/logofin.png"]
  },
  poweredByHeader: false
};

export default nextConfig;
