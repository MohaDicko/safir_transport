import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    // Avoid large disk cache files on constrained drives
    config.cache = false;
    return config;
  },
};

export default nextConfig;
