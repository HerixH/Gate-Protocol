import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const asyncStorageStub = path.join(projectRoot, "src/stubs/async-storage.ts");
const asyncStorageStubRelative = "./src/stubs/async-storage.ts";

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
    resolveAlias: {
      "@react-native-async-storage/async-storage": asyncStorageStubRelative,
    },
  },
  reactCompiler: true,
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@react-native-async-storage/async-storage": asyncStorageStub,
    };
    return config;
  },
};

export default nextConfig;
