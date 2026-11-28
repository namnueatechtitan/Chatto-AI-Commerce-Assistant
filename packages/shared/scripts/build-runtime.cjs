const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const packageRoot = path.resolve(__dirname, "..");
const output = path.resolve(packageRoot, "dist");
if (path.dirname(output) !== packageRoot || path.basename(output) !== "dist" ||
  (fs.existsSync(output) && fs.lstatSync(output).isSymbolicLink())) throw new Error("Unsafe build output");
fs.rmSync(output, { recursive: true, force: true });
for (const project of ["tsconfig.json", "tsconfig.runtime-cjs.json"]) {
  const result = spawnSync(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", project], {
    cwd: packageRoot, stdio: "inherit",
  });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
fs.writeFileSync(path.join(output, "runtime-cjs", "package.json"), '{"type":"commonjs"}\n');
