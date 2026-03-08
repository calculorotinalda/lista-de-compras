import { ReplitConnectors } from "@replit/connectors-sdk";
import * as fs from "fs";
import * as path from "path";

const connectors = new ReplitConnectors();

const REPO_NAME = "lista-de-compras";
const REPO_DESCRIPTION = "App de lista de compras com categorias e produtos - React Native / Expo";

const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  ".local",
  "static-build",
  ".cache",
  "patches",
  "attached_assets",
  ".expo",
]);

const IGNORE_FILES = new Set([
  "package-lock.json",
  ".gitignore",
]);

function getAllFiles(dir: string, base: string = ""): { filePath: string; relativePath: string }[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: { filePath: string; relativePath: string }[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = base ? `${base}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) {
        files.push(...getAllFiles(fullPath, relPath));
      }
    } else if (entry.isFile()) {
      if (!IGNORE_FILES.has(entry.name)) {
        files.push({ filePath: fullPath, relativePath: relPath });
      }
    }
  }

  return files;
}

async function githubApi(endpoint: string, options: { method?: string; body?: any } = {}) {
  const res = await connectors.proxy("github", endpoint, {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`GitHub API error ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

async function main() {
  console.log("Getting GitHub user info...");
  const user = await githubApi("/user");
  const owner = user.login;
  console.log(`Authenticated as: ${owner}`);

  let repoExists = false;
  try {
    await githubApi(`/repos/${owner}/${REPO_NAME}`);
    repoExists = true;
    console.log(`Repository ${owner}/${REPO_NAME} already exists.`);
  } catch {
    console.log(`Creating repository ${REPO_NAME}...`);
    await githubApi("/user/repos", {
      method: "POST",
      body: {
        name: REPO_NAME,
        description: REPO_DESCRIPTION,
        private: false,
        auto_init: true,
      },
    });
    console.log("Repository created.");
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log("Collecting project files...");
  const projectDir = path.resolve(process.cwd());
  const files = getAllFiles(projectDir);
  console.log(`Found ${files.length} files to push.`);

  console.log("Creating blobs...");
  const treeItems: any[] = [];

  for (const file of files) {
    try {
      const content = fs.readFileSync(file.filePath);
      const base64Content = content.toString("base64");

      const blob = await githubApi(`/repos/${owner}/${REPO_NAME}/git/blobs`, {
        method: "POST",
        body: {
          content: base64Content,
          encoding: "base64",
        },
      });

      treeItems.push({
        path: file.relativePath,
        mode: "100644",
        type: "blob",
        sha: blob.sha,
      });

      process.stdout.write(".");
    } catch (err: any) {
      console.error(`\nFailed to create blob for ${file.relativePath}: ${err.message}`);
    }
  }

  console.log(`\nCreated ${treeItems.length} blobs.`);

  let baseSha: string | undefined;
  try {
    const ref = await githubApi(`/repos/${owner}/${REPO_NAME}/git/ref/heads/main`);
    baseSha = ref.object.sha;
  } catch {
    // no commits yet
  }

  console.log("Creating tree...");
  const treePayload: any = { tree: treeItems };
  if (baseSha) {
    const commit = await githubApi(`/repos/${owner}/${REPO_NAME}/git/commits/${baseSha}`);
    treePayload.base_tree = commit.tree.sha;
  }

  const tree = await githubApi(`/repos/${owner}/${REPO_NAME}/git/trees`, {
    method: "POST",
    body: treePayload,
  });

  console.log("Creating commit...");
  const commitPayload: any = {
    message: "Push lista de compras project from Replit",
    tree: tree.sha,
  };
  if (baseSha) {
    commitPayload.parents = [baseSha];
  }

  const newCommit = await githubApi(`/repos/${owner}/${REPO_NAME}/git/commits`, {
    method: "POST",
    body: commitPayload,
  });

  console.log("Updating ref...");
  try {
    await githubApi(`/repos/${owner}/${REPO_NAME}/git/refs/heads/main`, {
      method: "PATCH",
      body: {
        sha: newCommit.sha,
        force: true,
      },
    });
  } catch {
    await githubApi(`/repos/${owner}/${REPO_NAME}/git/refs`, {
      method: "POST",
      body: {
        ref: "refs/heads/main",
        sha: newCommit.sha,
      },
    });
  }

  console.log(`\nDone! Repository: https://github.com/${owner}/${REPO_NAME}`);
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
