/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: false },
      { source: '/admin.html', destination: '/admin', permanent: false },
      { source: '/kasir.html', destination: '/kasir', permanent: false },
      { source: '/pelanggan.html', destination: '/pelanggan', permanent: false },
      { source: '/dashboard.html', destination: '/dashboard', permanent: false },
    ];
  },
};

export default nextConfig;
