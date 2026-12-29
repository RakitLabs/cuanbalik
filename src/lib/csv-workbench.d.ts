export type CsvRow = Record<string, string>;
export type CsvParseResult = { headers: string[]; rows: CsvRow[] };
export type SubIdResult = {
  status: "missing" | "candidate" | "ambiguous" | "matched" | "not_owned_or_market_mismatch";
  token: string | null;
  sources: string[];
};
export type OrderClassification = {
  status: "accepted" | "duplicate_in_file" | "duplicate_previous_import" | "order_conflict" | "invalid_order_id";
  order_id: string;
  source: Record<string, any>;
};
export function parseCsvText(input: string): CsvParseResult;
export function sha256(value: unknown): Promise<string>;
export function canonicalRowFingerprint(row: Record<string, unknown>): string;
export function normalizeColumnKey(value: unknown): string;
export function cleanCell(value: unknown): string;
export function getAliasedField(row: Record<string, unknown>, field: string): string;
export function parseLocalizedAmount(value: unknown, options?: { locale?: string }): number | null;
export function extractSubId(row: Record<string, unknown>): SubIdResult;
export function resolveSubId(row: Record<string, unknown>, eligibleTokens: Set<string>): SubIdResult;
export function classifyOrderRows(rows: Array<Record<string, any>>, previousRows?: Array<Record<string, any>>): OrderClassification[];
