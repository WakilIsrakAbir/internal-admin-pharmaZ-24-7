import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as { version: string };

/**
 * The app ships inside Tauri as static files (out/), so there is no Next.js server:
 * - output: "export"      -> static HTML/JS/CSS in out/
 * - images.unoptimized   -> the default image loader needs a server
 * - no cacheComponents / partialPrefetching: both need the Node.js runtime
 * - no dynamic [id] routes: detail pages read ?id= on the client instead
 *
 * Scripts build with webpack (`--webpack`): Turbopack needs Next's native SWC binary,
 * which Windows Smart App Control blocks on some machines. Tailwind runs through PostCSS
 * (postcss.config.mjs), so either bundler works.
 */
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  reactCompiler: true,
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  experimental: {
    agentFeedback: true,
  },
};

export default nextConfig;
