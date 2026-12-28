export type CsvRow = Record<string, string>;
export function parseCsvText(input: string): { headers: string[]; rows: CsvRow[] };
export function sha256(value: string): Promise<string>;
export function canonicalRowFingerprint(row: Record<string, unknown>): string;
export function normalizeColumnKey(value: unknown): string;
export function cleanCell(value: unknown): string;
export function getAliasedField(row: Record<string, string>, field: string): string;
export function parseLocalizedAmount(value: unknown): number | null;
