const REVIEW_REASON = {
  missing_sub_id: "SUB_ID_MISSING",
  ambiguous_sub_id: "SUB_ID_AMBIGUOUS",
  unowned_sub_id: "SUB_ID_NOT_OWNED_OR_MARKET_MISMATCH",
  invalid_order: "ORDER_ID_MISSING",
  invalid_amount: "ORDER_AMOUNT_INVALID",
  duplicate_in_file: "ORDER_DUPLICATE_IN_FILE",
  duplicate_previous_import: "ORDER_ALREADY_IMPORTED",
  order_conflict: "ORDER_DATA_CONFLICT"
};

export function buildReviewQueue(rows = [], previousRows = []) {
  const prelim = rows.map((row) => {
    const reasons = [];
    if (!String(row.order_id ?? "").trim()) reasons.push(REVIEW_REASON.invalid_order);
    if (row.order_amount === null || row.order_amount === undefined || !Number.isFinite(Number(row.order_amount))) reasons.push(REVIEW_REASON.invalid_amount);
    if (row._subIdStatus === "missing") reasons.push(REVIEW_REASON.missing_sub_id);
    else if (row._subIdStatus === "ambiguous") reasons.push(REVIEW_REASON.ambiguous_sub_id);
    else if (row._subIdStatus === "not_owned_or_market_mismatch") reasons.push(REVIEW_REASON.unowned_sub_id);
    return { row, reasons };
  });
  const validForDedupe = prelim.filter(({ reasons }) => reasons.length === 0).map(({ row }) => row);
  const dedupe = classifyOrderRows(validForDedupe, previousRows);
  const dedupeByRow = new Map(dedupe.map((item) => [item.source, item.status]));
  return prelim.map(({ row, reasons }) => {
    if (!reasons.length) {
      const status = dedupeByRow.get(row);
      if (status && status !== "accepted") reasons.push(REVIEW_REASON[status]);
    }
    return {
      order_id: String(row.order_id ?? "").trim(),
      disposition: reasons.length ? "review" : "eligible",
      reason_codes: [...new Set(reasons)],
      source: row
    };
  });
}

export const MEMBER_STAGE = Object.freeze({
  click: ["not_clicked", "clicked", "click_unconfirmed"],
  order: ["not_reported", "reported", "matched", "mismatch"],
  commission_validation: ["not_received", "pending_validation", "validated", "rejected"],
  approval: ["not_eligible", "pending_approval", "approved", "declined"],
  payout: ["not_credited", "credited_to_wallet", "withdrawal_requested", "withdrawal_processing", "paid", "withdrawal_failed"]
});

export function normalizeMemberStages(record = {}) {
  const normalized = {};
  for (const [stage, allowed] of Object.entries(MEMBER_STAGE)) {
    const value = record[stage];
    normalized[stage] = allowed.includes(value) ? value : allowed[0];
  }
  return normalized;
}

export function memberStageSummary(record = {}) {
  const stages = normalizeMemberStages(record);
  const descriptions = {
    click: { not_clicked: "Belum ada klik tercatat", clicked: "Klik tercatat", click_unconfirmed: "Klik belum terkonfirmasi" },
    order: { not_reported: "Order belum dilaporkan", reported: "Order dilaporkan", matched: "Order cocok", mismatch: "Data order tidak cocok" },
    commission_validation: { not_received: "Komisi belum diterima", pending_validation: "Menunggu validasi komisi", validated: "Komisi tervalidasi", rejected: "Komisi ditolak" },
    approval: { not_eligible: "Belum memenuhi syarat approval", pending_approval: "Menunggu persetujuan", approved: "Disetujui", declined: "Tidak disetujui" },
    payout: { not_credited: "Belum masuk saldo", credited_to_wallet: "Masuk saldo wallet", withdrawal_requested: "Pencairan diminta", withdrawal_processing: "Pencairan diproses", paid: "Pencairan dibayar", withdrawal_failed: "Pencairan gagal" }
  };
  return Object.fromEntries(Object.entries(stages).map(([stage, value]) => [stage, { status: value, label: descriptions[stage][value] }]));
}

function classifyOrderRows(rows = [], previousRows = []) {
  const seen = new Map();
  const previous = new Map(previousRows.map((row) => [String(row.order_id ?? "").trim(), signature(row)]));
  return rows.map((source) => {
    const order_id = String(source.order_id ?? "").trim();
    const sig = signature(source);
    if (seen.has(order_id)) return { source, status: seen.get(order_id) === sig ? "duplicate_in_file" : "order_conflict" };
    seen.set(order_id, sig);
    if (previous.has(order_id)) return { source, status: previous.get(order_id) === sig ? "duplicate_previous_import" : "order_conflict" };
    return { source, status: "accepted" };
  });
}

function signature(row) {
  return JSON.stringify({ amount: String(row.order_amount ?? "").trim(), token: String(row.tracking_token ?? "").trim() });
}
