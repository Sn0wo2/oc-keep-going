import { spawnSync } from "node:child_process"
import { appendFileSync } from "node:fs"

import { run } from "./utils.js"

function main() {
  for (const name of ["GITHUB_OUTPUT", "VERSION", "GH_TOKEN", "DEFAULT_BRANCH"]) {
    if (!process.env[name]) throw new Error(`${name} is not set`)
  }

  const version = process.env.VERSION
  const tag = `v${version}`
  const defaultBranch = process.env.DEFAULT_BRANCH
  const packageDir = process.env.PACKAGE_DIR ?? "."
  const manifest = packageDir === "." ? "package.json" : `${packageDir}/package.json`
  run(["git", "config", "user.name", "github-actions[bot]"])
  run(["git", "config", "user.email", "github-actions[bot]@users.noreply.github.com"])
  run(["git", "add", "-u", "--", manifest, "bun.lock"])

  const tagExists = spawnSync("git", ["show-ref", "--verify", "--quiet", `refs/tags/${tag}`]).status === 0
  const staged = spawnSync("git", ["diff", "--cached", "--quiet"]).status !== 0
  if (!staged && tagExists) {
    const releaseSha = run(["git", "rev-parse", "HEAD"])
    if (run(["git", "rev-parse", `refs/tags/${tag}^{commit}`]) !== releaseSha) {
      throw new Error(`Tag ${tag} does not point to HEAD`)
    }
    const remoteTag = run([
      "git",
      "-c",
      "credential.helper=!gh auth git-credential",
      "ls-remote",
      "--refs",
      "origin",
      `refs/tags/${tag}`,
    ])
    if (remoteTag && remoteTag.split("\t")[0] !== run(["git", "rev-parse", `refs/tags/${tag}`])) {
      throw new Error(`Remote tag ${tag} differs from the local tag`)
    }
    run(["git", "-c", "credential.helper=!gh auth git-credential", "fetch", "--no-tags", "origin", defaultBranch])
    const ancestry = spawnSync("git", ["merge-base", "--is-ancestor", releaseSha, "FETCH_HEAD"])
    if (ancestry.status !== 0 && ancestry.status !== 1) throw new Error("Could not check remote branch ancestry")
    if (ancestry.status === 1 || !remoteTag) {
      run([
        "git",
        "-c",
        "credential.helper=!gh auth git-credential",
        "push",
        "--atomic",
        "origin",
        ...(ancestry.status === 1 ? [`HEAD:refs/heads/${defaultBranch}`] : []),
        ...(!remoteTag ? [`refs/tags/${tag}:refs/tags/${tag}`] : []),
      ])
    }
    appendFileSync(process.env.GITHUB_OUTPUT, `sha=${releaseSha}\n`)
    console.log(`Tag ${tag} already points at the checked version; nothing to commit.`)
    return
  }

  if (staged) run(["git", "commit", "-m", `chore(release): bump version to ${version}`])
  const releaseSha = run(["git", "rev-parse", "HEAD"])

  if (tagExists) {
    run(["git", "fetch", "origin", defaultBranch])
    run(["git", "checkout", "--detach", "FETCH_HEAD"])
    const picked = spawnSync("git", ["cherry-pick", releaseSha], { encoding: "utf8" })
    if (picked.status !== 0) {
      if (spawnSync("git", ["diff", "--cached", "--quiet"]).status !== 0) {
        throw new Error(`\`git cherry-pick ${releaseSha}\` failed: ${picked.stderr?.trim() || picked.stdout?.trim()}`)
      }
      run(["git", "cherry-pick", "--skip"])
      console.log(`Version bump for ${tag} is already on ${defaultBranch}; nothing to cherry-pick.`)
    } else {
      run([
        "git",
        "-c",
        "credential.helper=!gh auth git-credential",
        "push",
        "origin",
        `HEAD:refs/heads/${defaultBranch}`,
      ])
      console.log(`Cherry-picked the version bump for ${tag} onto ${defaultBranch}.`)
    }
  } else {
    run(["git", "tag", tag])
    run([
      "git",
      "-c",
      "credential.helper=!gh auth git-credential",
      "push",
      "--atomic",
      "origin",
      `HEAD:refs/heads/${defaultBranch}`,
      `refs/tags/${tag}`,
    ])
    console.log(`Tagged ${tag} and pushed it with ${defaultBranch}.`)
  }

  appendFileSync(process.env.GITHUB_OUTPUT, `sha=${releaseSha}\n`)
}

try {
  main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
