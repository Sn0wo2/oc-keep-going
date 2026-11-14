import { spawnSync } from "node:child_process"

export function run(command, options = {}) {
  const result = spawnSync(command[0], command.slice(1), { encoding: "utf8", ...options })
  if (result.status !== 0) {
    throw new Error(
      `\`${command.join(" ")}\` failed: ${result.stderr?.trim() || result.stdout?.trim() || result.error?.message}`,
    )
  }
  return result.stdout?.trim()
}
