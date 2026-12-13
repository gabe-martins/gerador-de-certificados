"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { newer, pickAsset, latest, download } = require("../updater.cjs");

test("only a higher vX.Y.Z tag is newer", () => {
  assert.ok(newer("v1.10.0", "1.9.0"));
  assert.ok(newer("2.0.0", "1.9.9"));
  for (const tag of ["v1.2.0", "v1.1.9", "v0.9.0", "Pagles", "1.3", "v1.3.0-beta"]) assert.equal(newer(tag, "1.2.0"), false, tag);
});

test("the asset matches the running platform", () => {
  const zip = { name: "Pagels-Certificados-1.3.0-windows-x64-portable.zip" };
  const assets = [{ name: `${zip.name}.sha256` }, { name: "app-linux-x64.tar.gz" }, zip];
  assert.equal(pickAsset(assets, "win32", "x64"), zip);
  assert.equal(pickAsset(assets, "linux", "x64"), null);
  assert.equal(pickAsset(assets, "win32", "arm64"), null);
});

test("latest skips drafts and prereleases and refuses a release without checksum", async (t) => {
  const zip = { name: "a-windows-x64-portable.zip", browser_download_url: "zip" };
  const sum = { name: `${zip.name}.sha256`, browser_download_url: "sum" };
  let status = 200, release;
  t.mock.method(global, "fetch", async () => new Response(JSON.stringify(release), { status }));
  const ask = () => latest("1.2.0", "win32", "x64");
  release = { tag_name: "v1.3.0", assets: [zip, sum] };
  assert.equal((await ask()).version, "1.3.0");
  for (const flag of ["draft", "prerelease"]) {
    release = { tag_name: "v1.3.0", [flag]: true, assets: [zip, sum] };
    assert.equal(await ask(), null);
  }
  release = { tag_name: "v1.3.0", assets: [zip] };
  await assert.rejects(ask(), /sha256/);
  for (status of [403, 404]) await assert.rejects(ask(), new RegExp(status));
});

test("a download is kept only when complete and matching the checksum", async () => {
  const body = crypto.randomBytes(200000);
  const hash = crypto.createHash("sha256").update(body).digest("hex");
  const server = http.createServer((request, response) => {
    if (request.url === "/good.sha256") return response.end(`${hash}  app.zip\n`);
    if (request.url === "/bad.sha256") return response.end(`${"0".repeat(64)}  app.zip\n`);
    response.writeHead(200, { "content-length": body.length });
    if (request.url === "/app.zip") return response.end(body);
    response.write(body.subarray(0, 1000), () => request.url === "/cut.zip" && response.destroy());
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pagels-download-"));
  const target = path.join(folder, "app.zip");
  try {
    for (const [zip, sum] of [["app", "bad"], ["cut", "good"], ["stalled", "good"]]) {
      await assert.rejects(download(`${base}/${zip}.zip`, `${base}/${sum}.sha256`, target, undefined, 500), undefined, zip);
      assert.deepEqual(fs.readdirSync(folder), [], zip);
    }
    let last = 0;
    await download(`${base}/app.zip`, `${base}/good.sha256`, target, (fraction) => { last = fraction; });
    assert.equal(last, 1);
    assert.deepEqual(fs.readFileSync(target), body);
  } finally {
    server.closeAllConnections();
    server.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
