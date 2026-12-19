import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const asyncStorageStub = path.join(projectRoot, "src/stubs/async-storage.ts");
const asyncStorageStubRelative = "./src/stubs/async-storage.ts";
const varialSdk = path.join(projectRoot, "node_modules/@stellar/varial-sdk");
const varialSdkRelative = "./node_modules/@stellar/varial-sdk";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self)' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          ...(process.env.NODE_ENV === 'production'
            ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
            : []),
        ],
      },
    ];
  },
  turbopack: {
    root: projectRoot,
    resolveAlias: {
      "@react-native-async-storage/async-storage": asyncStorageStubRelative,
      "@stellar/freighter-api": varialSdkRelative,
    },
  },
  reactCompiler: true,
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@react-native-async-storage/async-storage": asyncStorageStub,
      "@stellar/freighter-api": varialSdk,
    };
    config.module.rules.push({
      test: /[\\/]stellar-wallets-kit[\\/].*[\\/]button\.js$/,
      enforce: "pre",
      use: [path.join(projectRoot, "scripts/swk-ease-loader.cjs")],
    });
    return config;
  },
};

export default nextConfig;
