export function parseCsvText(input) {
  const text = String(input ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') { quoted = !quoted; }
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (quoted) throw new Error("CSV tidak valid: tanda kutip belum ditutup.");
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  if (rows.length < 2) throw new Error("CSV harus memiliki header dan minimal satu baris data.");
  const headers = rows[0].map((value, index) => (index === 0 ? value.replace(/^\uFEFF/, "") : value).trim());
  if (headers.some((value) => !value)) throw new Error("CSV memiliki nama kolom kosong.");
  const normalized = headers.map((value) => value.toLowerCase());
  if (new Set(normalized).size !== normalized.length) throw new Error("CSV memiliki nama kolom duplikat.");
  const data = rows.slice(1).map((values, index) => {
    if (values.length > headers.length) throw new Error(`Baris ${index + 2} memiliki kolom lebih banyak dari header.`);
    return Object.fromEntries(headers.map((header, column) => [header, (values[column] ?? "").trim()]));
  });
  return { headers, rows: data };
}

export async function sha256(value) {
  if (!globalThis.crypto?.subtle) throw new Error("Browser tidak mendukung SHA-256 pada konteks ini.");
  const bytes = new TextEncoder().encode(String(value));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function canonicalRowFingerprint(row) {
  const stable = Object.keys(row).sort().reduce((result, key) => {
    result[key] = String(row[key] ?? "").trim().replace(/\s+/g, " ");
    return result;
  }, {});
  return JSON.stringify(stable);
}

export function normalizeColumnKey(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .trim().toLowerCase().replace(/[.]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function cleanCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  return !text || /^(nan|null|undefined)$/i.test(text) ? "" : text;
}

const FIELD_ALIASES = {
  order: ["order_id","order_reference","order_sn","orderid","id_pemesanan","id_pesanan","nomor_pesanan","no_pesanan","order_number","kode_pesanan_affiliate"],
  orderAmount: ["order_amount","order_value","total_order_value","nilai_pesanan","harga_pesanan","jumlah_pesanan","total_pesanan"],
  commission: ["commission","commission_amount","estimated_commission","total_commission","komisi","komisi_estimasi","komisi_bersih_affiliate_rp"],
  cashback: ["cashback","cashback_amount","member_cashback","cashback_member"],
  storeType: ["store_type","tipe_toko"],
  productName: ["product_name","nama_barang","nama_barange"],
  campaignName: ["campaign_name","kampanye_partner","kampanye_partnerr"],
  purchaseStatus: ["purchase_status","status_pembelian","status_pemebelian","status_pesanan"]
};

export function getAliasedField(row, field) {
  const aliases = FIELD_ALIASES[field] || [];
  const candidates = Object.keys(row || {}).filter((header) => aliases.includes(normalizeColumnKey(header)));
  for (const header of candidates) {
    const value = cleanCell(row[header]);
    if (value) return value;
  }
  return "";
}

export function parseLocalizedAmount(value) {
  const text = cleanCell(value).replace(/[^0-9,.-]/g, "");
  if (!text) return null;
  const comma = text.lastIndexOf(",");
  const dot = text.lastIndexOf(".");
  let normalized = text;
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? /\./g : /,/g;
    normalized = text.replace(thousands, "").replace(decimal, ".");
  } else if (comma >= 0 || dot >= 0) {
    const separator = comma >= 0 ? "," : ".";
    const parts = text.split(separator);
    const decimals = parts.at(-1).length;
    normalized = decimals > 0 && decimals <= 2
      ? parts.slice(0,-1).join("") + "." + parts.at(-1)
      : parts.join("");
  }
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}
