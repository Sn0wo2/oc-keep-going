import { spawnSync } from "node:child_process"
import { appendFileSync } from "node:fs"

import { run } from "./utils.js"

try {
  for (const name of ["GITHUB_OUTPUT", "VERSION"]) {
    if (!process.env[name]) throw new Error(`${name} is not set`)
  }

  const packageDir = process.env.PACKAGE_DIR ?? "."
  const manifest = packageDir === "." ? "package.json" : `${packageDir}/package.json`

  run(["npm", "pkg", "set", `version=${process.env.VERSION}`], { cwd: packageDir })
  run(["bun", "install"])

  const changed = spawnSync("git", ["diff", "--quiet", "--", manifest, "bun.lock"]).status !== 0
  if (changed) appendFileSync(process.env.GITHUB_OUTPUT, "changed=true\n")
  console.log(
    changed ? `Package version synced to ${process.env.VERSION}.` : `Package version already ${process.env.VERSION}.`,
  )
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
