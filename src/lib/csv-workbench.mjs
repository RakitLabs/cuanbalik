export function parseCsvText(input) {
  const text = String(input ?? "").replace(/^\\uFEFF/, "");
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') { quoted = !quoted; }
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\\n" || char === "\\r") && !quoted) {
      if (char === "\\r" && text[i + 1] === "\\n") i += 1;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (quoted) throw new Error("CSV tidak valid: tanda kutip belum ditutup.");
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  if (rows.length < 2) throw new Error("CSV harus memiliki header dan minimal satu baris data.");
  const headers = rows[0].map((value, index) => (index === 0 ? value.replace(/^\\uFEFF/, "") : value).trim());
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
    result[key] = String(row[key] ?? "").trim().replace(/\\s+/g, " ");
    return result;
  }, {});
  return JSON.stringify(stable);
}
