import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { transform } from "esbuild";

const source = readFileSync(new URL("../src/lib/forms.ts", import.meta.url), "utf8");
const { code } = await transform(source, { loader: "ts", format: "esm" });
const { parseDate, shortDate } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test("dates are typed and shown as day, month, year", () => {
  for (const text of ["07/12/2026", "7/12/2026", "07-12-2026", "07122026"]) {
    assert.equal(parseDate(text), "2026-12-07", text);
  }
  assert.equal(parseDate("29/02/2028"), "2028-02-29");
  for (const text of ["", "07/12", "31/02/2026", "12/31/2026", "2026-12-07", "00/01/2026"]) {
    assert.equal(parseDate(text), "", text);
  }
  assert.equal(shortDate("2026-12-07"), "07/12/2026");
});
