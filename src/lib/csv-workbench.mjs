export function parseCsvText(input) {
  const text = String(input ?? "").replace(/^\\uFEFF/, "");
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
  const headers = rows[0].map((value) => value.trim());
  if (headers.some((value) => !value)) throw new Error("CSV memiliki nama kolom kosong.");
  const normalized = headers.map(normalizeColumnKey);
  if (new Set(normalized).size !== normalized.length) throw new Error("CSV memiliki nama kolom duplikat setelah normalisasi.");
  const data = rows.slice(1).map((values, index) => {
    if (values.length !== headers.length) throw new Error(`Baris ${index + 2} memiliki jumlah kolom tidak sesuai header.`);
    return Object.fromEntries(headers.map((header, column) => [header, values[column].trim()]));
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
    result[key] = String(row[key] ?? "").trim().replace(/\\s+/g, " ");
    return result;
  }, {});
  return JSON.stringify(stable);
}

export function normalizeColumnKey(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
    .trim().toLowerCase().replace(/[.]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function cleanCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value).trim();
  return !text || /^(nan|null|undefined)$/i.test(text) ? "" : text;
}

const FIELD_ALIASES = {
  order: ["order_id","order_reference","order_sn","orderid","id_pemesanan","id_pesanan","nomor_pesanan","no_pesanan","order_number","kode_pesanan_affiliate"],
  orderAmount: ["order_amount","order_value","total_order_value","nilai_pesanan","harga_pesanan","jumlah_pesanan","total_pesanan","amount","total_harga"],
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

export function parseLocalizedAmount(value, options = {}) {
  const raw = cleanCell(value);
  if (!raw) return null;
  const text = raw.replace(/(?:IDR|Rp\\.?)/gi, "").replace(/\\s/g, "").replace(/[^0-9,.-]/g, "");
  if (!text || !/^-?\\d[\\d.,]*$/.test(text)) return null;
  if (options.locale === "id-ID") {
    const negative = text.startsWith("-");
    const unsigned = negative ? text.slice(1) : text;
    let normalized = unsigned;
    if (unsigned.includes(",") && unsigned.includes(".")) {
      if (unsigned.lastIndexOf(",") < unsigned.lastIndexOf(".")) return null;
      const parts = unsigned.split(",");
      if (parts.length !== 2 || parts[1].length < 1 || parts[1].length > 2) return null;
      const groups = parts[0].split(".");
      if (groups.length > 1 && (groups[0].length < 1 || groups[0].length > 3 || groups.slice(1).some((part) => part.length !== 3))) return null;
      normalized = groups.join("") + "." + parts[1];
    } else if (unsigned.includes(",")) {
      const parts = unsigned.split(",");
      if (parts.length !== 2 || parts[1].length < 1 || parts[1].length > 2) return null;
      normalized = parts[0] + "." + parts[1];
    } else if (unsigned.includes(".")) {
      const groups = unsigned.split(".");
      if (groups.length < 2 || groups[0].length < 1 || groups[0].length > 3 || groups.slice(1).some((part) => part.length !== 3)) return null;
      normalized = groups.join("");
    }
    const number = Number((negative ? "-" : "") + normalized);
    return Number.isFinite(number) ? number : null;
  }
  const comma = text.lastIndexOf(",");
  const dot = text.lastIndexOf(".");
  let normalized = text;
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? /\\./g : /,/g;
    normalized = text.replace(thousands, "").replace(decimal, ".");
  } else if (comma >= 0 || dot >= 0) {
    const separator = comma >= 0 ? "," : ".";
    const parts = text.split(separator);
    const decimals = parts.at(-1).length;
    normalized = decimals > 0 && decimals <= 2 ? parts.slice(0,-1).join("") + "." + parts.at(-1) : parts.join("");
  }
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

const SUB_ID_KEYS = new Set(["tracking_token", "sub_id", "tag_link1", "tag_link2", "tag_link3", "tag_link4", "tag_link5"]);

export function extractSubId(row) {
  const candidates = Object.keys(row || {}).filter((header) => SUB_ID_KEYS.has(normalizeColumnKey(header)))
    .map((source) => ({ source, value: cleanCell(row[source]) })).filter((item) => item.value);
  const distinct = [...new Set(candidates.map((item) => item.value))];
  if (!distinct.length) return { status: "missing", token: null, sources: [] };
  if (distinct.length > 1) return { status: "ambiguous", token: null, sources: candidates.map((item) => item.source) };
  return { status: "candidate", token: distinct[0], sources: candidates.map((item) => item.source) };
}

export function resolveSubId(row, eligibleTokens) {
  const extracted = extractSubId(row);
  if (extracted.status !== "candidate") return extracted;
  return eligibleTokens?.has(extracted.token)
    ? { ...extracted, status: "matched" }
    : { ...extracted, status: "not_owned_or_market_mismatch" };
}

function orderSignature(row) {
  return JSON.stringify({
    amount: cleanCell(row?.order_amount ?? getAliasedField(row, "orderAmount")),
    token: cleanCell(row?.tracking_token ?? extractSubId(row).token)
  });
}

export function classifyOrderRows(rows, previousRows = []) {
  const seen = new Map();
  const previous = new Map(previousRows.map((row) => [cleanCell(row.order_id ?? getAliasedField(row, "order")), orderSignature(row)]));
  return (rows || []).map((source) => {
    const order_id = cleanCell(source.order_id ?? getAliasedField(source, "order"));
    if (!order_id) return { status: "invalid_order_id", order_id: "", source };
    const signature = orderSignature(source);
    if (seen.has(order_id)) {
      return { status: seen.get(order_id) === signature ? "duplicate_in_file" : "order_conflict", order_id, source };
    }
    seen.set(order_id, signature);
    if (previous.has(order_id)) {
      return { status: previous.get(order_id) === signature ? "duplicate_previous_import" : "order_conflict", order_id, source };
    }
    return { status: "accepted", order_id, source };
  });
}
