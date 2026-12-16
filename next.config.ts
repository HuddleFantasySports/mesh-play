import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Share cards read their fonts from disk; make sure they ship with the function.
  outputFileTracingIncludes: { "/g/[slug]/card": ["./src/assets/*.ttf"] },
};

export default nextConfig;
