"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "../..");

// Real git and scripts in a throwaway repository; gh and the build are stubbed.
test("publishing waits for approval and leaves no trace when refused", { skip: process.platform === "win32" }, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pagels-publicar-"));
  const repo = path.join(temp, "repo"), remote = path.join(temp, "remote.git");
  const write = (file, text, mode) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, { mode });
  };
  const env = { ...process.env, PATH: `${temp}/bin:${process.env.PATH}`, DISPLAY: "",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const git = (...args) => execFileSync("git", args, { cwd: repo, env, encoding: "utf8" }).trim();
  try {
    write(`${temp}/bin/gh`, '#!/bin/sh\n[ "$1 $2" = "release view" ] && exit 1\necho "$@" >>"$(dirname "$0")/gh.log"\n', 0o755);
    write(`${repo}/publicar_versao.sh`, fs.readFileSync(`${root}/publicar_versao.sh`));
    const build = fs.readFileSync(`${root}/gerar_pacote_windows.sh`, "utf8").replace('passo "Dependências"\n',
      'zip=outputs/windows/Pagels-Certificados-$versao-windows-x64-portable.zip\nmkdir -p outputs/windows; touch "$zip" "$zip.sha256"; exit 0\n');
    write(`${repo}/gerar_pacote_windows.sh`, build);
    write(`${repo}/desktop/package.json`, '{\n  "name": "x",\n  "version": "1.2.0"\n}\n');
    write(`${repo}/desktop/CHANGELOG.md`, "# Histórico da edição desktop\n\n## 1.2.0\n\n- antigo\n");
    for (const file of ["README.md", "desktop/LEIA-ME.txt", "docs/windows-portable.md"]) write(`${repo}/${file}`, "x\n");
    write(`${repo}/.gitignore`, "outputs/\n");
    git("init", "-q", "-b", "pagels-windows-portable");
    git("init", "-q", "--bare", remote);
    git("remote", "add", "origin", remote);
    git("add", "-A");
    git("commit", "-qm", "inicial");
    write(`${repo}/novo`, "x");
    git("add", "-A");
    git("commit", "-qm", "Novidade importante");
    git("push", "-q", "origin", "pagels-windows-portable");
    const before = git("rev-parse", "HEAD");
    const run = (input) => spawnSync("bash", ["publicar_versao.sh", "1.3.0"], { cwd: repo, env, input, encoding: "utf8" });

    for (const answers of ["c\n", "a\nnao\n"]) {
      const result = run(answers);
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stdout, /- Novidade importante/);
      assert.equal(git("rev-parse", "HEAD"), before);
      assert.equal(git("status", "--porcelain"), "");
    }
    const result = run("a\nsim\n");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(git("rev-parse", "HEAD"), git("rev-parse", "origin/pagels-windows-portable"));
    assert.match(fs.readFileSync(`${repo}/desktop/CHANGELOG.md`, "utf8"), /## 1\.3\.0\n\n- Novidade importante\n\n## 1\.2\.0\n\n- antigo\n/);
    assert.match(fs.readFileSync(`${repo}/desktop/package.json`, "utf8"), /"version": "1\.3\.0"/);
    assert.match(fs.readFileSync(`${temp}/bin/gh.log`, "utf8"), /release create v1\.3\.0 .*\.zip .*\.zip\.sha256/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
