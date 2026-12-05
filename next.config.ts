import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ✅ Ignorar errores de TypeScript en el build de producción
  typescript: {
    ignoreBuildErrors: true,
  },
  // ✅ Ignorar errores de ESLint en el build
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
