export type CsvRow = Record<string, string>;
export function parseCsvText(input: string): { headers: string[]; rows: CsvRow[] };
export function sha256(value: string): Promise<string>;
export function canonicalRowFingerprint(row: Record<string, unknown>): string;
