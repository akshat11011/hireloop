import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Only used in development/tests (in-memory MongoDB); never bundled.
  serverExternalPackages: ['mongodb-memory-server'],
  experimental: {
    serverActions: {
      bodySizeLimit: '3mb', // resume PDFs are capped at 2 MB; leave room for the other form fields
    },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
