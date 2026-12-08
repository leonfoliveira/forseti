// Bundles every function handler in src/function/<name>.ts into
// dist/<name>/index.js, which exports `handler`. The Lambda image runs one
// of them per function through its command (`<name>/index.handler`).
import { readdirSync, rmSync } from "node:fs";
import { build } from "esbuild";

const functions = readdirSync("src/function", { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
  .map((entry) => entry.name.slice(0, -".ts".length));

rmSync("dist", { recursive: true, force: true });

await Promise.all(
  functions.map((name) =>
    build({
      entryPoints: [`src/function/${name}.ts`],
      outfile: `dist/${name}/index.js`,
      bundle: true,
      platform: "node",
      target: "node24",
      format: "cjs",
      sourcemap: true,
      external: ["pg-native"],
    }),
  ),
);

console.log(`Built ${functions.length} functions: ${functions.join(", ")}`);
