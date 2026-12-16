import type { EstimateSnapshot } from "../../types/types.ts";

export const NO_ESTIMATE_LABEL = "No estimate available";

/**
 * Formats estimate label including projected pages and percent.
 * @param snapshot - Estimate snapshot.
 * @returns Formatted estimate label.
 */
export function estimateLabelWithPages(snapshot: EstimateSnapshot): string {
    const { startPages, endPages } = snapshot;
    if (startPages === null || endPages === null) {
        return NO_ESTIMATE_LABEL;
    }
    return `Estimated to reach page ${endPages} (${snapshot.endPercent}%)`;
}

/**
 * Formats estimate label when page projection is unavailable.
 * @param snapshot - Estimate snapshot.
 * @returns Formatted estimate label.
 */
export function estimateLabelWithoutPages(snapshot: EstimateSnapshot): string {
    return `Estimated to reach ${snapshot.endPercent}%`;
}
