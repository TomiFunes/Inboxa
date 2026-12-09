import "server-only";
import type { StoredSummary } from "./store";
import { PrismaSummaryStore } from "./prisma-store";

/** The latest summary plus the 14 before it, for the panel. */
export const PANEL_SUMMARY_COUNT = 15;

export function latestSummaries(userId: string): Promise<StoredSummary[]> {
  return new PrismaSummaryStore().latest(userId, PANEL_SUMMARY_COUNT);
}
