import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true" ? { output: "standalone" } : {}),
  serverExternalPackages: ["argon2", "@prisma/client"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "britishfurnitures.co.uk",
        pathname: "/pub/media/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async redirects() {
    return [
      // Preserve key Magento legacy category URLs
      {
        source: "/products.html",
        destination: "/products",
        permanent: true,
      },
      {
        source: "/products/seating.html",
        destination: "/categories/seating",
        permanent: true,
      },
      {
        source: "/products/soft-seating.html",
        destination: "/categories/soft-seating",
        permanent: true,
      },
      {
        source: "/products/furniture.html",
        destination: "/categories/furniture",
        permanent: true,
      },
      {
        source: "/products/bundle.html",
        destination: "/categories/bundle",
        permanent: true,
      },
      {
        source: "/products/:parent/:slug.html",
        destination: "/categories/:slug",
        permanent: true,
      },
      {
        source: "/about-us",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/customer/account/login/:path*",
        destination: "/account/login",
        permanent: true,
      },
      {
        source: "/customer/account/create",
        destination: "/account/register",
        permanent: true,
      },
      {
        source: "/checkout/cart",
        destination: "/cart",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
