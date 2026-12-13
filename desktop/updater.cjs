"use strict";

// Self-update of the portable Windows folder from GitHub Releases.
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile, spawn } = require("node:child_process");
const { promisify } = require("node:util");

// Every release of this repository must be a desktop package: "latest" is shared by all branches.
const RELEASES = "https://api.github.com/repos/gabe-martins/gerador-de-certificados/releases/latest";
const EXECUTABLE = "Pagels Certificados.exe";

function parse(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(version));
  return match && match.slice(1).map(Number);
}

function newer(tag, current) {
  const a = parse(tag), b = parse(current);
  if (!a || !b) return false;
  const i = a.findIndex((part, index) => part !== b[index]);
  return i >= 0 && a[i] > b[i];
}

function pickAsset(assets, platform, arch) {
  if (platform !== "win32" || arch !== "x64") return null;
  return assets.find((asset) => asset.name.endsWith("-windows-x64-portable.zip")) || null;
}

// Resolves to null when there is nothing to install; network and HTTP errors reject.
async function latest(current, platform = process.platform, arch = process.arch) {
  const response = await fetch(RELEASES, {
    headers: { "User-Agent": `Pagels-Certificados/${current}`, Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`GitHub respondeu ${response.status}.`);
  const release = await response.json();
  if (release.draft || release.prerelease || !newer(release.tag_name, current)) return null;
  const zip = pickAsset(release.assets, platform, arch);
  // Without a checksum the package is never installed.
  const sum = zip && release.assets.find((asset) => asset.name === `${zip.name}.sha256`);
  if (!sum) throw new Error(`A release ${release.tag_name} não tem o ZIP para este sistema e o .sha256.`);
  return { version: parse(release.tag_name).join("."), title: release.name || release.tag_name,
    notes: release.body || "", zip: zip.browser_download_url, sum: sum.browser_download_url };
}

// Writes `destination` only when the content matches the published SHA-256.
async function download(url, sumURL, destination, onProgress = () => {}, idle = 30000) {
  const abort = new AbortController();
  let timer;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => abort.abort(new Error("O download parou de responder.")), idle);
  };
  const get = async (address) => {
    alive();
    const response = await fetch(address, { signal: abort.signal });
    if (!response.ok) throw new Error(`Falha no download (${response.status}).`);
    return response;
  };
  const partial = `${destination}.partial`;
  let file;
  try {
    const expected = (await (await get(sumURL)).text()).trim().split(/\s+/)[0].toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error("Arquivo .sha256 inválido.");
    const response = await get(url);
    const total = Number(response.headers.get("content-length")) || 0;
    const hash = crypto.createHash("sha256");
    let received = 0;
    file = await fs.promises.open(partial, "w");
    for await (const chunk of response.body) {
      alive();
      await file.writeFile(chunk);
      hash.update(chunk);
      received += chunk.length;
      if (total) onProgress(Math.min(received / total, 1));
    }
    await file.close();
    file = null;
    if (hash.digest("hex") !== expected) throw new Error("O arquivo baixado não confere com o SHA-256 publicado.");
    await fs.promises.rename(partial, destination);
  } finally {
    clearTimeout(timer);
    await file?.close();
    await fs.promises.rm(partial, { force: true });
  }
}

// Downloads and unpacks into a temporary folder. Nothing in `root` is touched.
async function prepare(update, onProgress) {
  const work = path.join(os.tmpdir(), "pagels-update");
  await fs.promises.rm(work, { recursive: true, force: true });
  await fs.promises.mkdir(work, { recursive: true });
  try {
    const zip = path.join(work, "update.zip");
    await download(update.zip, update.sum, zip, onProgress);
    // Paths travel in the environment, so quotes and accents need no escaping.
    await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
      "$ErrorActionPreference='Stop'; Expand-Archive -LiteralPath $env:PU_ZIP -DestinationPath $env:PU_DEST -Force"],
    { env: { ...process.env, PU_ZIP: zip, PU_DEST: path.join(work, "new") }, windowsHide: true });
    const fresh = path.join(work, "new", "Pagels Certificados");
    const build = JSON.parse(await fs.promises.readFile(path.join(fresh, "BUILD.json"), "utf8"));
    if (build.version !== update.version || !fs.existsSync(path.join(fresh, EXECUTABLE))) {
      throw new Error("O pacote baixado não corresponde à versão anunciada.");
    }
    return { work, fresh };
  } catch (error) {
    await fs.promises.rm(work, { recursive: true, force: true });
    throw error;
  }
}

// Starts the detached script that replaces the files once this process has exited.
async function install({ work, fresh }, root, log) {
  // A drive root ends in "\", which breaks the quoting of robocopy arguments.
  if (path.dirname(root) === root) throw new Error("Mova o aplicativo para uma pasta, fora da raiz da unidade.");
  await fs.promises.copyFile(path.join(__dirname, "atualizar.cmd"), path.join(work, "atualizar.cmd"));
  const child = spawn("cmd.exe", ["/d", "/c", ".\\atualizar.cmd"], {
    cwd: work, detached: true, stdio: "ignore", windowsHide: true,
    env: { ...process.env, PU_PID: String(process.pid), PU_ROOT: root, PU_NEW: fresh, PU_WORK: work, PU_LOG: log },
  });
  await new Promise((resolve, reject) => child.once("spawn", resolve).once("error", reject));
  child.unref();
}

module.exports = { newer, pickAsset, latest, download, prepare, install };
