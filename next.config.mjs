/** @type {import('next').NextConfig} */
const nextConfig = {
  // Images are already sized for the page, so serve them as static files without a slow first load.
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
}

export default nextConfig
