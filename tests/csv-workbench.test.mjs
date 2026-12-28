import test from "node:test";
import assert from "node:assert/strict";
import { parseCsvText, canonicalRowFingerprint } from "../src/lib/csv-workbench.mjs";

test("parses quoted commas, escaped quotes, and multiline cells", () => {
  const parsed = parseCsvText('Order ID,Product,Note\\r\\nA-1,"Produk, besar","baris 1\\nbaris ""dua"""');
  assert.equal(parsed.rows[0]["Product"], "Produk, besar");
  assert.equal(parsed.rows[0]["Note"], 'baris 1\\nbaris "dua"');
});

test("rejects unclosed quote, empty header, and duplicate headers", () => {
  assert.throws(() => parseCsvText('id,nama\\n1,"belum selesai'));
  assert.throws(() => parseCsvText('id,\\n1,x'));
  assert.throws(() => parseCsvText('ID,id\\n1,2'));
});

test("rejects rows with more cells than the header", () => {
  assert.throws(() => parseCsvText("id,nama\\n1,dua,ekstra"));
});

test("canonical fingerprint is independent of object key order", () => {
  assert.equal(
    canonicalRowFingerprint({ order: " A-1 ", amount: 100 }),
    canonicalRowFingerprint({ amount: 100, order: "A-1" })
  );
});
