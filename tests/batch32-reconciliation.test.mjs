import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseCsvText, parseLocalizedAmount, extractSubId, resolveSubId, classifyOrderRows } from "../src/lib/csv-workbench.mjs";

const fixture = async (name) => parseCsvText(await readFile(new URL(`../tests/fixtures/${name}`, import.meta.url), "utf8"));

test("Shopee fixture A resolves Tag_link3 even when earlier tag columns exist but are empty", async () => {
  const parsed = await fixture("shopee_fixture_A.csv");
  const row = parsed.rows.find((item) => item.order_id === "SPH-10001");
  const extracted = extractSubId(row);
  assert.equal(extracted.status, "candidate");
  assert.equal(extracted.token, "cb_test_memberA_token0000000000000001");
  assert.deepEqual(extracted.sources, ["Tag_link3"]);
  assert.equal(resolveSubId(row, new Set([extracted.token])).status, "matched");
});

test("all five Tag_link columns are scanned and identical values are de-duplicated", () => {
  for (let i = 1; i <= 5; i += 1) {
    const row = { [`Tag_link${i}`]: "cb_test_same_token" };
    assert.equal(extractSubId(row).token, "cb_test_same_token");
  }
  const repeated = extractSubId({ Tag_link1: "cb_test_same_token", Tag_link3: "cb_test_same_token" });
  assert.equal(repeated.status, "candidate");
  assert.deepEqual(repeated.sources, ["Tag_link1", "Tag_link3"]);
});

test("different non-empty Sub-ID values are ambiguous; missing and unowned tokens are explicit", () => {
  assert.equal(extractSubId({ Tag_link1: "token-a", Tag_link5: "token-b" }).status, "ambiguous");
  assert.equal(extractSubId({ Tag_link1: "", Tag_link3: "  " }).status, "missing");
  assert.equal(resolveSubId({ Tag_link3: "unknown-token" }, new Set()).status, "not_owned_or_market_mismatch");
});

test("Shopee fixture amounts parse using Indonesian separators and reject malformed values", async () => {
  const parsed = await fixture("shopee_fixture_A.csv");
  assert.equal(parseLocalizedAmount(parsed.rows[0].order_amount, { locale: "id-ID" }), 1234.56);
  assert.equal(parseLocalizedAmount(parsed.rows[1].order_amount, { locale: "id-ID" }), 1234);
  assert.equal(parseLocalizedAmount("250.000,00", { locale: "id-ID" }), 250000);
  assert.equal(parseLocalizedAmount("1,234.56", { locale: "id-ID" }), null);
  assert.equal(parseLocalizedAmount("teks-bukan-angka", { locale: "id-ID" }), null);
});

test("Shopee fixture A detects duplicate rows inside the same file", async () => {
  const parsed = await fixture("shopee_fixture_A.csv");
  const classified = classifyOrderRows(parsed.rows);
  assert.equal(classified.filter((row) => row.status === "duplicate_in_file").length, 1);
  assert.equal(classified.find((row) => row.order_id === "SPH-10003").status, "accepted");
});

test("Shopee fixture B detects identical prior imports and conflicting prior orders", async () => {
  const a = await fixture("shopee_fixture_A.csv");
  const b = await fixture("shopee_fixture_B.csv");
  const prior = classifyOrderRows(a.rows).filter((row) => row.status === "accepted").map((row) => row.source);
  const classified = classifyOrderRows(b.rows, prior);
  assert.equal(classified.find((row) => row.order_id === "SPH-10002").status, "duplicate_previous_import");
  assert.equal(classified.find((row) => row.order_id === "SPH-10004").status, "order_conflict");
});

test("parser rejects both extra and missing columns, duplicate normalized headers and malformed quotes", () => {
  assert.throws(() => parseCsvText("id,name\\n1,a,b"), /kolom|column/i);
  assert.throws(() => parseCsvText("id,name\\n1"), /kolom|column/i);
  assert.throws(() => parseCsvText("Tag-link1,tag_link1\\na,b"), /duplikat|duplicate/i);
  assert.throws(() => parseCsvText('id,name\\n1,"open'), /kutip|quote/i);
});
