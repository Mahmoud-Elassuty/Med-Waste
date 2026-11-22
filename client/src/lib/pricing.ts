/** Calculates the preview estimate; the server remains the source of checkout pricing. */
export function calculateEstimatedMonthlyCost(
  priceMonthly: number,
  expectedKg: number,
  includedKg: number,
  overagePricePerKg: number,
): number {
  return priceMonthly + Math.max(0, expectedKg - includedKg) * overagePricePerKg;
}
