"use strict";

const path = require("node:path");
const fs = require("node:fs");

function portablePaths(root) {
  return {
    root,
    data: path.join(root, "data"),
    runtime: path.join(root, "data", "runtime"),
    logs: path.join(root, "data", "logs"),
    exports: path.join(root, "exports"),
  };
}

function prepareDirectories(paths) {
  for (const key of ["data", "runtime", "logs", "exports"]) {
    fs.mkdirSync(paths[key], { recursive: true });
  }
  const probe = path.join(paths.data, `.write-test-${process.pid}`);
  fs.writeFileSync(probe, "", { flag: "wx" });
  fs.unlinkSync(probe);
}

const DATABASE = "pagels.sqlite3";
const hasHistory = (paths) => fs.existsSync(path.join(paths.data, DATABASE));

// Copies another installation's history; the chosen folder is only read.
// shortcut: synchronous and without progress bar, revisit if histories reach gigabytes.
function importData(chosen, paths) {
  const source = [path.join(chosen, "data"), chosen].find((folder) => fs.existsSync(path.join(folder, DATABASE)));
  if (!source || !fs.existsSync(path.join(source, "pdfs"))) {
    throw new Error("Não encontrei o histórico nessa pasta. Escolha a pasta da versão anterior, que contém a pasta data.");
  }
  // Windows keeps this file only while that copy of the app is open.
  if (fs.existsSync(path.join(source, "runtime", "lockfile"))) {
    throw new Error("A versão anterior está aberta. Feche-a e tente novamente.");
  }
  if (hasHistory(paths)) throw new Error("Esta instalação já tem um histórico.");
  const copy = (name, target = name) => {
    const from = path.join(source, name), to = path.join(paths.data, target);
    fs.copyFileSync(from, to);
    if (!fs.readFileSync(from).equals(fs.readFileSync(to))) throw new Error(`A cópia de ${name} não confere.`);
  };
  fs.mkdirSync(path.join(paths.data, "pdfs"), { recursive: true });
  const pdfs = fs.readdirSync(path.join(source, "pdfs")).filter((name) => name.endsWith(".pdf"));
  for (const name of pdfs) copy(path.join("pdfs", name));
  // A log left by an interrupted attempt must never be applied to this database.
  for (const suffix of ["-wal", "-shm"]) fs.rmSync(path.join(paths.data, DATABASE + suffix), { force: true });
  if (fs.existsSync(path.join(source, `${DATABASE}-wal`))) copy(`${DATABASE}-wal`);
  // The database gets its name last: until then the next opening offers the import again.
  copy(DATABASE, `${DATABASE}.importando`);
  fs.renameSync(path.join(paths.data, `${DATABASE}.importando`), path.join(paths.data, DATABASE));
  return pdfs.length;
}

function isLocalURL(value, origin) {
  try {
    return new URL(value).origin === origin;
  } catch {
    return false;
  }
}

function allowRequest(value, origin) {
  // Chromium's bundled PDF viewer is an internal extension. It performs no
  // network access, but its resources must load for the print window to work.
  return isLocalURL(value, origin) || value.startsWith(`blob:${origin}/`) || value.startsWith("data:")
    || value.startsWith("chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/")
    || value.startsWith("chrome://resources/");
}

function isCertificatePDF(value, origin) {
  if (!isLocalURL(value, origin)) return false;
  return /^\/api\/emissoes\/[a-f0-9-]+\/(?:certificados\/\d+\/)?pdf$/.test(new URL(value).pathname);
}

module.exports = { portablePaths, prepareDirectories, hasHistory, importData, isLocalURL, allowRequest, isCertificatePDF };
