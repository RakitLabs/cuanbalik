import test from "node:test";
import assert from "node:assert/strict";
import { parseCsvText, canonicalRowFingerprint, cleanCell, getAliasedField, normalizeColumnKey, parseLocalizedAmount } from "../src/lib/csv-workbench.mjs";

test("parses quoted commas, escaped quotes, and multiline cells", () => {
  const parsed = parseCsvText('Order ID,Product,Note\r\nA-1,"Produk, besar","baris 1\nbaris ""dua"""');
  assert.equal(parsed.rows[0]["Product"], "Produk, besar");
  assert.equal(parsed.rows[0]["Note"], 'baris 1\nbaris "dua"');
});

test("rejects unclosed quote, empty header, and duplicate headers", () => {
  assert.throws(() => parseCsvText('id,nama\n1,"belum selesai'));
  assert.throws(() => parseCsvText('id,\n1,x'));
  assert.throws(() => parseCsvText('ID,id\n1,2'));
});

test("rejects rows with more cells than the header", () => {
  assert.throws(() => parseCsvText("id,nama\n1,dua,ekstra"));
});

test("canonical fingerprint is independent of object key order", () => {
  assert.equal(
    canonicalRowFingerprint({ order: " A-1 ", amount: 100 }),
    canonicalRowFingerprint({ amount: 100, order: "A-1" })
  );
});

test("supports Shopee report aliases including source export typos", () => {
  const row = {
    "ID Pemesanan": "  250012345678901 ",
    "Kode Pesanan Affiliate": "AFF-REF-22",
    "Komisi Bersih Affiliate (Rp)": "Rp 1.234,56",
    "Tipe toko.": "Mall",
    "Nama Barange": "Produk contoh",
    "Kampanye Partnerr": "Campaign A",
    "Status Pemebelian": "Selesai"
  };
  assert.equal(getAliasedField(row, "order"), "250012345678901");\n  assert.equal(getAliasedField({ "ID Pemesanan": "", "Kode Pesanan Affiliate": "AFF-FALLBACK-1" }, "order"), "AFF-FALLBACK-1");
  assert.equal(getAliasedField(row, "commission"), "Rp 1.234,56");
  assert.equal(getAliasedField(row, "storeType"), "Mall");
  assert.equal(getAliasedField(row, "productName"), "Produk contoh");
  assert.equal(getAliasedField(row, "campaignName"), "Campaign A");
  assert.equal(getAliasedField(row, "purchaseStatus"), "Selesai");
  assert.equal(getAliasedField({ "Status Pesanan": "Dibatalkan" }, "purchaseStatus"), "Dibatalkan");
  assert.equal(normalizeColumnKey("ID Pemesanan"), "id_pemesanan");
});

test("empty, null and NaN tag values normalize safely", () => {
  assert.equal(cleanCell(""), "");
  assert.equal(cleanCell("null"), "");
  assert.equal(cleanCell("NaN"), "");
  const parsed = parseCsvText("ID Pemesanan,Tag_link1,Tag_link2,Tag_link3,Tag_link4,Tag_link5\\n123,NaN,null,,, ");
  assert.equal(cleanCell(parsed.rows[0].Tag_link1), "");
  assert.equal(cleanCell(parsed.rows[0].Tag_link2), "");
  assert.equal(cleanCell(parsed.rows[0].Tag_link3), "");
});

test("localized commission amounts retain decimal precision", () => {
  assert.equal(parseLocalizedAmount("Rp 1.234,56"), 1234.56);
  assert.equal(parseLocalizedAmount("Rp 12.345,00"), 12345);
  assert.equal(parseLocalizedAmount("1234.50"), 1234.5);
});
