/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the Express server in ../server serves web/out alongside the API,
  // so the site and API share one domain on Hostinger.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
