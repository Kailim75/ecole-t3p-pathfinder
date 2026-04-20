/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permettre les iframes des prototypes HTML servis depuis public/
  async headers() {
    return [
      {
        source: '/prototype-module-:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ]
  },
}

export default nextConfig;
