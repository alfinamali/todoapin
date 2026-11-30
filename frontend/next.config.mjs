/** @type {import('next').NextConfig} */
// output 'standalone' menghasilkan server Node minimal untuk image Docker
const nextConfig = { reactStrictMode: true, output: 'standalone' };
export default nextConfig;
