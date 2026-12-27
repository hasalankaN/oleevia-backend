/** Mirrors the storefront's lib/stock.ts */
export const LOW_STOCK_THRESHOLD = 5;
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export function getTotalStock(stockBySize: Record<string, number> | null | undefined): number {
  return Object.values(stockBySize ?? {}).reduce((sum, n) => sum + (Number.isFinite(n) ? Number(n) : 0), 0);
}

export function getStockStatus(total: number): StockStatus {
  if (total <= 0) return 'out_of_stock';
  if (total <= LOW_STOCK_THRESHOLD) return 'low_stock';
  return 'in_stock';
}

/** Keep only listed sizes; every listed size gets a non-negative integer. */
export function normalizeStock(sizes: string[], stockBySize: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const size of sizes) {
    const v = Number(stockBySize?.[size] ?? 0);
    out[size] = Number.isInteger(v) && v >= 0 ? v : 0;
  }
  return out;
}
