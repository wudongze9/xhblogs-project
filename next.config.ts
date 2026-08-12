import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // 低内存服务器部署时可在独立执行 tsc 通过后跳过 Next 的重复类型检查。
  typescript: {
    ignoreBuildErrors: process.env.XHBLOGS_PRECHECKED_BUILD === 'true',
  },
  // 🚨 核心修改 1：关掉纯静态导出，让 Vercel 帮你把 API 跑起来！
  // output: 'export',

  // 🚨 核心修改 2：Vercel 不需要强制加斜杠，关掉它能避免很多 API 路径匹配错误
  // trailingSlash: true,

  images: {
    unoptimized: true,
  },
};

export default nextConfig;
