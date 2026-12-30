import type { NextConfig } from 'next';

// Static export for GitHub Pages. Set NEXT_PUBLIC_BASE_PATH=/role-proof-projects
// when building for the project Pages URL; leave unset for local dev/preview.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
