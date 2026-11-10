// Works around a Next.js 16.4 static-export mismatch in segment prefetching.
//
// The client requests per-segment prefetch files with dot-separated names
// (convertSegmentPathToStaticExportFilename: "/(console)/preferences/__PAGE__" ->
// "__next.!KGNvbnNvbGUp.preferences.__PAGE__.txt"), but `next build` writes them as nested
// folders ("__next.!KGNvbnNvbGUp/preferences/__PAGE__.txt"). In Tauri and any static host,
// those prefetches 404 and the router falls back to loading the full page.
//
// This copies every nested file to the flat name the client asks for. Runs after
// `npm run build` (npm `postbuild` hook).
//
//   node scripts/flatten-segment-prefetch.mjs [outDir=out]

import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, process.argv[2] ?? "out");
if (!existsSync(outDir)) {
  console.error(`[flatten-segment-prefetch] ${outDir} does not exist; run next build first.`);
  process.exit(1);
}

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

let copied = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      // __next.X/Y/Z.txt  ->  __next.X.Y.Z.txt (next to the __next.X folder)
      for (const file of files(path)) {
        const flat = `${name}.${relative(path, file).split(sep).join(".")}`;
        const target = join(dir, flat);
        if (!existsSync(target)) {
          copyFileSync(file, target);
          copied++;
        }
      }
    } else {
      walk(path);
    }
  }
}

walk(outDir);
console.log(`[flatten-segment-prefetch] added ${copied} flat prefetch file(s) in ${relative(root, outDir) || "."}`);
