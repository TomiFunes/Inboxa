import "server-only";
import type { StoredSummary } from "./store";
import { PrismaSummaryStore } from "./prisma-store";

/** El último resumen más los 14 anteriores, para el panel. */
export const PANEL_SUMMARY_COUNT = 15;

export function latestSummaries(userId: string): Promise<StoredSummary[]> {
  return new PrismaSummaryStore().latest(userId, PANEL_SUMMARY_COUNT);
}
